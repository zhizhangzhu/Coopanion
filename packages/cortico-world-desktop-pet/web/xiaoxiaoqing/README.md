# `figure.js` / `geometry.js` / `model.json` — 小小情母图骨架

独立形象 ID `xiaoxiaoqing`，版本 `1.10.4`，形象包 API 2。默认配色；向日葵 / 太阳帽 / 无头饰和星饰可以独立选择。两套头饰共用同一母图与动作，不修改 Coo、大肥鱼或配对信息。

## 素材与坐标

`master-reference.png` 是全身连续绘制的侧身母图，包含自然衔接的五官、脖子、头发、肩膀与袖子。`master-clean.png` 仅去掉母图的眼睛、眉毛和嘴部标记，用作表情底图。`master-underlay.png` 补绘袖子与手掌原先遮住的裙装及躯干，是抬手后露出的区域。生成提示词、用途与 SHA-256 见 `assets.json`。

身体、近侧袖子、腿脚、眼睛和眉毛注册到母图的同一缩放与原点。远侧手臂使用补齐肩部至手指的完整独立素材，按原有袖口落点与肩根定位。眼睛与眉毛直接取母图像素，嘴形固定在母图嘴部锚点。左右朝向使用与大肥鱼相同的整体镜像，不切换另一套脸坐标。太阳帽、向日葵和星饰作为独立配件叠加。旧版图层素材保留在源码的 `artwork/xiaoxiaoqing/archive/`，不随形象包或 Windows 包发布。当前目录仅保留运行贴图、绘制代码、清单与缩略图。

## 连续形变

绘制器复用大肥鱼使用的 `kit.createRig` 网格渲染器。头、颈、头发和躯干保持在一张连续纹理上，头部动作通过颈部的渐变形变过渡，不在下颌处横向裁切。两条袖子绕肩根整体转动，保持长度、宽度与面积；两只完整手臂均在头发上方，同坐标的衣身遮罩覆盖两侧肩根；袖子不再分割根部与前景。近侧肩关节向衣身内部收拢，避免抬手时露出拼接边。站姿与行走拆为左右小腿、左右靴子四层：小腿随髋部旋转，靴子通过同一脚踝关节刚性转动。两侧共用同一原画腿的裤袜与靴子，以鞋口内的同一坐标对齐，保留 3% 远近差。裤袜遮罩排除原鞋口残边，延伸裤袜藏入靴口。步行时鞋子随小腿适度滚动，不强制固定水平；完整靴子保持刚性。原身体纹理中的腿脚彻底去除，避免残边；坐姿切换至 `stool-seated-lower.png` 专用坐凳下半身：裙摆收拢垂在板凳上，两膝自然弯曲，小腿向下，双靴落地；旧站姿裙摆通过衣物区域遮罩淡出，旧腿同步淡出。头发和上身保留；睡姿沿用专用下半身，起身恢复原站姿。两侧向日葵均靠近头发，右侧进一步向内和下方靠拢。太阳帽改用独立透明素材：蝴蝶结位于正面视图左侧，垂带跨过帽檐、在边缘折下。坐姿下半身固定鞋底基线，按原画比例显示。`green-stool.png` 是参考绿色小生物新绘制的短胖趴卧板凳，头脸占比大、背部收短，保留原生宽高比，无星星或头顶袋子；位于角色后方并固定地面，随坐下/起身渐入渐出，睡姿保留。废弃的地面坐姿下半身移入源码归档，不再发布。

太阳帽的帽檐内侧阴影位于头部后方；帽冠、前帽檐、蝴蝶结与垂带位于前方。前后层使用同一头部与上身变换；垂带单独覆盖，避免裁切阴影时切断缎带。

`kit.createBody` 继续管理 20 个表情（含「可怜」）、18 个动作、戳动、摸头、拖拽、碰撞及动作回执。窗口范围、眼部锚点与点击区域随实际形变更新。画布分辨率跟随显示尺寸与像素密度，使用该客户端原本支持的 WebGL；不新增模型调用。

## 导入与验收

在「装扮 → 导入」选择 ZIP，确认替换旧版小小情。原有 `default-sunflowers`、`default-sunhat` 预设与独立配饰组合保留，无需重新配对。现有客户端已经支持大肥鱼的网格渲染器，不需要更换应用内核。

`tests/xiaoxiaoqing-figure.test.js` 核对母图注册、刚性袖子面积与肩根连续性、五官与身体共用形变、颈部连续性、刚性腿鞋、鞋口连接及坐凳渐变。`tests/xiaoxiaoqing-browser.test.js` 用真实 Chrome / WebGL 比较左右朝向与母图的实际像素，检查完整表情循环后复位，并运行真实身体的点击、拖拽和动作入口。运行浏览器回归前设置 `COOPANION_TEST_CHROME` 为 Chrome 可执行文件路径；未提供浏览器时该测试显式跳过，不能算作已完成图像验收。

`pnpm exec tsx scripts/preview-xiaoxiaoqing.ts` 生成离线动画预览，包含真实绘制器、表情、动作、配饰和拖拽，不连接 QQ、AstrBot 或模型。

## English

Independent API 2 figure, version 1.10.4. Both headwear styles share one registered full-body master. The clean master removes facial marks; the underlay fills costume surfaces hidden by sleeves and hands. Eye and brow pixels come from the reference master at the same scale and origin. The shared body's whole-figure mirror applies equally to artwork and facial features.

The renderer uses the whale figure's existing `kit.createRig`. Head, neck, hair and torso stay in one continuous mesh; head motion blends through the neck. Both sleeves rotate rigidly around their shoulders to preserve area at large angles. The complete far-arm sprite includes shoulder, sleeve, cuff and fingers. Both complete sleeves sit above hair, with the registered bodice pass covering both shoulder roots. Sleeves use one uninterrupted pass, and the near pivot is tucked further into the bodice. Walking uses four rigid pieces: paired shins and boots, each pair sharing an ankle joint. Calves and boots share one native leg and ankle registration, with a 3% depth difference. A clean calf mask and concealed tights extension overlap the boot opening. Rigid boots roll gently with the shin through the gait instead of remaining fixed horizontally. Original leg/shoe pixels are removed from the main texture. Sitting crossfades to a dedicated low-stool costume, with gathered skirt, bent knees, downward shins and grounded boots. A compact prone mint-creature stool, with a large face and short back at its native aspect ratio, fades in behind the character and remains during sleep; standing fades it out. No stars or overhead bag are included. The obsolete floor-sitting sprite lives only in the source archive. A garment-only texture mask fades out the standing skirt without cutting hair; standing legs fade out with it. Sleep reuses the seated layer; returning to standing restores the original textures. Both sunflowers sit closer to the hair. The dedicated seated sprite preserves its native proportions and fixes its boot baseline to the ground. The independent transparent sunhat has a viewer-left bow, with tails crossing the brim and folding down at its edge. Bounds, anchors and hit areas follow the deformed geometry; canvas resolution follows display size and pixel density.

Import the ZIP through Dress up → Import and confirm replacing the older Xiaoxiaoqing pack. Existing preset IDs, other figures and pairing remain valid. A real Chrome/WebGL regression compares rendered pixels with the master in both directions, verifies restoration after expressions, and exercises actual body input and motion. Set `COOPANION_TEST_CHROME` to enable it; a missing browser is an explicit skip, not visual acceptance. The hat underside renders behind the head; crown, front brim, bow and ribbon overlay render in front, sharing the same head transforms. Runtime ZIPs and Windows releases exclude artwork/xiaoxiaoqing/archive/. Asset generation prompts and checksums are in `assets.json`.

当前外观说明随形象清单与所选头饰、星饰传递给 AstrBot；绿色坐凳伙伴名为小垃圾（gomidasu）。它与小小情自己的身体分别描述。

The selected look is reported to AstrBot from this manifest and its headwear/star picks. The green seat companion is named 小垃圾 (gomidasu), distinct from the bot’s own body.

`portraits` 将六种有效头饰/星饰预设映射到真实绘制器渲染的 384×413 PNG。它们只含角色和透明背景，用作当前装扮的静态视觉参考，不包含桌面、聊天、当前动作或表情的实时画面。

`portraits` maps all six headwear/star presets to 384×413 PNGs rendered by the actual figure. Each shows only the body on a transparent background: a static outfit reference, without the desktop, chat, or a claim about the currently executing pose.
