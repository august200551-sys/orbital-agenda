# Copilot instructions

开始任何修改前，先阅读根目录 `AGENTS.md` 和 `docs/ARCHITECTURE.md`，并遵守其中的测试、存档兼容和素材许可要求。

关键约束：

- 使用 Node.js 22，提交前运行 `npm run check`、`npm test`、`npm run build`、`npm run verify`。
- 第二任期是 8 个量子节点、8 个芯片选项、2 个量子力学事件、3 个算法事件，总计 21 项。
- 不恢复已删除的天气、海岸描边、旧云层、NDVI 和未使用依赖。
- 不提交 `node_modules/`、`dist/`、验证截图、玩家存档、密钥或 `ASSET-NOTICE.md` 所列的权利未确认素材。
- 不为了消除失败而删除有效测试或弱化断言；先定位实际行为。
- 改动应小而可审查，并同步 README、测试和相关文档。
