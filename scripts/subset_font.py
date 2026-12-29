#!/usr/bin/env python3
"""生成《多栋快飞！》离线圆体手写风 WOFF2 字体子集（目标体积 150–350 KB）。

默认从 Google Fonts 官方仓库下载 SIL OFL 1.1 开源字体 ZCOOL KuaiLe，
缓存至 raw-assets/fonts/ZCOOLKuaiLe-Regular.ttf（支持 --source 指定本地字体）。
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_FONT_CACHE = REPO_ROOT / "raw-assets" / "fonts" / "ZCOOLKuaiLe-Regular.ttf"
DEFAULT_OUTPUT_WOFF2 = REPO_ROOT / "public" / "fonts" / "beaglefly-display.woff2"
DEFAULT_MANIFEST = REPO_ROOT / "public" / "fonts" / "font-manifest.json"

FONT_URL = (
    "https://raw.githubusercontent.com/google/fonts/main/ofl/"
    "zcoolkuaile/ZCOOLKuaiLe-Regular.ttf"
)
FONT_NAME = "ZCOOL KuaiLe"
FONT_LICENSE = "SIL Open Font License 1.1 (OFL-1.1)"

# 游戏全量核心文案、20 大世界名、词条、黑店与图鉴高频词
GAME_VOCABULARY = """
多栋快飞！比格多栋 暹罗厘普 粉兔秀珍 胡萝卜张田中 鹈鹕小河 四荤一素
非商业开源同人作品 原创源代码 版权声明 荣誉藏品柜 厘普改装黑店
闯关远征模式 高随机无尽模式 首通解锁 比格大魔王皇冠
开始游戏 设置 外观与显示 音频与触感 玩法与存档 浅色 深色 跟随系统
背景音乐 音效音量 触觉震动 物理异变模式 短存档码 导入 导出 占位
夏日撒欢海滩 拆家大魔王客厅 洗澡日泡泡大逃亡 遛狗公园泥坑狂欢 应吃尽吃偷吃厨房
绝命宠物医院大逃亡 怪叫演唱会 探头兜风导航公路 多栋大闹水族馆 人形比格整顿职场
奇迹多栋毛绒娃娃机 赛博霓虹恶魔狗夜市 断电呼呼狗窝睡梦海 太空比格骨头星系 比格受害者联盟终局
金陵南京梧桐秋韵 枫叶加拿大冰川雪原 潮汕卤水狮头鹅盛宴 意大利美食狂欢厨房 顶奢名品商场与水晶酒店
深潜蓄力 破水高飞 大耳滑翔 借势连潜 丝滑入水 精神状态领先地球三圈 优雅摆烂
肺活量 大耳朵空气动力 体魄与疯狗冲刺 家族伙伴羁绊 骨头币 肉骨头 大金骨头
比格震波 顺风招风大耳 深潜蓄能永动机 四荤一素团宠 丝滑跳水大师 私藏冻干救急
横握手机体验更佳 继续竖屏浏览 返回主菜单 关闭 确认 取消 重试 加载中 锁定
官方素材双版本同屏审阅 页 海滩 霓虹夜市 太空星系 透明棋盘格 并排对比
微白边贴纸版 纯透明黑线版 一键切换 播放 暂停 上一帧 下一帧 倍速 缩放 分类
当前为管线标定样板 待接入官方素材 像素级对齐 体积 帧率 锚点
""".strip()

# 高频通用简体汉字池（与 GAME_VOCABULARY 去重后合并，覆盖动态战绩评语与常规 UI）
COMMON_ZH_POOL = (
    "的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改清己美再采转更单风切打白教速花带安场身车例真务具万每目至达走积示议声报斗完类八离华名确才科张信马节话米整空元况今集温传土许步群广石记需段研界拉林律叫且究观越织装影算低持音众书布复容儿须际商非验连断深难近矿千周委素技备半办青省列习响约支般史感劳便团往酸历市克何除消构府称太准精值号率族维划选标写存候毛亲快效斯院查江型眼王按格养易置派层片始却专状育厂京识适属圆包火住调满县局照参红细引听该铁价严"
    "啊呀哦喂哈嘿呜哇吧呢吗啦嘛着了过得地飞跑跳潜浮游冲撞摔破裂炸燃闪亮暗高低快慢轻重长短大小多少新旧好坏真假美丑甜酸苦辣咸香脆滑软硬冷热暖凉干湿明晴雨雪风雷云雾浪潮星月阳日夜晨暮冬春夏秋"
    "狗猫兔鸟鹅鱼虾蟹肉骨饼干汤茶奶酒饭菜粥面果瓜糖豆盐油醋酱辣锅碗盆杯勺筷桌椅门窗床被垫毯灯钟镜书笔纸画框绳带圈帽鞋衣裤袜包袋盒球环塔楼桥船车飞机票牌旗"
    "狂笑哭怒惊怕爱恨想念忘记梦醒睡吃喝玩乐买单省花赚赔赢输冠亚季榜牌勋章奖品收集解锁升级强化满级属性耐力护盾冲刺速度倍率距离时间秒分时周日年纪录最佳总计当前剩余上限"
)


def download_font(dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 100_000:
        print(f"[font] 使用已缓存字体: {dest} ({dest.stat().st_size:,} bytes)")
        return dest
    print(f"[font] 正在下载开源字体 {FONT_NAME} -> {dest}")
    req = urllib.request.Request(FONT_URL, headers={"User-Agent": "BeagleFly-FontSubset/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = resp.read()
    dest.write_bytes(data)
    print(f"[font] 下载完成: {len(data):,} bytes")
    return dest


def build_charset(max_common_zh: int) -> str:
    ascii_chars = "".join(chr(c) for c in range(0x20, 0x7F))
    punctuation = "！“”‘’（），。、：；？《》〈〉「」『』【】—…·～℃×÷±→←↑↓↔"
    ordered: list[str] = []
    seen: set[str] = set()

    for ch in ascii_chars + punctuation + GAME_VOCABULARY:
        if ch.isspace() and ch != " ":
            continue
        if ch not in seen:
            seen.add(ch)
            ordered.append(ch)

    zh_added = 0
    for ch in COMMON_ZH_POOL:
        if ch in seen:
            continue
        seen.add(ch)
        ordered.append(ch)
        zh_added += 1
        if zh_added >= max_common_zh:
            break

    return "".join(ordered)


def generate_subset(source_path: Path, output_path: Path, text: str) -> int:
    font = TTFont(str(source_path))
    options = Options()
    options.flavor = "woff2"
    options.desubroutinize = False
    options.hinting = False
    options.layout_features = ["kern", "liga", "calt"]
    options.name_IDs = [0, 1, 2, 4, 6]

    subsetter = Subsetter(options=options)
    subsetter.populate(text=text)
    subsetter.subset(font)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(output_path))
    return output_path.stat().st_size


def main() -> int:
    parser = argparse.ArgumentParser(description="生成离线圆体手写风 WOFF2 字体子集")
    parser.add_argument("--source", type=Path, default=None, help="本地 TTF/OTF 源字体路径")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_WOFF2, help="输出 WOFF2 路径")
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST, help="输出清单 JSON 路径")
    parser.add_argument("--min-kb", type=int, default=150, help="目标最小 KB")
    parser.add_argument("--max-kb", type=int, default=350, help="目标最大 KB")
    args = parser.parse_args()

    source_path = args.source if args.source else download_font(DEFAULT_FONT_CACHE)
    if not source_path.exists():
        print(f"[font] 错误: 源字体不存在: {source_path}", file=sys.stderr)
        return 1

    min_bytes = args.min_kb * 1024
    max_bytes = args.max_kb * 1024

    # 先尝试包含全部高频简体字，再按需要自动微调体积落在目标区间内
    chosen_size = 0
    chosen_chars = ""
    candidates = [len(COMMON_ZH_POOL), 750, 620, 500, 420, 340, 260, 180, 120, 60, 0]
    for limit in candidates:
        charset = build_charset(limit)
        size = generate_subset(source_path, args.output, charset)
        chosen_size = size
        chosen_chars = charset
        print(f"[font] 尝试 common_zh={limit}: chars={len(charset)}, size={size / 1024:.1f} KB")
        if min_bytes <= size <= max_bytes:
            break
        if size < min_bytes:
            break

    # 若字库偏大导致所有候选项都超上限，提示用户
    if chosen_size > max_bytes:
        print(
            f"[font] 警告: 当前子集 {chosen_size / 1024:.1f} KB 超过目标上限 {args.max_kb} KB",
            file=sys.stderr,
        )
        return 2

    font_out = TTFont(str(args.output))
    glyph_count = len(font_out.getGlyphOrder())
    manifest = {
        "fontFamily": "BeagleDisplay",
        "sourceFont": FONT_NAME if args.source is None else source_path.name,
        "license": FONT_LICENSE,
        "file": str(args.output.relative_to(REPO_ROOT)),
        "bytes": chosen_size,
        "kb": round(chosen_size / 1024, 1),
        "charCount": len(chosen_chars),
        "glyphCount": glyph_count,
    }
    args.manifest.parent.mkdir(parents=True, exist_ok=True)
    args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[font] 已生成 {args.output} ({chosen_size / 1024:.1f} KB, {glyph_count} glyphs)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
