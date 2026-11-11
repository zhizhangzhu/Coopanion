# `figure.js` / `portrait.js` / `model.json` — 小小情分层形象

独立形象 ID：`xiaoxiaoqing`，版本 `1.5.0`，形象包 API 2。只有默认配色。头饰可选向日葵、太阳帽或无头饰，刘海星星可独立开关；所有组合共用同一套身体和两张方向脸底。原有 Coo、大肥鱼及已保存选择保留。

`directional-heads.png` 是根据现有小小情外观制作的左右方向头部图集，头脸按约 30° 侧身绘制，脸底不包含眼睛、眉毛或嘴巴。`portrait.js` 根据朝向切换独立脸底、五官锚点及远侧眼睛大小；左脸预反射以抵消共享身体的水平镜像。眼睛使用独立透明贴图，眉毛和嘴部使用矢量图形。表情变化不擦除或涂盖原眼，眼部裁切留在未做五官定位变换的父节点，避免重复偏移。前脸、后发、颈部按互补区域绘制；颈部放在领口下，领口内部补绘同色皮肤。

`side-body.png` 提供同一透视下的裙装、近远侧袖子与手掌，以及双腿沿地面前伸的坐姿身体。近侧袖子较宽，远侧袖子较窄；掌心和手指随侧身转向。近侧肩关节在衣身下面，袖子在衣身上面，两段绕同一关节转动；圆肩盖住转轴处，避免动作时与躯干脱开。`walking-legs.png` 继续提供脚尖同向的近远腿，髋部摆腿并在脚踝补偿落地角度。

`model.json` 记录图集裁切、绘制区域、关节、遮挡与两种朝向的五官锚点。太阳帽从此前确认的原图单独裁切；向日葵、星饰和眼部贴图共用 `head-atlas.png`。旧版生成的外观原图和图层素材保留作为参考；运行时只加载当前模型列出的图集。生成来源、提示词与 SHA-256 见 `assets.json`。

运行时复用 `kit.createBody` 的输入、步态、动作阶段、触摸、碰撞与完成回执。20 个表情（含「可怜」）及 18 个动作共用同一绘制器。拎起时可见眼睛朝鼻子内侧挤闭，手脚随拖拽摆动；坐下与睡眠使用贴地坐姿。所有部件保留原始宽高比，绘制器抵消身体的非等比挤压，并按当前部件姿势更新原生窗口裁切范围。

## 导入与兼容

在「装扮 → 导入」选择形象包 ZIP，确认替换旧版小小情，再选择小小情。两个原预设 `default-sunflowers`、`default-sunhat` 保留，分别对应向日葵无星星、太阳帽带星星；兼容独立头饰与星饰配置。无需修改服务端或配对，不覆盖 `whale/`、`coo/`。

运行 `pnpm exec tsx scripts/preview-xiaoxiaoqing.ts` 生成离线动画预览，包含真实绘制器、20 种表情、18 种动作、左右行走、独立配饰选择与拖拽演示，不连接 QQ、AstrBot 或模型。

## English

Independent API 2 figure, version 1.5.0, with one default colour and separate headwear/star choices. Both accessory styles share the same body and independently drawn left/right clean face plates at roughly thirty-degree yaw. Direction-specific anchors and a narrower far eye place the features in perspective; the left plate compensates for the shared body's mirror. Transparent eye sprites and vector brows/mouths animate without erasing a baked eye. The eye clipping window stays outside the feature positioning transform.

Front head, back hair and neck occupy complementary regions. The neck sits behind the collar, whose interior is filled with matching skin. The three-quarter costume atlas includes a larger near sleeve, smaller far sleeve, side-on hands and a floor-seated body. The near shoulder hinge sits beneath the torso while the sleeve sits above it; both share a pivot and rotation. Hip-driven legs and ankle compensation retain parallel toe direction.

Twenty expressions, eighteen motions and held/airborne/landing transitions use the actual shared body, including touch and motion receipts. Parts retain their source aspect ratios and dynamic silhouette bounds. Existing figure choices, both original preset IDs, pairing and server configuration remain valid. Import the ZIP through Dress up → Import and confirm replacing the older Xiaoxiaoqing pack. Asset provenance, generation prompts and checksums are in `assets.json`.
