# 素材与开源许可边界

## 代码

本仓库的原创源代码及项目原创文档采用根目录 `LICENSE` 中的 MIT License。MIT 许可不自动覆盖第三方素材、第三方数据及用户另行提供的文件。

## 第三方内容

第三方内容继续采用其原有许可和署名要求，详见 `CREDITS.md` 及各素材目录随附的许可证。特别注意：

- `src/game/star-catalog.json` 的派生数据沿用 CC BY-SA 4.0，而不是 MIT。
- Natural Earth 数据为公共领域；NASA、Sentinel、NOAA 等素材保留原来源说明。
- `public/models/` 中的 Three.js 运行模块及模型说明保留原文件，不重新声明为 MIT。

## 未包含在公开仓库中的素材

以下文件的公开分发权利未得到确认，因此没有包含在本次公开仓库中。它们仍可能存在于作者自己的完整版本中，但不应在未经授权的情况下恢复公开分发：

- `public/models/tsmc/tsmc-hsinchu-hq.glb`
- `public/images/gld100-lunar-topography.png`
- `public/images/gld100-full-dataset.png`
- `public/images/change1-global-map.png`
- `public/images/change2-7m-map.png`
- `public/images/jensen-huang.png`
- `public/images/nvidia.png`

这些文件的来源和权利说明仍保留在 `CREDITS.md` 中。构建会检测文件是否实际存在：台积电模型缺失时使用程序化备用模型，事件图片和人物照片缺失时使用图标回退，因此公开克隆不会因故意省略素材而产生启动 404。获得授权后放入对应路径即可恢复原始画面。

作者本地生成的 `人类世-轨道议程-完整源码.zip` 属于另行私下分享的完整版本，不代表上述素材已改为 MIT 或获得公开再分发授权。
