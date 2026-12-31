# 《多栋快飞！》BeagleFly

> **非商业开源同人声明**：本项目为非商业粉丝向开源同人作品。原创源代码（物理引擎、关卡生成器、状态管理、音频合成器与 PWA 框架）采用 **`MIT License`** 开源；游戏内涉及的《暹罗厘普》（LIPU FRIENDS，“四荤一素”家族：比格多栋、暹罗猫厘普、粉兔秀珍、胡萝卜张田中、鹈鹕小河）角色形象及官方原图素材著作权与商标权归原版权方所有，**不在 `MIT License` 授权范围内**，严禁用于任何商业用途。详见 [LICENSE](./LICENSE)。

An offline-first Web/PWA roguelite arcade game featuring dive-to-launch water/air physics, persistent upgrades, and Beagle Duodong (LIPU FRIENDS).

## 核心玩法亮点

- **单指按压水空双态物理**：下层深潜蓄力 → 松手破水高飞 → 空中大耳缓降滑翔 → 高空落水借势连潜。
- **分层伙伴合体与替身护甲**：高空小河、深水张田中、表面秀珍限时合体狂欢。
- **二十大主题世界与转场**：15 个比格主题世界 + 5 个后置跨界彩蛋世界，每 `2,000m` 冲破前景主题帷幕并慢动作三选一。
- **厘普改装黑店与荣誉藏品柜**：骨头币四维持久升级、首通 `10,000m` 皇冠解锁无尽模式与头饰穿戴。
- **离线优先 PWA**：本地双备份存档、`BF1` 校验和短存档码、离线子集圆体字体与双平台静态托管配置。

## 技术栈

- **前端底座**：Vite 6 + Vue 3 + TypeScript（`strict` + `noUncheckedIndexedAccess`）+ Bun
- **界面与样式**：Tailwind CSS 4 + Reka UI（无头无障碍原语）+ `lucide-vue-next` + `vite-plugin-pwa`
- **素材与字体管线**：`uv` + Python 3.12（Pillow / NumPy / SciPy / OpenCV / fontTools）
- **部署目标**：纯静态 `dist/`，同时提供 `vercel.json` 与 Cloudflare Pages `public/_headers` / `public/_redirects`

## 常用命令

```bash
# 安装前端依赖
bun install

# 启动本地热重载开发服务（端口 50000-60000 区间，默认 54173）
bun run dev

# 类型检查
bun run typecheck

# 单元测试（Vitest）
bun run test:unit

# 生产构建（支持通过 VITE_SPRITE_VARIANT=white-outline|raw-clean|both 裁剪图集）
bun run build

# Python 素材与字体管线（uv 管理）
uv sync --project scripts
uv run --project scripts scripts/subset_font.py
uv run --project scripts scripts/process_assets.py --verify
```

## 开发期素材审阅页

在本地 `bun run dev` 启动后访问 `/asset-review`，可在浅色海滩底、深色霓虹夜市底、太空星系底与透明棋盘格下，像素级同屏对比 **版本 A（微白边贴纸版）** 与 **版本 B（紧贴蜡笔黑线纯透明版）** 双套切片，并逐帧预览精灵动画。
生产构建不包含开发期审阅页代码。

## 当前进度

- **M0-1 ~ M0-4**：已完成工程脚手架、CI、非商用版权声明、手账语义设计系统与离线子集字体、主菜单/设置局外视觉原型、Python 双版本抠图管线与 `/asset-review` 审阅页。
- **M0-5（待人工介入）**：首批核心官方原图采集、审阅与抠图版本拍板。
