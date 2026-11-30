# 架构与修改地图

## 1. 运行入口与数据流

浏览器入口是 `src/main.tsx`，它挂载 React、注册生产环境 Service Worker，并进入 `src/App.tsx` 的唯一页面 `src/pages/Home.tsx`。

```text
main.tsx
  → App.tsx
    → Home.tsx
      → startGame()（src/game/boot.ts）
        → Simulation（规则与存档）
        → OrbitalScene（Three.js 场景）
        → AudioSystem（Web Audio）
        → GameLoop（固定 60 Hz 更新 + 每帧渲染）
```

React 通过 `useSyncExternalStore` 读取 `Simulation.getSnapshot()`。用户操作调用 `GameController`，模拟层发出新快照，场景通过 `scene.sync(state)` 同步，但三维动画循环与 React 渲染保持独立。

## 2. 目录职责

| 路径 | 职责 |
|---|---|
| `src/main.tsx` | React 入口、Service Worker 注册 |
| `src/App.tsx` | 页面路由 |
| `src/pages/Home.tsx` | 第一任期 UI、共享 HUD、动效指标条、存档与事件界面 |
| `src/pages/SecondTerm.tsx` | 第二任期项目、量子、芯片、台湾和年度事件 UI |
| `src/components/TelemetryViz.tsx` | 无依赖 SVG 数据可视化（进度环、财政收支构成条、趋势折线、四集团对比、战略态势仪表盘、影响标签） |
| `src/components/telemetry.test.ts` | 遥测历史记录与事件影响解析单元测试 |
| `src/game/china-blueprint.ts` | 中国东西宏观区划（农业／科技）、西南三镇／西藏／新疆／华北东南陆域基地与北部湾／渤海绿紫粉海洋基地数据 |
| `src/game/china-blueprint.test.ts` | 中国战略蓝图坐标、第三任期理论边界与区划弧线完整性单测 |
| `src/components/ChinaBlueprintPanel.tsx` | 中国战略区划与海洋蓝图交互面板及第二任期联动入口 |
| `src/game/boot.ts` | 控制器组装、键盘、音效、游戏循环和调试接口 |
| `src/game/simulation.ts` | 全部规则、AI 推演、事件、季度结算、胜负和存档规范化 |
| `src/game/types.ts` | 控制器、状态、事件和第二任期类型 |
| `src/game/data.ts` | 集团、第一任期项目、政策和普通事件数据 |
| `src/game/second-term.ts` | 第二任期项目、量子、芯片和年度事件数据 |
| `src/game/lunar-science.ts` | GLD100 科学成果链 |
| `src/game/change-mission.ts` | 嫦娥任务与月貌更新事件链 |
| `src/game/scene.ts` | 行星、国家填色、模型、轨道、相机和嫦娥测绘动画 |
| `src/game/earth-system.ts` | WGS84 几何、五层光学大气、OVATION 极光 |
| `src/game/solar.ts` | 太阳赤纬和黄经计算 |
| `src/game/solar.test.ts` | 太阳方向单元测试 |
| `src/game/procedural-galaxy.ts` | 适配自 deep-earth-3d 的 3D 银河生成器：旋臂、尘埃、星群、太阳轨道、银心黑洞与五颗 S 星开普勒轨道；独立视图，不改变玩法状态 |
| `src/game/procedural-galaxy.test.ts` | 银河数据、确定性、移动端降采样与动画单元测试 |
| `src/game/engine.ts` | 固定步长循环 |
| `src/game/audio.ts` | 合成音效和环境音 |
| `src/game/storage.ts` | `localStorage` 安全读写包装 |
| `src/game/star-catalog.json` | HYG 派生恒星目录，CC BY-SA 4.0 |
| `public/` | 本地图片、纹理、模型、图标和数据 |
| `scripts/verify-game.mjs` | 基础真实浏览器验证 |
| `scripts/verify-mobile-second-term.mjs` | 移动触屏与完整第二任期验证 |
| `scripts/generate-sw.mjs` | 生产离线缓存清单 |
| `scripts/build-output.ts` | 构建输出完整性校验和旧文件清理 |

## 3. 模拟与存档

`Simulation` 是唯一玩法状态来源。`GameSnapshot` 同时包含当前控制集团的数据和四个集团的独立 `ActorState`。

关键存档规则：

- 文件键：`game.orbital-mandate-save-v3`。
- `validSave()` 检查版本、回合、集团、项目和字段结构。
- `normalizeSave()` 规范第二任期、科学事件、嫦娥事件和月面测绘状态。
- 只有 `playing` 或 `paused` 可续档；胜利和失败会清除对应存档。
- 第一任期胜利后调用 `startSecondTerm()`，继承最终集团及财政、科研、民意、债务，行政力改为 3。
- 修改字段时同时考虑顶层快照、`blocs` 中的集团副本、`syncControlled()` 与 `loadActor()`，避免数据不同步。

## 4. 第一任期

第一任期项目定义在 `data.ts`：

- AI 发展、海洋探索、复用航天、拉格朗日移民局、远地点勘探、载人登月。
- 每项 3 阶段，共 18 阶段。
- 解锁由回合、累计阶段、前置项目和国际合作共同决定。
- 每次成功拨款会触发其他三个集团的一次 AI 合法行动。

特殊事件：

- `lunar-science.ts`：三份 GLD100 成果按顺序确认。
- `change-mission.ts`：嫦娥一号、嫦娥二号、月貌更新依次确认。
- 嫦娥测绘进度由 `scene.ts` 回报给 `updateLunarMappingProgress()`，每 2% 写入存档。

## 5. 第二任期

第二任期数据在 `second-term.ts`，界面在 `pages/SecondTerm.tsx`。

进度组成：

| 内容 | 数量 |
|---|---:|
| 2019—2026 量子计算机节点 | 8 |
| 2019—2026 芯片选项 | 8 |
| 2022、2025 量子力学事件 | 2 |
| 2020、2023、2025 中国算法事件 | 3 |
| **总计** | **21** |

年度推进在 `advanceTurn()`：每 10 次结算一年，最多 170 次。`eventsForYear()` 决定年度事件，`resolveSecondEvent()` 应用事件效果。

台湾与台积电状态位于 `second.taiwanFocused`、`taiwanPanel` 和 `tsmcOpen`。2027 年起界面使用 NVIDIA 图片；公开仓库若未恢复这些授权图片，应明确记录为素材缺失，而不是逻辑故障。

## 6. 三维渲染

`OrbitalScene` 管理场景、相机、纹理、模型和轨道动画；`DetailedEarthAtmosphere` 只负责光学大气与 OVATION 极光。

当前资源选择：

- 地表桌面 8K、移动 4K。
- 银河桌面 8K、移动 4K。
- 海陆遮罩桌面 8K、移动 4K。
- 国家填色来自本地 manifest + Float32 二进制，不使用国境线。
- 极光使用 `aurora-ovation.png/json`，不再加载旧南北极光艺术图。
- 普通云层、天气 Worker、天气求解和海岸瓦片已移除，不要重新引入同名残留。

`vite.config.ts` 会在构建时检测 `public/` 中权利受限素材是否实际存在，并通过 `src/game/optional-assets.ts` 提供给场景和事件 UI。公开克隆缺少这些文件时使用程序化模型或图标回退；完整本地版本继续加载原始文件。新增可选素材时应沿用这一模式，避免启动或事件打开时产生 404。

调试接口：

- `window.__GAME_READY__`：首帧渲染后置为 true。
- `window.__gameDebug()`：返回 `{ state, performance }`，验证脚本依赖这些字段。
- `countryVectorReady`、`countryVectorFailed`、`taiwanVectorTriangles` 是国家填色验证的重要诊断。

## 7. 常见修改位置

| 需求 | 优先修改 |
|---|---|
| 改第一任期成本、解锁、项目文案 | `data.ts`，必要时同步 `simulation.ts` |
| 改第二任期年度内容 | `second-term.ts` + `SecondTerm.tsx` + 专项验证 |
| 改季度收入、债务、民意、胜负 | `simulation.ts`，增加对应测试 |
| 改存档字段 | `types.ts`、`simulation.ts` 的读取／规范化、`storage` 兼容性 |
| 改地球、月球、轨道或相机 | `scene.ts`、`earth-system.ts`、`solar.ts` |
| 改移动布局或触摸 | `index.css`、Three OrbitControls、移动专项验证 |
| 添加运行素材 | `public/` + `CREDITS.md` + `ASSET-NOTICE.md` 许可复核 |
| 改离线缓存 | `generate-sw.mjs` 和生产构建验证 |

## 8. 验证设计

`verify-game.mjs` 使用本地静态服务器和 Playwright，检查标题渲染、开始游戏、国家填色、暂停和控制台。

`verify-mobile-second-term.mjs` 覆盖：

- 真实单指拖动与双指捏合。
- 移动 4K 资源，不误载桌面 8K。
- 第一任期胜利进入第二任期。
- 2019—2026 全部年度选项和事件。
- 台湾、EUV、台积电、图片切换、存档恢复。
- 2027 NVIDIA 事件和 2036 年 170 次结算结局。

专项脚本用独立浏览器存档构造第一任期临近胜利的状态，不接触真实玩家存档。不要为了加快测试而删除关键状态断言。
