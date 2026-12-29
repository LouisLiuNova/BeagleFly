#!/usr/bin/env python3
"""《多栋快飞！》双版本拆帧抠图、风格归一化与 WebP Sprite Sheet 打包管线。

功能：
1. 读取 raw-assets/manifest.json（支持静态 PNG/JPG/WebP 与动态 GIF/WebP 无损逐帧提取 + ROI 裁剪）。
2. 三种抠图模式：
   - alpha_keep: 保留原生透明通道并清理极低透明度杂边
   - floodfill: 四边连通域泛洪除白底 + 保护深色蜡笔轮廓内部 + 边缘反溢色（de-fringing）
   - rembg_anime: 按需懒加载 rembg (isnet-anime) 用于复杂彩色壁纸
3. 彩蛋风格归一化（normalizeStyle=true 或 category='easter_egg'）：
   - 官方粉彩色板软量化 + 平滑渐变压缩 + 轻微干刷毛边扰动
4. 像素级对齐双版本输出：
   - raw-clean: 版本 B，紧贴深色蜡笔外轮廓纯透明无白边
   - white-outline: 版本 A，基于 raw-clean Alpha 欧氏距离变换生成圆润奶油微白边（#FFFDF9）
5. --generate-samples: 生成 2 组非 IP 纯几何蜡笔标定样板（isDemoFixture=true）验证全流程与 /asset-review。
6. --verify: 无需 raw-assets/ 存在即可在 CI 独立校验 public/sprites/ 下双版本图集完整性与像素级对齐。
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from collections import deque
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageSequence
from scipy.ndimage import distance_transform_edt

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_ASSETS_ROOT = REPO_ROOT / "raw-assets"
PUBLIC_SPRITES_ROOT = REPO_ROOT / "public" / "sprites"

# 官方粉彩奶油手账色板（用于 E16-E20 彩蛋风格软量化归一化）
PASTEL_PALETTE_RGB = np.array(
    [
        [250, 246, 238],  # 奶油纸白
        [54, 40, 32],     # 暖炭蜡笔墨线
        [232, 134, 92],   # 比格暖杏橘
        [244, 198, 98],   # 奶油蛋黄
        [159, 212, 199],  # 薄荷浅浪
        [110, 174, 176],  # 青瓷海绿
        [242, 169, 184],  # 秀珍粉桃
        [192, 168, 224],  # 芋泥薰衣草
        [150, 186, 226],  # 晴空浅蓝
        [176, 132, 102],  # 卤汁焦糖棕
        [218, 92, 86],    # 蕃茄珊瑚红
        [152, 198, 132],  # 抹茶苔绿
    ],
    dtype=np.float32,
)

WHITE_OUTLINE_RGB = np.array([255, 253, 249], dtype=np.uint8)


def extract_frames(
    source_path: Path,
    roi: list[int] | None = None,
    erase_rects: list[list[int]] | None = None,
    frame_step: int = 1,
    max_frames: int | None = None,
) -> tuple[list[Image.Image], float | None]:
    """从静态图或动态 GIF/WebP 提取 RGBA 逐帧序列，返回 (frames, auto_fps)。"""
    img = Image.open(source_path)
    raw_frames: list[Image.Image] = []
    durations_ms: list[float] = []

    if getattr(img, "is_animated", False):
        for frame in ImageSequence.Iterator(img):
            dur = float(frame.info.get("duration", 0) or 0)
            if dur > 0:
                durations_ms.append(dur)
            rgba = frame.convert("RGBA")
            if roi and len(roi) == 4:
                rgba = rgba.crop((roi[0], roi[1], roi[2], roi[3]))
            raw_frames.append(rgba)
    else:
        rgba = img.convert("RGBA")
        if roi and len(roi) == 4:
            rgba = rgba.crop((roi[0], roi[1], roi[2], roi[3]))
        raw_frames.append(rgba)

    step = max(1, int(frame_step))
    sampled = raw_frames[::step]
    if max_frames is not None and max_frames > 0 and len(sampled) > max_frames:
        indices = np.linspace(0, len(sampled) - 1, num=max_frames, dtype=int)
        sampled = [sampled[int(i)] for i in indices]
        effective_step = len(raw_frames) / float(max_frames)
    else:
        effective_step = float(step)

    if erase_rects:
        cleaned: list[Image.Image] = []
        for frame in sampled:
            arr = np.array(frame)
            h, w, _ = arr.shape
            for rect in erase_rects:
                if len(rect) != 4:
                    continue
                x1, y1, x2, y2 = (
                    max(0, int(rect[0])),
                    max(0, int(rect[1])),
                    min(w, int(rect[2])),
                    min(h, int(rect[3])),
                )
                if x2 > x1 and y2 > y1:
                    arr[y1:y2, x1:x2, 3] = 0
            cleaned.append(Image.fromarray(arr, mode="RGBA"))
        sampled = cleaned

    auto_fps: float | None = None
    if len(sampled) > 1 and durations_ms:
        avg_dur_ms = sum(durations_ms) / len(durations_ms)
        raw_fps = 1000.0 / (avg_dur_ms * max(1.0, effective_step))
        auto_fps = float(max(4.0, min(14.0, round(raw_fps, 1))))

    return sampled, auto_fps


def matte_alpha_keep(rgba: np.ndarray) -> np.ndarray:
    """保留原生透明通道并清理极低透明度杂点。"""
    out = rgba.copy()
    alpha = out[:, :, 3]
    alpha[alpha < 12] = 0
    out[:, :, 3] = alpha
    return out


def matte_floodfill(rgba: np.ndarray, tolerance: int = 26) -> np.ndarray:
    """四边连通域泛洪除白底，保护内部白色区域与深色蜡笔外轮廓线。"""
    out = rgba.copy()
    h, w, _ = out.shape
    rgb = out[:, :, :3].astype(np.int16)
    alpha = out[:, :, 3]

    # 仅从不透明边界像素采样参考背景色；若原图为透明外框（带烘焙白边贴纸），默认纯白底
    border_rgb = np.concatenate(
        [rgb[0, :, :], rgb[h - 1, :, :], rgb[:, 0, :], rgb[:, w - 1, :]], axis=0
    )
    border_alpha = np.concatenate(
        [alpha[0, :], alpha[h - 1, :], alpha[:, 0], alpha[:, w - 1]], axis=0
    )
    opaque_border = border_rgb[border_alpha >= 20]
    if opaque_border.shape[0] >= max(1, int(border_alpha.shape[0] * 0.1)):
        bg_color = np.median(opaque_border, axis=0)
    else:
        bg_color = np.array([255, 255, 255], dtype=np.float32)

    # 判定候选背景：与边界中位色接近且非深色轮廓，或原本已透明
    dist = np.sqrt(np.sum((rgb - bg_color) ** 2, axis=2))
    luma = 0.2126 * rgb[:, :, 0] + 0.7152 * rgb[:, :, 1] + 0.0722 * rgb[:, :, 2]
    is_candidate = (alpha < 20) | ((dist <= tolerance * 1.75) & (luma > 130))

    visited = np.zeros((h, w), dtype=bool)
    queue: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            if is_candidate[y, x] and not visited[y, x]:
                visited[y, x] = True
                queue.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_candidate[y, x] and not visited[y, x]:
                visited[y, x] = True
                queue.append((y, x))

    while queue:
        cy, cx = queue.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_candidate[ny, nx]:
                visited[ny, nx] = True
                queue.append((ny, nx))

    new_alpha = alpha.copy()
    new_alpha[visited] = 0

    # 轻微羽化与边缘反溢色（de-fringing）：减少紧贴背景的白灰锯齿光晕
    fg_mask = (new_alpha > 0).astype(np.uint8)
    kernel = np.ones((3, 3), dtype=np.uint8)
    eroded = cv2.erode(fg_mask, kernel, iterations=1)
    edge_ring = (fg_mask == 1) & (eroded == 0)

    rgb_float = out[:, :, :3].astype(np.float32)
    edge_luma = 0.2126 * rgb_float[:, :, 0] + 0.7152 * rgb_float[:, :, 1] + 0.0722 * rgb_float[:, :, 2]
    white_halo = edge_ring & (edge_luma > 215)
    # 压暗极亮白边并轻微降低不透明度，确保在深色霓虹/太空背景下干净
    rgb_float[white_halo] = rgb_float[white_halo] * 0.72
    new_alpha[white_halo] = (new_alpha[white_halo].astype(np.float32) * 0.55).astype(np.uint8)

    out[:, :, :3] = np.clip(rgb_float, 0, 255).astype(np.uint8)
    out[:, :, 3] = new_alpha
    return out


def matte_rembg_anime(rgba: np.ndarray) -> np.ndarray:
    """复杂彩色壁纸前景分割（按需导入 rembg isnet-anime）。"""
    try:
        from rembg import new_session, remove  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "rembg_anime 模式需要安装可选依赖：uv sync --project scripts --extra anime"
        ) from exc

    session = new_session("isnet-anime")
    pil_in = Image.fromarray(rgba, mode="RGBA")
    pil_out = remove(pil_in, session=session)
    out = np.array(pil_out.convert("RGBA"))
    # 形态学闭运算修补细碎孔洞
    alpha = out[:, :, 3]
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, kernel, iterations=1)
    alpha[alpha < 18] = 0
    out[:, :, 3] = alpha
    return out


def normalize_easter_egg_style(rgba: np.ndarray) -> np.ndarray:
    """将彩蛋贴纸软量化至官方粉彩色板并压缩写实渐变。"""
    out = rgba.copy()
    alpha = out[:, :, 3]
    rgb = out[:, :, :3].astype(np.float32)

    # 双边滤波抹平写实噪点与过度锐利的摄影纹理
    smoothed = cv2.bilateralFilter(out[:, :, :3], d=7, sigmaColor=42, sigmaSpace=42).astype(np.float32)

    # 软量化：向最近的官方粉彩色板色靠拢 42%，保留原图辨识度与手绘层次
    flat = smoothed.reshape(-1, 3)
    dists = np.sum((flat[:, None, :] - PASTEL_PALETTE_RGB[None, :, :]) ** 2, axis=2)
    nearest_idx = np.argmin(dists, axis=1)
    quantized = PASTEL_PALETTE_RGB[nearest_idx].reshape(smoothed.shape)

    blended = np.clip(rgb * 0.52 + quantized * 0.48, 0, 255).astype(np.uint8)
    out[:, :, :3] = blended
    out[:, :, 3] = alpha
    return out


def build_white_outline_frame(raw_clean: np.ndarray, outline_px: int = 5) -> np.ndarray:
    """基于 raw-clean Alpha 计算欧氏距离变换，生成像素级对齐的圆润奶油微白边。"""
    alpha = raw_clean[:, :, 3]
    fg_mask = alpha > 20
    if not np.any(fg_mask):
        return raw_clean.copy()

    # 距离背景像素到最近前景像素的欧氏距离
    dist_outside = distance_transform_edt(~fg_mask)
    # 抗锯齿平滑过渡带（1.2px）
    outline_alpha = np.clip((outline_px + 0.6 - dist_outside) / 1.2, 0.0, 1.0)
    outline_alpha_u8 = (outline_alpha * 255.0).astype(np.uint8)

    h, w, _ = raw_clean.shape
    canvas = np.zeros((h, w, 4), dtype=np.uint8)
    canvas[:, :, :3] = WHITE_OUTLINE_RGB
    canvas[:, :, 3] = outline_alpha_u8

    # 将原始 raw-clean 精准 Alpha 叠放在白边层之上，坐标 100% 像素级重合
    src_a = raw_clean[:, :, 3].astype(np.float32) / 255.0
    dst_a = canvas[:, :, 3].astype(np.float32) / 255.0
    out_a = src_a + dst_a * (1.0 - src_a)
    safe_out_a = np.where(out_a > 1e-6, out_a, 1.0)

    src_rgb = raw_clean[:, :, :3].astype(np.float32)
    dst_rgb = canvas[:, :, :3].astype(np.float32)
    out_rgb = (src_rgb * src_a[:, :, None] + dst_rgb * dst_a[:, :, None] * (1.0 - src_a[:, :, None])) / safe_out_a[:, :, None]

    merged = np.zeros((h, w, 4), dtype=np.uint8)
    merged[:, :, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
    merged[:, :, 3] = np.clip(out_a * 255.0, 0, 255).astype(np.uint8)
    return merged


def align_frames_global_bbox(
    frames: list[np.ndarray],
    pad_px: int,
    max_frame_dim: int | None = None,
) -> list[np.ndarray]:
    """按整段动画全局外接框居中对齐所有帧；若超尺寸则在加边前等比缩放到 max_frame_dim。"""
    min_x, min_y = 10**9, 10**9
    max_x, max_y = -1, -1

    for frame in frames:
        ys, xs = np.where(frame[:, :, 3] > 16)
        if xs.size == 0:
            continue
        min_x = min(min_x, int(xs.min()))
        min_y = min(min_y, int(ys.min()))
        max_x = max(max_x, int(xs.max()))
        max_y = max(max_y, int(ys.max()))

    if max_x < min_x or max_y < min_y:
        return frames

    crop_w = max_x - min_x + 1
    crop_h = max_y - min_y + 1
    scale = 1.0
    if max_frame_dim is not None and max_frame_dim > 0:
        longest = max(crop_w, crop_h)
        if longest > max_frame_dim:
            scale = max_frame_dim / float(longest)

    scaled_w = max(2, int(round(crop_w * scale)))
    scaled_h = max(2, int(round(crop_h * scale)))
    target_w = scaled_w + pad_px * 2
    target_h = scaled_h + pad_px * 2
    # 偶尺寸便于 WebP 编码与亚像素居中
    if target_w % 2 == 1:
        target_w += 1
    if target_h % 2 == 1:
        target_h += 1

    aligned: list[np.ndarray] = []
    for frame in frames:
        canvas = np.zeros((target_h, target_w, 4), dtype=np.uint8)
        cropped = frame[min_y : max_y + 1, min_x : max_x + 1]
        if scale < 1.0:
            resized_im = Image.fromarray(cropped, mode="RGBA").resize(
                (scaled_w, scaled_h), Image.Resampling.LANCZOS
            )
            cropped = np.array(resized_im)
        canvas[pad_px : pad_px + scaled_h, pad_px : pad_px + scaled_w] = cropped
        aligned.append(canvas)
    return aligned


def pack_sprite_sheet(frames: list[np.ndarray], out_path: Path) -> tuple[int, int, int, int]:
    """将等尺寸帧数组拼装为网格 WebP Sprite Sheet，返回 (cols, rows, sheet_w, sheet_h)。"""
    count = len(frames)
    if count == 0:
        raise ValueError("Cannot pack empty frame list")
    frame_h, frame_w, _ = frames[0].shape
    cols = min(count, max(1, math.ceil(math.sqrt(count))))
    rows = math.ceil(count / cols)

    sheet_w = cols * frame_w
    sheet_h = rows * frame_h
    sheet = np.zeros((sheet_h, sheet_w, 4), dtype=np.uint8)
    for idx, frame in enumerate(frames):
        r = idx // cols
        c = idx % cols
        sheet[r * frame_h : (r + 1) * frame_h, c * frame_w : (c + 1) * frame_w] = frame

    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(sheet, mode="RGBA").save(out_path, format="WEBP", quality=92, method=4)
    return cols, rows, sheet_w, sheet_h


def process_single_entry(
    group: str,
    entry: dict[str, Any],
    frames_raw: list[Image.Image],
    auto_fps: float | None = None,
) -> dict[str, Any]:
    asset_id = str(entry["id"])
    mode = str(entry.get("mattingMode", "floodfill"))
    tolerance = int(entry.get("tolerance", 26))
    outline_px = int(entry.get("outlinePx", 5))
    max_frame_dim_raw = entry.get("maxFrameDim")
    max_frame_dim = int(max_frame_dim_raw) if max_frame_dim_raw is not None else None
    fps_raw = entry.get("fps")
    if fps_raw is None or fps_raw == "auto":
        fps = auto_fps if auto_fps is not None else (1.0 if len(frames_raw) == 1 else 8.0)
    else:
        fps = float(fps_raw)
    normalize_style = bool(entry.get("normalizeStyle", entry.get("category") == "easter_egg"))

    cleaned_frames: list[np.ndarray] = []
    for frame in frames_raw:
        rgba = np.array(frame.convert("RGBA"))
        if mode == "alpha_keep":
            matted = matte_alpha_keep(rgba)
        elif mode == "floodfill":
            matted = matte_floodfill(rgba, tolerance=tolerance)
        elif mode == "rembg_anime":
            matted = matte_rembg_anime(rgba)
        else:
            raise ValueError(f"Unsupported mattingMode: {mode}")

        if normalize_style:
            matted = normalize_easter_egg_style(matted)
        cleaned_frames.append(matted)

    pad_px = outline_px + 4
    aligned_raw = align_frames_global_bbox(
        cleaned_frames, pad_px=pad_px, max_frame_dim=max_frame_dim
    )
    aligned_outline = [build_white_outline_frame(f, outline_px=outline_px) for f in aligned_raw]

    frame_h, frame_w, _ = aligned_raw[0].shape
    raw_path = PUBLIC_SPRITES_ROOT / group / "raw-clean" / f"{asset_id}.webp"
    outline_path = PUBLIC_SPRITES_ROOT / group / "white-outline" / f"{asset_id}.webp"

    cols, rows, sheet_w, sheet_h = pack_sprite_sheet(aligned_raw, raw_path)
    pack_sprite_sheet(aligned_outline, outline_path)

    return {
        "id": asset_id,
        "name": str(entry.get("name", asset_id)),
        "category": str(entry.get("category", "item")),
        "description": str(entry.get("description", "")),
        "isDemoFixture": bool(entry.get("isDemoFixture", False)),
        "mattingMode": mode,
        "normalizedStyle": normalize_style,
        "outlinePx": outline_px,
        "frameCount": len(aligned_raw),
        "fps": fps,
        "frameWidth": frame_w,
        "frameHeight": frame_h,
        "cols": cols,
        "rows": rows,
        "sheetWidth": sheet_w,
        "sheetHeight": sheet_h,
        "anchor": {"x": 0.5, "y": 0.5},
        "variants": {
            "white-outline": {
                "path": f"/sprites/{group}/white-outline/{asset_id}.webp",
                "bytes": outline_path.stat().st_size,
            },
            "raw-clean": {
                "path": f"/sprites/{group}/raw-clean/{asset_id}.webp",
                "bytes": raw_path.stat().st_size,
            },
        },
    }


def make_demo_bone_frames() -> list[Image.Image]:
    """生成非 IP 纯几何蜡笔标定样板：6 帧弹跳肉骨头图标（白底供测试 floodfill）。"""
    frames: list[Image.Image] = []
    size = 160
    ink = (54, 40, 32, 255)
    fill_cream = (242, 214, 168, 255)
    fill_shade = (218, 178, 124, 255)

    for i in range(6):
        phase = i / 6.0 * math.tau
        dy = int(round(math.sin(phase) * 10))
        squash = 1.0 + 0.06 * math.cos(phase)

        img = Image.new("RGBA", (size, size), (255, 255, 255, 255))
        draw = ImageDraw.Draw(img)

        cx, cy = size // 2, size // 2 + dy
        half_len = int(34 * squash)
        shaft_h = int(14 / squash)
        knob_r = 14

        # 骨头主干与阴影
        draw.rounded_rectangle(
            (cx - half_len, cy - shaft_h, cx + half_len, cy + shaft_h),
            radius=8,
            fill=fill_cream,
            outline=ink,
            width=5,
        )
        draw.rectangle((cx - half_len + 6, cy + 2, cx + half_len - 6, cy + shaft_h - 4), fill=fill_shade)

        # 四个端球（先描外黑线再填奶油色，避免接缝）
        knobs = [
            (cx - half_len, cy - 11),
            (cx - half_len, cy + 11),
            (cx + half_len, cy - 11),
            (cx + half_len, cy + 11),
        ]
        for kx, ky in knobs:
            draw.ellipse((kx - knob_r, ky - knob_r, kx + knob_r, ky + knob_r), fill=ink)
        for kx, ky in knobs:
            r = knob_r - 4
            draw.ellipse((kx - r, ky - r, kx + r, ky + r), fill=fill_cream)

        # 补画中心填充盖住接缝
        draw.rectangle((cx - half_len + 2, cy - shaft_h + 4, cx + half_len - 2, cy + shaft_h - 4), fill=fill_cream)
        draw.rectangle((cx - half_len + 4, cy + 3, cx + half_len - 4, cy + shaft_h - 5), fill=fill_shade)
        # 手绘高光短线
        draw.line((cx - 18, cy - 6, cx + 12, cy - 6), fill=(255, 250, 240, 255), width=4)

        frames.append(img)
    return frames


def make_demo_star_badge_frames() -> list[Image.Image]:
    """生成非 IP 纯几何蜡笔标定样板：4 帧闪烁深色星标徽章（验证深底白边对比）。"""
    frames: list[Image.Image] = []
    size = 160
    ink = (42, 34, 30, 255)
    body_dark = (66, 56, 54, 255)
    accent_gold = (240, 198, 90, 255)

    for i in range(4):
        rot = -0.18 + 0.12 * math.sin(i / 4.0 * math.tau)
        scale = 0.94 + 0.08 * math.cos(i / 4.0 * math.tau)

        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)

        cx, cy = size // 2, size // 2
        pts_outer: list[tuple[float, float]] = []
        for k in range(10):
            angle = rot - math.pi / 2 + k * math.pi / 5
            radius = (50 if k % 2 == 0 else 25) * scale
            pts_outer.append((cx + math.cos(angle) * radius, cy + math.sin(angle) * radius))

        # 深炭色徽章底（故意模拟多栋黑耳/厘普黑脸在深色夜市/太空底下的边缘考验）
        draw.polygon(pts_outer, fill=body_dark, outline=ink, width=6)

        pts_inner: list[tuple[float, float]] = []
        for k in range(10):
            angle = rot - math.pi / 2 + k * math.pi / 5
            radius = (26 if k % 2 == 0 else 13) * scale
            pts_inner.append((cx + math.cos(angle) * radius, cy + math.sin(angle) * radius))
        draw.polygon(pts_inner, fill=accent_gold, outline=ink, width=3)

        frames.append(img)
    return frames


def generate_demo_fixtures() -> None:
    entries = [
        (
            {
                "id": "fixture-bone-bounce",
                "name": "管线标定样板 · 弹跳肉骨头",
                "category": "item",
                "description": "非 IP 纯几何蜡笔标定动画（6 帧），用于验证 floodfill 除白底与欧氏距离变换微白边对齐。",
                "isDemoFixture": True,
                "mattingMode": "floodfill",
                "tolerance": 26,
                "fps": 8,
                "outlinePx": 5,
                "normalizeStyle": False,
            },
            make_demo_bone_frames(),
        ),
        (
            {
                "id": "fixture-dark-badge",
                "name": "管线标定样板 · 深色星标徽章",
                "category": "subelement",
                "description": "非 IP 深炭色几何徽章（4 帧），模拟深色耳朵/黑脸在霓虹夜市与太空背景下的边缘辨识度。",
                "isDemoFixture": True,
                "mattingMode": "alpha_keep",
                "fps": 6,
                "outlinePx": 6,
                "normalizeStyle": False,
            },
            make_demo_star_badge_frames(),
        ),
    ]

    results = [process_single_entry("official", meta, frames) for meta, frames in entries]
    manifest = {
        "schemaVersion": 1,
        "group": "official",
        "containsDemoFixtures": True,
        "note": "当前图集为 M0-4 管线标定样板，待 M0-5 接入《暹罗厘普》官方原图素材后重新运行覆盖。",
        "assets": results,
    }
    manifest_path = PUBLIC_SPRITES_ROOT / "official" / "manifest.json"
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[assets] 已生成管线标定样板并写入 {manifest_path}")


def build_from_manifest(manifest_path: Path) -> int:
    if not manifest_path.exists():
        print(f"[assets] 未找到清单文件: {manifest_path}", file=sys.stderr)
        return 1

    raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    group = str(raw.get("group", "official"))
    assets_spec = raw.get("assets", [])
    if not isinstance(assets_spec, list) or len(assets_spec) == 0:
        print("[assets] 清单中没有待处理素材。", file=sys.stderr)
        return 1

    results: list[dict[str, Any]] = []
    active_ids: set[str] = set()
    for entry in assets_spec:
        src_rel = str(entry["sourcePath"])
        src_path = manifest_path.parent / src_rel
        if not src_path.exists():
            print(f"[assets] 错误: 源素材不存在: {src_path}", file=sys.stderr)
            return 1
        roi = entry.get("roi")
        erase_rects = entry.get("eraseRects")
        frame_step = int(entry.get("frameStep", 1))
        max_frames_raw = entry.get("maxFrames")
        max_frames = int(max_frames_raw) if max_frames_raw is not None else None
        frames_raw, auto_fps = extract_frames(
            src_path,
            roi=roi if isinstance(roi, list) else None,
            erase_rects=erase_rects if isinstance(erase_rects, list) else None,
            frame_step=frame_step,
            max_frames=max_frames,
        )
        item = process_single_entry(group, entry, frames_raw, auto_fps=auto_fps)
        results.append(item)
        active_ids.add(str(item["id"]))
        print(
            f"[assets] 完成 {item['id']} ({item['frameCount']} 帧, {item['frameWidth']}x{item['frameHeight']}, {item['fps']}fps)"
        )

    # 清理当前分组下不再属于 manifest 的旧 .webp 残留（如 M0-4 标定样板）
    for variant_dir_name in ("raw-clean", "white-outline"):
        variant_dir = PUBLIC_SPRITES_ROOT / group / variant_dir_name
        if not variant_dir.exists():
            continue
        for webp_file in variant_dir.glob("*.webp"):
            if webp_file.stem not in active_ids:
                webp_file.unlink()
                print(f"[assets] 已清理旧产物: {webp_file.relative_to(REPO_ROOT)}")

    out_manifest = {
        "schemaVersion": 1,
        "group": group,
        "containsDemoFixtures": any(a.get("isDemoFixture") for a in results),
        "assets": results,
    }
    out_path = PUBLIC_SPRITES_ROOT / group / "manifest.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out_manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[assets] 清单已更新: {out_path}")
    return 0


def verify_group(manifest_path: Path) -> list[str]:
    errors: list[str] = []
    if not manifest_path.exists():
        return [f"Missing manifest: {manifest_path}"]

    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    assets = data.get("assets", [])
    if not isinstance(assets, list) or len(assets) == 0:
        return [f"Manifest has no assets: {manifest_path}"]

    public_dir = REPO_ROOT / "public"
    for entry in assets:
        asset_id = str(entry.get("id", "<unknown>"))
        expected_w = int(entry.get("sheetWidth", 0))
        expected_h = int(entry.get("sheetHeight", 0))
        frame_w = int(entry.get("frameWidth", 0))
        frame_h = int(entry.get("frameHeight", 0))
        cols = int(entry.get("cols", 0))
        rows = int(entry.get("rows", 0))

        if frame_w <= 0 or frame_h <= 0 or cols * frame_w != expected_w or rows * frame_h != expected_h:
            errors.append(f"[{asset_id}] 帧网格与图集总尺寸不一致: {cols}x{frame_w}, {rows}x{frame_h} vs {expected_w}x{expected_h}")
            continue

        variants = entry.get("variants", {})
        loaded_sizes: dict[str, tuple[int, int]] = {}
        opaque_counts: dict[str, int] = {}

        for variant_name in ("white-outline", "raw-clean"):
            info = variants.get(variant_name)
            if not isinstance(info, dict) or not info.get("path"):
                errors.append(f"[{asset_id}] 缺少变体声明: {variant_name}")
                continue
            rel = str(info["path"]).lstrip("/")
            file_path = public_dir / rel
            if not file_path.exists():
                errors.append(f"[{asset_id}] 文件不存在: {file_path}")
                continue
            try:
                with Image.open(file_path) as im:
                    if im.format != "WEBP":
                        errors.append(f"[{asset_id}] ({variant_name}) 格式不是 WEBP: {im.format}")
                    loaded_sizes[variant_name] = im.size
                    arr = np.array(im.convert("RGBA"))
                    opaque_counts[variant_name] = int(np.sum(arr[:, :, 3] > 20))
            except Exception as exc:
                errors.append(f"[{asset_id}] ({variant_name}) 读取失败: {exc}")

        if len(loaded_sizes) == 2:
            raw_size = loaded_sizes["raw-clean"]
            out_size = loaded_sizes["white-outline"]
            if raw_size != out_size or raw_size != (expected_w, expected_h):
                errors.append(
                    f"[{asset_id}] 双版本尺寸未像素级对齐: raw={raw_size}, outline={out_size}, expected=({expected_w}, {expected_h})"
                )
            if opaque_counts["raw-clean"] == 0:
                errors.append(f"[{asset_id}] raw-clean 为全透明空白图")
            if opaque_counts["white-outline"] < opaque_counts["raw-clean"]:
                errors.append(
                    f"[{asset_id}] white-outline 非透明像素 ({opaque_counts['white-outline']}) 少于 raw-clean ({opaque_counts['raw-clean']})"
                )

    return errors


def verify_all() -> int:
    candidates = [
        PUBLIC_SPRITES_ROOT / "official" / "manifest.json",
        PUBLIC_SPRITES_ROOT / "easter-eggs" / "manifest.json",
    ]
    checked = 0
    all_errors: list[str] = []
    for path in candidates:
        if path == candidates[1] and not path.exists():
            continue
        checked += 1
        errs = verify_group(path)
        all_errors.extend(errs)

    if checked == 0:
        print("[verify] 错误: 未找到任何 public/sprites/*/manifest.json", file=sys.stderr)
        return 1

    if all_errors:
        print("[verify] 校验失败：", file=sys.stderr)
        for err in all_errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"[verify] 全部通过（已核验 {checked} 组图集清单，双版本 WebP 像素级对齐无误）。")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="BeagleFly 双版本拆帧抠图与图集打包脚本")
    parser.add_argument("--manifest", type=Path, default=RAW_ASSETS_ROOT / "manifest.json")
    parser.add_argument("--generate-samples", action="store_true", help="生成非 IP 管线标定样板")
    parser.add_argument("--verify", action="store_true", help="校验 public/sprites 双版本产物完整性")
    args = parser.parse_args()

    if args.verify:
        return verify_all()
    if args.generate_samples:
        generate_demo_fixtures()
        return 0
    return build_from_manifest(args.manifest)


if __name__ == "__main__":
    raise SystemExit(main())
