# 合并文明 v10 建筑美术制作规范

本版以住房 Lv1–5 的试作为基准。每个地块独立渲染和精修，地图只负责拼接。这样才能验证合并、移动和旋转后的实际画面。

## 1. 定义升级链

从 [data.ts](../src/v10/data.ts) 读取建筑名、起始等级和 FOOTPRINTS。[旧版美术总表](art-map.png) 用于核对题材与道具。新画风以精修后的 Lv3 住房为准。先明确玩家缩小地图时要认出的主要轮廓，再画细节。

| 等级 | 占地 | 住房 | 田地 |
|---|---|---|---|
| 1 | 1×1 | 绑扎茅草窝棚 | 浆果树丛，红果和采摘篮 |
| 2 | 1×2 | 两座圆屋和火塘 | 小块田地，幼苗和草棚 |
| 3 | 2×2 | 木构瓦房、菜圃和篱笆 | 田地，成排麦穗、蔬菜和农舍 |
| 4 | 2×3 | 土坯平顶、外梯和青色遮阳棚 | 灌溉农田，明渠、成片麦畦和土坯建筑 |
| 5 | 3×3 | 浅石柱廊、蓝顶和喷泉 | 庄园农场，石砌粮仓、水车和分区农田 |

升级靠增加房屋、楼层、耕地和设施。避免把单间房屋拉伸到占满地块。地块间允许不同层级同时存在。住房以屋顶和院落为主，田地优先留出可辨认的作物带。相同等级共享材料、树木、门窗和陶器尺寸。作物可为缩小后的可读性适度夸张。

### 建筑系列用色与合并辨识

玩家先按色块和轮廓找同类，再按占地、结构和标志物确认同级。每条链固定一个主色倾向，跨时代保留在俯视时清楚可见的部位。材质随时代变化，草地、道路、光照保持共用。避免整图染色，保留天然作物、木材和水面的颜色。

| 系列 | 主色倾向 | 连续出现的识别点 |
|---|---|---|
| 住房 | 暖赭、橙红 | 茅草、陶瓦、暖色墙面和生活庭院 |
| 田地 | 叶绿、黄绿 | 浆果叶丛、农舍屋面、棚布和作物行列，麦穗留金色，水渠留蓝色 |
| 伐木场 | 深棕、蜜色 | 深棕木瓦、端面朝外的原木堆、浅色板材和锯架 |
| 采石场 | 蓝灰、石白 | 岩壁、石块、矿车和轨道。Lv3–4 点缀铜色，Lv5 转为银灰铁矿 |

其余系列定稿前补充本表，不要求十几种颜色互不相近。相近系列用明暗、轮廓和标志物区分。保留红黄绿状态灯的独立形状与位置，不让玩家误把建筑底色当作供需状态。

验收时在同一张混排图上切换两版，保持建筑位置和比例不变。按每格 52 px 隐藏等级文字，检查同级跨链是否易混，特别是 Lv4 住房和灌溉农田。另看灰度轮廓。实际合并查找测试应放入至少三座同类同级建筑，记录找到三座的用时和误选次数。

## 2. Blender 制作底图

### 河谷大粮仓试关（Trial/valley）

建筑等级决定规模和生产能力，时代决定材料、工具和建筑形式。试关从早期聚落进入农耕阶段，采用木柱、草顶、夯土、石器和陶器。所有建筑、工程施工阶段、树苗和地表小物共享以下灯光，直接输出透明 WebP。

- 一格边长 8 个 Blender 单位，正交投影 K=0.78。横竖两版在打光前交换几何体的 X、Y 并反转面绕序。相机方向、世界光、太阳和补光灯固定，不翻转成图。
- 太阳光从画面左上照向右下。Blender 射线方向 (−0.16, 0.85, −1.04)，能量 5.85，角直径 0.18 弧度，RGB (1, 0.90, 0.75)。世界光 (0.68, 0.84, 1)，强度 0.62。
- 圆盘补光灯位于 (4, −10, 23)，垂直向下，直径 12，功率 960 W，RGB (1, 0.88, 0.74)。Cycles 20 采样，AgX High Contrast，曝光 −0.22。每张渲染前校验同一组参数。
- 空地小物单独渲染，透明地面只接收阴影。固定在空格边缘，保留格心和点击区域。建筑覆盖整块占地时隐藏，移走后恢复。
- 建筑也使用透明接影面，草地、院落和土路由地图连续绘制。建筑输出画幅宽度为 8 × (占地宽 + 占地高 + 1.4) / √2，地面中心固定在画面底部以上 39%。额外空间留给越过地块边界的阴影。空地小物维持原画幅。

### 早期 v10 精修底图基准

| 项目 | 当前基准 |
|---|---|
| 比例 | 一格边长 6 个 Blender 单位，常规门洞约高 2.06、宽 1.18，木屋每层约 3，围栏约高 1.2 |
| 投影 | 正交相机，方位角 45°，俯角 asin(0.78) 约 51.26°。相机从目标点沿 (√((1−K²)/2), √((1−K²)/2), K) 后退 66，K=0.78 |
| 坐标 | 建模脚本把游戏 (x,y,z) 映射为 Blender (y,x,z)。游戏 x 朝屏幕右下，y 朝左下 |
| 单图 | 取地块中心 z=0，正交宽度 6√2 × 5，1920×1920，半格宽 192 px。此取景适用前五级，后续先检查是否裁切 |
| 光照 | Sun 能量 4，角直径 0.29 弧度，RGB (1,0.88,0.7)，射线方向 (−0.52,0.36,−1)。世界光 (0.81,0.89,1)，强度 1.02 |
| 渲染 | Blender 5.2，Cycles，28 采样，最多 3 次反弹，降噪，AgX / Medium High Contrast，透明 RGBA PNG |

地面按数学尺寸建模，外沿保持直线。主体分组件建模，墙、木梁和瓦片倒角，使用适度材质噪声和接触阴影。避免树冠、道具和阴影伸进相邻地块。逐块隐藏其他集合并渲染，检查透明留白后裁边。保存裁剪偏移。保留可编辑场景、生成脚本和原始 PNG。

## 3. AI 表面精修

每次只处理一张。图一使用当前 Blender 透明底图，图二固定使用精修版 Lv3 住房。避免把前一张生成结果当成下一张的唯一参考。下面的方括号替换为当前资产信息。

~~~text
Precisely repaint image 1 only. Image 2 is a style sample only.
Preserve image 1 framing, alpha silhouette, orthographic camera, rooflines,
relative scale, straight grass edges, object count and positions.
[Pixel dimensions, tile orientation, corner positions, key objects and materials.]
Match the reference's warm sunlight from upper left, soft ambient occlusion,
hand-painted miniature game finish, wood grain, terracotta, fresh foliage
and softly highlighted edges. Keep forms readable at small sizes.
Transparent PNG. No padding, crop, pedestal, extra buildings, text or outer shadows.
~~~

生成后比较屋脊、门高、树冠、地块角点、路径和建筑数量。若主要物件移位或投影改变，回到底图重新精修。透明轮廓校正不能解决内部几何变化。

## 4. 校正与导出

1. 分开保存 AI 原始输出和校正版。将精修图对齐到底图画布，按底图宽高重采样。仅在构图已经匹配时使用整图缩放。
2. 用 AI 的透明度 t（0–1）混合颜色，RGB = t × 精修色 + (1−t) × 底图色。最终 alpha 直接取底图。重新打开成品，逐像素对比 alpha，差异数应为 0，同时检查补色边沿是否露白、重影。
3. 长方形补齐反方向。试作允许水平镜像再套对应方向的底图轮廓。镜像也会反转光照和非对称道具，正式版若出现问题，独立渲染另一方向并精修。
4. 命名采用 family_level_WxH，如 field_4_2x3.png。高清 PNG 留档。游戏使用 WebP 与独立 meta.json，u=64。由未裁切的投影画布等比缩至 640×640 后记录裁切左上 (L,T)。此时 l=320−32(w+h)−L，r=320+32(w+h)−L，b=320+32K(w+h)−T，iw、ih 为裁后像素宽高。坐标依据地面投影，不能把屋檐当成地块角。
5. 接入时合并索引中对应条目，保留其他建筑。旧 scripts/build-art.py 会重建资源目录，试作期间不要直接对正式目录执行。先在副本验证 [map.ts](../src/v10/map.ts) 的显示、旋转与点选。

## 5. 验收

- 同一比例输出升级图。用独立素材混排，检查格子无重叠、无空洞，测试同级相邻、跨级混排、长方形双方向。
- 按 x 屏幕坐标 (gx−gy)u、y 屏幕坐标 (gx+gy)Ku 摆放，再加地图原点偏移。默认 u=26，每格宽 52 px。分别检查默认尺寸和放大画面。
- 缩小后遮住文字，检查能否分辨建筑用途和等级。放大检查草地接缝、镜像光源、相邻物体比例、建筑倾斜与轮廓。地图拼完不再整图重绘。
- 单独记录游戏内验证。离线拼图不能验证点选、拖动和遮挡。

## 本机试作文件

ArtLab 与仓库目录并列，以下路径从两者共同的父目录算起。仅克隆仓库不会自动得到实验素材。

- ArtLab/Housing/homes.py 与 render.py 保存住房模型和渲染参数。Housing.blend 可直接打开。
- ArtLab/Housing/Phase1/sprites/house_3_2x2.png 为风格样本。Phase1/Preview.cs 负责住房校正与预览。
- ArtLab/Fields 放田地模型、底图、AI 原图、校正图及混排验证。生成前另存手工修改的文件。

### 田地试作复现

在 Windows PowerShell 中进入 ArtLab/Fields。先用 Blender 运行 fields.py，再编译 Crop.cs 裁出透明底图。脚本读取相邻 Housing/homes.py。AI 精修输出以 1.png 至 5.png 放入 raw，已有文件时可跳过生成直接复用。以下命令会重建同名输出，请先备份手改文件。

~~~powershell
& 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 -P fields.py
Add-Type -ReferencedAssemblies System.Drawing -Path Crop.cs
[BoundsPNG]::Run((Get-Location).Path)
# 确认 raw 里已有五级精修图后继续
Add-Type -ReferencedAssemblies System.Drawing -Path Preview.cs
[Farms]::Run((Get-Location).Path)
$env:Path="D:\anaconda3\Library\bin;"+$env:Path
Add-Type -ReferencedAssemblies System.Drawing -Path Export.cs
[GameTiles]::Run((Get-Location).Path)
~~~

Preview.cs 读取 Housing/Phase1/sprites，生成 8×8 混排图和五级对照图。map-52、map-192、map-384 的数字表示每格像素宽度。Export.cs 依赖本机 libwebp.dll，换环境时同步调整库路径。webp 目录为独立试作包，编码质量 96。校正时的 alpha 对比使用高清 PNG，WebP 在降采样后另验尺寸、解码和锚点。



### 伐木场与采石场复现

在 ArtLab/Resources 下沿用上方的裁边、校正和导出顺序。Blender 入口替换为以下两条命令，分别生成两个场景与 14 张底图。

~~~powershell
& 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 -P render.py -- lumber
& 'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 -P render.py -- quarry
~~~

裁边后，主方向的精修结果放入 raw/lumber1.png 至 lumber5.png 和 raw/quarry1.png 至 quarry5.png。本目录 Preview.cs 的入口改为 [ResourcesMap]::Run((Get-Location).Path)，引用住房 Phase1 和田地 Green 两套素材。map-52 为四条链全等级总览。search-52 另排了三座木材工坊和三座青铜矿场，供不显示数字时查找。两图均为独立素材的静态预览。
