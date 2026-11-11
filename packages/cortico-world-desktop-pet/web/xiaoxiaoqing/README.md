# `figure.js` / `portrait.js` / `model.json` — 小小情分层形象

独立形象 ID：`xiaoxiaoqing`，版本 `1.4.0`，形象包 API 2。只有 `default` 配色。头饰可选向日葵、太阳帽或无头饰，刘海星星可单独开启或关闭。原有 Coo、大肥鱼及已保存的形象选择保留。

`shared-head.png` 是同一张略微朝右侧身的银白发头部，包含头发、可见眼睛、肤色与脖子。所有装扮使用同一缩放、同一五官锚点和同一身体；向日葵、太阳帽与刘海星星分别叠加。朝左时沿用共享身体的水平转向。`portrait-sunflowers.png` 与 `portrait-sunhat.png` 保留此前确认的原图字节，太阳帽从后者单独裁切。`body-atlas.png` 提供裙装和手臂，`head-atlas.png` 提供眼部表情和独立配饰，`walking-legs.png` 提供脚尖同向的近远腿，`seated.png` 提供裙摆铺地、双腿向前伸出的坐姿身体。生成来源和 SHA-256 见 `assets.json`。

`model.json` 记录每个部件的裁切、绘制区域、关节和遮挡关系。`portrait.js` 分离前发、后发和脖子，仅在表情变化时遮罩替换可见眼部。共用头图的嘴部为空白，所有嘴形直接使用透明 SVG 线条，避免叠加嘴部贴片的边框。拎起时可见眼睛向鼻子内侧挤闭，两种朝向保持一致。

运行时复用 `kit.createBody` 的输入、步态、动作阶段、触摸、碰撞与完成回执。腿部从髋部摆动，鞋子绕脚踝反向补偿，脚底随共享步态抬起和落地。20 个表情（含「可怜」）及手势、拖拽、腾空、落地、睡醒、倾听等状态共用同一绘制器。拖拽时手脚挣动、头部和饰物跟随惯性；坐下与睡眠使用独立的贴地坐姿。部件保持原始宽高比，绘制器抵消共享身体的非等比挤压，并按当前姿态更新原生窗口裁切范围。

## 导入与兼容

在「装扮 → 导入」选择本目录打包的 ZIP，确认替换旧版小小情包，再选择小小情。原有 `default-sunflowers`、`default-sunhat` 预设 ID 保留，分别对应向日葵无星星、太阳帽带星星。新增头饰与星星组合兼容按轴拼接的配置，不需要修改服务端或配对。不要覆盖 `whale/` 或 `coo/`。

运行 `pnpm exec tsx scripts/preview-xiaoxiaoqing.ts` 生成离线动画预览，包含真实绘制器、20 种表情、18 种动作、左右行走、独立配饰选择与拖拽演示，不连接 QQ、AstrBot 或模型。

## English

Independent API 2 figure, version 1.4.0, with one default colour. Headwear (sunflowers, sunhat or none) and fringe stars are separate choices. Every combination shares one slightly turned head, skin, neck, body and facial anchors. The shared body mirrors the figure for leftward facing. Original approved drawings remain unchanged; the hat is clipped from the approved hat drawing.

The shared head has a blank mouth region. Transparent SVG paths render every mouth without raster patch edges. The held squint points inward toward the nose in either direction. Near and far legs share the same toe direction, swing about the hips and counter-rotate boots about the ankles to follow the shared gait. Seated legs extend along the floor. Twenty expressions, eighteen motions and held/airborne/landing transitions use the actual shared body, including touch and motion receipts. Parts retain their source aspect ratios; silhouette bounds track the current pose.

Import the ZIP through Dress up → Import and confirm replacing the older Xiaoxiaoqing pack. Existing figure choices and both original preset IDs remain valid. The offline preview includes independent accessory controls and both walking directions. Asset provenance and checksums are in `assets.json`.
