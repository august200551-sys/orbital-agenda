# AI 协作指南

本文件面向参与修改本项目的 AI 助手和自动化开发工具。开始修改前，同时阅读 `docs/ARCHITECTURE.md`、`README.md` 和 `ASSET-NOTICE.md`。

## 项目是什么

《人类世：轨道议程》是一个浏览器优先的地球—月球三维政治策略游戏，也保留 Capacitor Android／iOS 构建入口。

- React 19 + TypeScript + Vite：界面和构建。
- Three.js：地球、月球、大气、极光、轨道与模型。
- 本地 JSON／PNG／JPG／BIN／GLB：全部运行数据，不依赖在线后端。
- `localStorage`：v3 本地存档，不跨设备同步。
- Playwright：真实浏览器启动、触屏与第二任期回归。
- Vitest：现有数学与太阳方向单元测试。

## 环境与常用命令

使用 Node.js 22。不要手动编辑 `package-lock.json`，依赖变化必须通过 npm 命令生成。

```bash
npm ci
npm run dev          # 本地开发
npm run check        # TypeScript 项目检查
npm test             # Vitest 单元测试
npm run build        # 完整生产构建，输出 dist/
npm run verify       # 需先 build；启动、渲染、国家填色、暂停、控制台
npm run verify:extended  # 需先 build；移动触屏与完整第二任期专项回归
```

可选的额外死代码检查：

```bash
npx tsc -p tsconfig.app.json --noUnusedLocals --noUnusedParameters --pretty false
```

`verify:extended` 会建立独立浏览器存档，不读取或修改玩家自己的存档。公开仓库缺少 `ASSET-NOTICE.md` 所列图片时，涉及这些图片的断言不能通过；只有在本地合法恢复素材后才能执行完整专项断言。CI 只要求基础 `npm run verify`。

## 修改纪律

1. 先做最小、可审查的改动，不做无关的全项目重写或格式化。
2. 保留现有中文界面、代码命名、样式和双任期玩法，除非任务明确要求改变。
3. 不提交 `node_modules/`、`dist/`、`verification-shots/`、日志、本地存档或 `.env`。
4. 不提交任何密钥、令牌、账号密码或个人隐私信息。
5. 新增依赖前先说明必要性；不要把 Phaser、Rapier 等未使用框架重新加入项目。
6. 修改逻辑后同步更新测试、README 和相关开发文档。
7. 交付前必须说明修改内容、运行的检查、未覆盖的风险，不能只说“已完成”。

## 当前版本的刻意决定

以下内容是有意删除或禁用，不应仅凭“功能不完整”而恢复：

- `public/data/weather-2026/`、天气 Worker、天气求解模块和全部普通云层。
- `public/data/coastline/` 及海岸描边加载器。
- 永远隐藏的旧大气球、旧云球、国境线和集团外框。
- `src/game/input.ts`、`config.ts`、`state.ts` 中未被入口使用的通用模板代码。
- NDVI、土地覆盖、旧高清图集和重复地球纹理。

当前大气只保留五个光学温度层和 NOAA OVATION 体积极光。国家二进制只包含可见填色，不包含国境线。

## 不得破坏的玩法不变量

### 第二任期

- 2019—2026 共 **8 个量子计算机年度节点**。
- 2019—2026 共 **8 个芯片采购／预订选项**。
- 2022、2025 共 **2 个量子力学事件**。
- 2020、2023、2025 共 **3 个中国算法事件**。
- 总科技进度为 **8 + 8 + 2 + 3 = 21**，界面和进度条都必须使用 21。
- 每 10 次季度结算推进一年，2019—2036 共 170 次结算。
- 公共支持允许超过 100%，不能在季度结算时重新截断为 100。

### 第一任期与存档

- 第一任期六项议程共 18 个阶段。
- 科学成果和嫦娥事件只能由指定确认按钮推进，不能被背景点击、暂停或季度结算绕过。
- 存档键为 `game.orbital-mandate-save-v3`，结构版本为 3。
- 修改存档结构时必须保留旧存档读取、结构校验和规范化逻辑；不要静默清除玩家进度。
- `window.__GAME_READY__` 和 `window.__gameDebug` 是验证脚本依赖的调试接口，改名时必须同步所有验证。

### 渲染与资源

- 桌面地表：`earth-nasa-sentinel-2026-natural-8k.jpg`。
- 移动地表：`earth-nasa-sentinel-2026-natural-mobile-4k.jpg`。
- 桌面与移动银河、海陆遮罩也必须按 `(pointer: coarse)` 分支选择。
- 新增 `procedural-galaxy.ts` 是独立的 3D 银河视图，桌面 34,000 颗星／3,200 个尘埃点，移动端 16,500／1,400；银心和 5 颗 S 星只在近距视角显示，不要修改玩法状态来支撑该视图，返回时必须恢复原相机与 HYG 星空。
- `geopolitical-countries-10m.bin` 中每个填色顶点为 3 个 Float32，即 12 字节；`fillOffset + fillVertices * 12` 不得超过文件长度。不要直接手工编辑二进制。
- 台湾独立填色应有 606 个三角形；基础验证会检查它。
- 权利受限素材由 `vite.config.ts` 在构建时检测，并通过 `src/game/optional-assets.ts` 暴露可用性。缺失时使用已有模型或图标回退，不要重新引入启动 404。

## 素材与许可红线

- 原创代码及项目原创文档是 MIT；第三方内容不自动变成 MIT。
- `src/game/star-catalog.json` 仍为 CC BY-SA 4.0。
- 不得把 `ASSET-NOTICE.md` 中列出的 7 个文件加入公开仓库，除非仓库所有者提供了明确公开分发授权。
- 不要把完整本地素材包上传到公开仓库、Release、Issue 或 PR 附件。
- 修改 `CREDITS.md` 中的素材时，必须同步来源和许可说明。

## 修改后的最低验收

普通改动：

```bash
npm run check
npm test
npm run build
npm run verify
```

以下情况还应运行 `npm run verify:extended`：

- 第二任期、量子、芯片、年度事件或进度变化。
- 台湾、台积电、相关图片或存档恢复变化。
- 触屏、OrbitControls、移动端 CSS 或移动资源选择变化。

图形变化需要同时检查标题、游戏画面和暂停截图。资源清理还要检查生产目录没有失效请求。不要保留验证截图、临时备份或运行中的开发服务器。

## 推荐提交说明

提交或 PR 中写明：

- 修改了哪些文件和玩法。
- 为什么这样修改。
- 执行了哪些命令及实际结果。
- 是否触碰素材许可、存档兼容、移动资源或第二任期进度。
- 仍然存在的限制和需要人工复核的画面。
