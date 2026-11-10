# `figure.js` / `model.json` — 小小情分层形象

独立形象 ID：`xiaoxiaoqing`。默认配色只有 `default`；服装为 `sunflowers`（向日葵款）与 `sunhat`（太阳帽款）。预设分别为 `default-sunflowers`、`default-sunhat`。形象包当前版本为 `1.0.1`。安装或加载此包不会修改 Coo、大肥鱼或当前装扮选择。

`body-atlas.png` 与 `head-atlas.png` 是根据已确认外观制作的分层素材。`model.json` 记录每个部件的裁切区域、绘制区域与分组。原始定稿图保留为外观参考，不作为可变形的整图贴片；分层素材包含关节、脸底和其他遮挡补绘，拼合后的像素不会与整图逐像素相同。

运行时复用 `kit.createBody`，由它处理移动、跳跃、拖拽、触摸、碰撞、动作完成和移动到达回执。绘制器控制前后发、脸、眼、嘴、袖子、腿、饰带与头饰。19 个表情共用开眼、闭眼、半闭眼、惊讶眼及口型图层；爱心、泪滴等使用独立表情效果。两套服装切换保留同一身体和动作状态。部件按原始宽高比绘制；坐姿保持脚掌落地，裙身下移遮挡大腿上部。绘制器抵消共享身体的非等比挤压，并同步调整原生窗口裁切边界。

新版装扮页会显示此内置形象。现有支持形象包 API 2 的客户端也可在「装扮 → 导入」选择本目录打包的 ZIP；导入后选择「小小情」，原有形象仍可选择。不要将本包覆盖到 `whale/` 或 `coo/`。

本项目生成的素材及图层布局见 `assets.json`。运行 `pnpm exec tsx scripts/preview-xiaoxiaoqing.ts` 可生成离线动画预览，使用真实绘制器和身体组件，包含表情、动作、切装与指针互动；预览不连接 QQ、AstrBot 或模型。

## English

An independent API 2 figure with one colour scheme and two outfits. It uses the shared body for motion, touch and delivery receipts, and independently transforms the layered hair, face, arms, legs and accessories. Its generated production layers include hidden surfaces and are not pixel-identical to the approved flattened appearance references.

Parts retain their source aspect ratios. Seated boots stay planted; the renderer cancels unequal whole-body stretch and updates the native window crop with it.

On clients without the bundled figure, import its ZIP through Dress up → Import. Existing figure directories and selections are preserved. The offline preview built by `scripts/preview-xiaoxiaoqing.ts` uses the actual renderer and shared body without connecting to QQ or a model.
