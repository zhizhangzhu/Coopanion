# `figure.js` / `portrait.js` / `model.json` — 小小情分层形象

独立形象 ID：`xiaoxiaoqing`。默认配色只有 `default`；服装为 `sunflowers`（向日葵款）与 `sunhat`（太阳帽款）。预设分别为 `default-sunflowers`、`default-sunhat`。形象包当前版本为 `1.3.0`。安装或加载此包不会修改 Coo、大肥鱼或当前装扮选择。

`body-atlas.png` 与 `head-atlas.png` 是根据已确认外观制作的分层素材。`model.json` 记录每个部件的裁切区域、绘制区域与分组。`portrait-sunflowers.png` 与 `portrait-sunhat.png` 是此前生成并确认的原图，按原字节保存。`portrait.js` 以同一缩放裁切头部、后发和脖子；静止睁眼与嘴形直接使用原图像素。动作关节和遮挡处仍使用补绘图层，身体不是原图的整图贴片。

运行时复用 `kit.createBody`，由它处理移动、跳跃、拖拽、触摸、碰撞、动作完成和移动到达回执。绘制器控制前后发、脸、眼、嘴、袖子、腿、饰带与头饰。20 个表情（含「可怜」）使用原眼图层与独立的挤眼、爱心眼、旋转晕眩眼、睡眼、眉形、腮红、汗滴、泪痕及提示符。额外处理被拎起、腾空、落地、晕眩后回神、睡醒和倾听状态。动作的节奏与语义参照鲸鱼形象：拖拽时挣动手脚，头发与饰物跟随惯性；奔跑时双臂后摆，点头、摇头、挥手、鞠躬、发抖、扑腾和跳舞各自驱动对应部件。两套服装切换保留同一身体和动作状态。部件按原始宽高比绘制；表情变化仅遮罩替换眼睛、嘴巴的小范围区域，按各原图的眼睛与嘴部锚点定位；可见眼部裁切路径保留刘海遮挡。头颈旋转轴位于下颌与领口交界，原图脖子跨过下颌和两种姿态的领口。「可怜」使用低垂眼皮、含泪高光与小幅下弯嘴，不产生大哭泪滴。绘制器抵消共享身体的非等比挤压，并按当前部件姿势计算原生窗口裁切边界。坐姿与睡姿使用 `seated.png`：裙摆铺地，双腿沿地面向前伸出；起坐过渡切换站姿腿与坐姿图层，触摸区域和窗口边界随身体下降更新。尾巴、鳍的表现转由头发、饰带和手臂承担。

新版装扮页会显示此内置形象。现有支持形象包 API 2 的客户端也可在「装扮 → 导入」选择本目录打包的 ZIP；导入后选择「小小情」，原有形象仍可选择。不要将本包覆盖到 `whale/` 或 `coo/`。

本项目生成的素材及图层布局见 `assets.json`。运行 `pnpm exec tsx scripts/preview-xiaoxiaoqing.ts` 可生成离线动画预览，使用真实绘制器和身体组件，包含表情、动作、切装、指针互动与拖拽演示；预览不连接 QQ、AstrBot 或模型。

## English

An independent API 2 figure with one colour scheme and two outfits. It uses the shared body for motion, touch and delivery receipts, and independently transforms the layered hair, face, arms, legs and accessories. Approved head images are copied without modification. SVG clipping separates their front, back hair and neck at one uniform scale. Neutral eyes, mouth, fringe and hat keep the approved pixels; expression changes replace only their masked facial regions. Generated joints and hidden surfaces support the animated body.

Version 1.3.0 follows the whale figure’s facial semantics, gesture timing and held/airborne/landing transitions. Dragging squints the visible eye, opens the mouth, shows sweat and animates the arms, legs, hair and ornaments. Hearts, spirals, sleeping lids, brows, blush and expression effects supplement the original sprites. Tail and fin motion is adapted to hair, ribbons and arms; seated poses use a dedicated floor-level skirt and extended-leg sprite. A separate pleading face adds watery highlights without the crying particle emitter.

Parts retain their source aspect ratios. Expression variants follow each approved portrait’s own eye and mouth anchors and its visible-eye clipping paths. The original neck bridges the jaw and collar in standing and seated poses. Seated legs extend along the floor; the renderer cancels unequal whole-body stretch and updates the native window crop with it.

On clients without the bundled figure, import its ZIP through Dress up → Import. Existing figure directories and selections are preserved. The offline preview built by `scripts/preview-xiaoxiaoqing.ts` uses the actual renderer and shared body without connecting to QQ or a model.
