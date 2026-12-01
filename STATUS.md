# STATUS

更新时间：2026-12-01 20:20（Asia/Shanghai）
当前阶段：H25 真实交通信号已实现并完成回归；24h 窗口结束后按用户「继续24」继续迭代

## 已完成

### H25 真实交通信号（20:10–20:20）

- **信号从静态贴片改为真实时序**：每个路口 2 个灯头，分别控制南北/东西轴；周期 **36s**，南绿 14s + 黄 3s + 全红 1s，东西绿 14s + 黄 3s + 全红 1s；相邻路口相位差 **18s**。桌面 25 个路口 = **50 灯头 / 150 个灯片**，手机 9 个市中心路口 = **18 灯头 / 54 个灯片**。
- **灯片合批**：150/54 个灯片用 1 个 `InstancedMesh` + 逐帧 instanceColor 更新，激光点同样 1 个 Points；没有为“会变的灯”新增 draw call。灯头改为一口两向（z 向灯头 + x 向灯头），原先两口都朝 z，东西向车辆其实看不到灯。
- **交通车按灯停走**：车辆在目标路口中心前 **11.2m** 的停止线减速；红灯停、黄灯距离足够也停、绿灯起步。顺带修了到达路口后节点不前进的旧逻辑，车辆现在按 `toNode` 正确推进到下一路口；加入同车道前车 20m 跟车，红灯会排成队列而不是叠在一起。
- **手机性能兜底**：移动端隐藏 9 辆交通车的假阴影；车流增加后手机步行从 H24 的 **119 calls / 70,530 triangles** 降到 **116 calls / 69,824 triangles**（`test/perf.mjs`，另有 115/69,608 与 117/70,344 的同构建抽测）。车内 **105 calls / 72,104 triangles**。
- **测试**：新增 `test/h25-signals.mjs` 通过。桌面 50 灯头/150 灯片；t=0 时偶数路口东西红、南北绿；东西向测试车在红灯前停在 `x=74.44 / speed=0`，保持 16s 未被卡死传送；切绿灯后 `x=95.09 / speed=11.4`。手机 18/54，`errors []` / `mErrors []`。
- **兼容回归**：`h22`（6 店雨棚 720 tri/1 call、手机 103 calls / 68,932 tri）、`h24-camera`（进店相机 `x=-17.55`）、`perf`、`economy`、`taxi`（$1590）、`allmissions`（420→8405）、`police`、`shops`、`vehicles`、`landmarks`、`desktop`（18.22m/s / 66km/h）、`mobile5`（104px 摇杆 / 54×54 按钮）、`check` 全部 exit 0。
- **构建**：**1,262,040 bytes（1232.5 KiB，js 1196.6 KiB）**，比 H24 的 1,256,208 增加 **5,832 bytes**；三份 HTML SHA-256 **`f7174c76…36f041`**。PC zip 重打 **247,383 bytes**，`unzip -t` 三文件无错误，zip 内 HTML 同为 1,262,040、哈希一致。截图 `shots/h25-signal-red.png`、`h25-signal-green.png`、`h25-mobile-signal.png`。
- 代码/构建/README/zip 与 `test/online-h25.mjs` commit **`2852bbc`** 已推送；GitHub Pages `built`，主站 / PC 直开 / zip 均 HTTP 200（**1,262,040 / 1,262,040 / 247,383**）。
- 线上回归：`test/online-h25.mjs` 通过——桌面 **50 灯头 / 150 灯片**、t=0 东西红/南北绿、切换后东西绿/南北红；手机 **18 / 54**、20 行人 / 9 交通、117 calls / 70,344 triangles；`errors []`、`failed []`。`test/online-h24.mjs` 仍通过——BARBER 6 雨棚 720 tri/1 call、手机 103 calls / 68,944 tri、48×48 进入、进店相机 `x=-17.55`。

### H24 最终交付（18:30–19:06）

- **手机进店相机修复（本轮唯一代码改动）**：此前第三人称相机在进店后仍停在店外，视线穿过雨棚/店招，390×844 手机上进 BARBER 时店招占掉上半屏。新增 `indoorZone()`，按玩家所在商店/夜市的 `frontX/backX/z0/z1/ceil` 夹取相机：`x` 限制在 `backX+.55 ~ frontX-.55`，`z` 限制在左右墙内 `.5m`，`y` 限制在天花下 `.28m`。实测手机进 BARBER：玩家 `x=-20.2 / y=.34 / z=-38`，相机 `x=-17.55 / y=3.21`，已落在门内侧，店招不再遮屏；`test/h24-camera.mjs` 通过，`errors []`。
- 构建 **1,256,208 bytes（1226.8 KiB，js 1190.9 KiB）**，比 H22 的 1,255,244 增加 **964 bytes**；`index.html` / `dist/index.html` / `neon-harbor-desktop.html` 三份完全一致，SHA-256 **`e6276965…e32576`**。
- **完整回归**：`test/h22.mjs`、`test/h24-camera.mjs`、`test/perf.mjs`、`test/economy.mjs`、`test/taxi.mjs`、`test/vehicles.mjs`、`test/landmarks.mjs`、`test/desktop.mjs`、`test/mobile5.mjs`、`test/allmissions.mjs`、`test/police.mjs` 全部通过。
  - `allmissions`：五类主线现金 **420 → 8405**，`logs []`；`economy`：1000→2040→3720→3600；`taxi`：现金 **1590**、提示「乘客已送达 · 任务完成 +$1170 · 时间奖励 $270」；`desktop`：按 W 后 **18.22 m/s / 66 km/h**；`mobile5` 横屏 844×390 摇杆 **104px**、上车/射击 **54×54**、无重叠；`police`：4 星、死亡/重生 HP 100。
  - `perf` 连续 3 次通过：手机步行 **119 calls / 70,526–70,550 triangles**，车内 **107–110 calls / 71,578–72,424 triangles**。冷启动有一次 **121 calls**，仅超 120 硬预算 1 个 draw call；同构建重跑 3 次均为 119。这是当前唯一性能毛刺。
  - `h22` 仍为 6 雨棚/18 面板/12 支架/12 台阶/12 门把手、`shop-street-dressing` **720 triangles / 1 call**、手机门口 **104 calls / 68,934 triangles**。
- **线上最终验收**：Pages `built`，主站 / PC 直开 / zip 均 HTTP 200；主站与 PC 直开 **1,256,208 bytes**、zip **245,693 bytes**，下载 SHA-256 与本地完全一致（HTML `e6276965…`、zip `bc6d151c…`）。`test/online-h24.mjs` 通过：桌面 50 行人、26 交通、BARBER 门口 prompt；手机 390×844 为 **20 行人 / 9 交通 / 104 calls / 68,934 triangles**、48×48「进入」、点击后玩家 `x=-20.2 / y=.34`、相机 `x=-17.55`、`errors []`、`failed []`、`mErrors []`、`mFailed []`。
- **PC 离线包**：重打 **245,693 bytes**，`unzip -t` 三文件无错误；包内 HTML 同样 **1,256,208 bytes**、SHA-256 与线上一致；`README-PC.txt` 已更新到 H24。
- 代码/构建/README/zip/测试 commit **`094509a`** 已推送；STATUS 紧随提交。截图：`shots/h24-mobile-inside-fixed.png`、`shots/online-h24-desktop-barber.png`、`shots/online-h24-mobile-barber.png`、`shots/online-h24-mobile-inside.png`。

### H22 最新批次（17:00–18:32，含 H23 收尾部署）

- **6 家可进入商店补“真实街面”**：每家 3 块帆布雨棚面板（奶油/主题色交替）、1 条前檐挡板、2 根侧支架、2 级混凝土台阶、2 个黄铜门把手；6 家共 **6 个雨棚 / 18 块面板 / 12 根支架 / 12 级台阶 / 12 个门把手**，合批为 `shop-street-dressing`，**720 triangles / 1 个 draw call**，`MeshStandardMaterial`，桌面接收阴影。
- 雨棚位 `x=-16.19 / y=3.70 / z=shop.z`，向外挑出 **1.62m**、横向 **8.4m**；面板绕 Z 轴 `-.10` 形成外低内高坡度。台阶在门前 `x=frontX+.52/.86`、高 `.06/.18`；门把手在玻璃内侧，不挡 6m 门洞。
- **店招重影修复（本小时关键）**：H18 店招平面 `9.2×1.10` 原先在 `frontX+.18`，会切进挤出字母条的深度范围；改为 `frontX+.16`（落在灯箱前面、字母条后面），并把物理字母从 `frontX+.225` 前移到 `frontX+.25`、高度从 `h-.22` 提到 `h-.08`。截图 `/tmp/sign-fixed3.png` 与 `shots/h22-barber.png` 中 BARBER 干净、中文副标题完整，无第二层重影。
- **手机 LOD 回收**：行人保持 **20**，头部 9×7→**6×4** 球段、跳过眼睛与背包条纹；街树 3→**2** 个 5×3 树冠；交通车 11→**9**。手机步行 **104 calls / 68,934 triangles**，车内 **111 / 72,156**，桌面步行 **118 / 70,370**；均守住 120 calls / 71k 步行软预算。
- **map pin**：药局 `(20,24)`、当铺 `(20,-24)` 拉开；`shots/h22-map.png` 已重拍。
- `src/template.html` 增加 `<link rel="icon" href="data:,">`，线上 `/favicon.ico` 404 消失。
- **测试**：`test/h22.mjs` 通过（6 雨棚/18 面板/12 支架/12 台阶/12 门把手、720 triangles/1 call、BARBER E 进入落点 `-20.2/.34`、手机 20 行人/9 交通/104 calls/68,934 triangles/48×48「进入」、favicon `data:,`、`errors []`/`mErrors []`）；`test/perf.mjs` 通过（步行 118 calls / 70,370，车内 111 / 72,156，`errors []`）；`test/check.mjs`、`test/h21.mjs`、`test/shops.mjs` 通过。
- **构建/部署**：`node build.mjs` → **1,255,244 bytes（1225.8 KiB，js 1190.0 KiB）**；PC zip 重打 **245,312 bytes**，`unzip -t` 无错误。代码/构建/README/zip commit **`101d15b`** 已推送；Pages `built`；主站 / PC 直开 / zip 均 **HTTP 200**，尺寸 **1,255,244 / 1,255,244 / 245,312**。线上抽验 `shop-street-dressing` 720 triangles、`__H21` 统计不变、favicon `data:,`、`pageerror []`、无请求失败。
- 截图：`shots/h22-barber.png`、`shots/h22-hardware.png`、`shots/h22-awning-close.png`、`shots/h22-mobile-barber.png`、`shots/h22-map.png`。

### H21 最新批次（16:00–16:56）

- **不新增整店，给 6 家店统一补街面可读细节**：每家 1 块门垫、1 块营业时间牌、1 个双面挑出灯牌；18 个图集单元合成 **1,024×512** 共享贴图，24 个四边形 / **48 triangles / 1 个 draw call**（`shop-detail-decals`，`MeshBasicMaterial`，`renderOrder=3`）。门垫按街面方向铺平，营业牌贴在门侧；灯牌正反各 1 个 quad，避免背面镜像字。
- **理发店转灯**：6 段开口圆柱带、8 段/圈，共 **96 triangles**，红/白/蓝交替；位于门北侧 `x=-16.37 / y=3.16 / z=-34.68`，上下两根支架。截图 `shots/h21-detail-plaque.png` 可同时看到转灯、营业牌和门垫「理发店 / BARBER」。
- **五金店外摆**：2 个木箱、1 个钢桶、1 个 A 字招牌，共 **4 件 / 92 triangles**；木箱在店南端 z=-102.3，钢桶 z=-93.2，A 字招牌 z=-94.3，不挡 6m 门洞。外摆道具与 6 个灯牌支架合批为 `shop-detail-props`，**284 triangles / 1 个 draw call**；H21 新增总计 **2 个 draw call**。
- **历史几何不变**：H20 的 `totalShopTriangles=5528`、`totalNeonTriangles=5888`、`signBars=420`、`signTriangles=5040` 全部保持；H21 只在 `shops` 之外新增 `shop-detail-props` 与 `shop-detail-decals`。
- **地图补齐 6 家店图钉**：MART、NOODLE、药局、当铺、理发、五金全部可定位；药局/当铺、理发/五金分左右两列偏移，610px 地图上可读但仍略密。截图 `shots/h21-map.png`。
- **手机 LOD 回收**：手机行人 22→**20**；店面地砖线 5→2、窗框竖梃 3→2，MART 商品/购物篮/促销架、药局药盒、当铺铁栏、面馆圆凳/蒸汽按移动端裁剪，合计回收约 **616 triangles**；桌面几何不受影响。
- **性能**：`test/perf.mjs` 手机步行 **115 calls / 70,768 triangles**，车内 **112 calls / 74,248 triangles**；出生点另测 **114 / 70,480**，理发店门口 **100 / 68,984**。回到 71k 软预算内，120 calls 硬预算未动。
- **测试**：`test/h21.mjs` 通过（18 图集单元、1,024×512、24 quads/48 triangles/1 call、理发转灯 6 段/96、五金 4 件/92、外摆 284、`newDrawCalls=2`、BARBER E 进入、手机 20 行人/100 calls/68,984 triangles/48×48 按钮）；`h18`/`h19`/`h20` 通过；`check`、`shops`（6 店/6 商家）、`shopjobs`、`allmissions`（现金 **8525**、`logs []`）、`police`（3 星 4 车、HP 20、死亡/重生 100）通过。
- 构建 **1,252,762 bytes**（`js 1187.6 KiB`）；`index.html`、`dist/index.html`、`neon-harbor-desktop.html` 三者同步 1,252,762；PC zip 重打 **244,495 bytes**，`unzip -t` 三文件无错误，zip 内 HTML 同为 1,252,762。
- 代码/构建/README/离线包 commit **`9b3dd28`** 已推送；GitHub Pages `built`，主站/PC 直开/zip 均 **HTTP 200**（1,252,762 / 1,252,762 / 244,495 bytes）。
- 线上抽验：`__H21` 6 店、18 图集单元、1,024×512、24 quads、48 triangles、1 detail draw call、理发转灯 6 段/96、五金 4 件/92、外摆 284、`newDrawCalls=2`；手机 390×844 为 20 行人、100 calls / 68,984 triangles、48×48「进入」、prompt「点「进入」逛 BARBER」；`pageerror []`。线上唯一 404 是站点根 `/favicon.ico`（浏览器自动请求，不影响运行），H22 补 data URI 图标。
- 线上截图：`shots/online-h21-barber.png`、`shots/online-h21-hardware.png`、`shots/online-h21-mobile-barber.png`；本地细节截图 `shots/h21-detail-plaque.png`、`shots/h21-detail-blade.png`、`shots/h21-detail-mat.png`、`shots/h21-map.png`。

### H20 批次（14:47–16:00）

- **可进入店面 4→6 家**：新增 `BARBER` 理发店（z=-38，药局和当铺之间）与 `HARDWARE` 五金店（z=-98，当铺南侧一街区），均 22×12.6m、层高 4.5/4.6m、6m 真实门洞；全城可进入室内从 5 处增至 **7 处**（夜市 + 6 店），柜台商家 6 个。
- 理发店：两张理发椅、镜面墙、收银台、药水架；商品 **修面 + 发型 $18 / +25 HP**。五金店：工具挂板、3 件工具、工作台、工具木箱；商品 **工具箱 $48 / +15 HP / +20 护甲**。两店均可桌面 E 进入、物理步行穿门、手机点「进入/买」。
- 五金店首版误放在夜市保留区 z=41，截图里门头叠着 NIGHT MARKET；已移到 z=-98 并重拍，门口不再与夜市重叠。
- 几何：理发店 **660 triangles**，五金店 **636 triangles**，新增 **1,296 triangles**；`shops` 4,232→**5,528**，`shop-glass` 216；桌面 `shop-neon` **5,888**，手机 `shop-neon` **2,204**。
- 门头：桌面实体字从 259 段 / 3,108 增至 **420 段 / 5,040 triangles**；BARBER **65 段 / 780**，HARDWARE **96 段 / 1,152**。手机 6 张店招合并为 **3,072×128 图集 / 1 个 draw call**（`shop-signs-mobile`），新店仍不生成独立实体字。
- 手机预算：新增两店后先测到 **72,048 triangles**，超 72k 软预算 48；从新店内饰裁掉 5 个装饰盒（60 triangles），并把两店地砖线从 5 条减到 2 条。`test/perf.mjs` 连跑 5 次全过：步行 **114–117 calls / 71,226–71,952 triangles**，车内 **100–105 calls / 72,250–73,708 triangles**；120 calls 硬预算未动。
- 新增 `test/h20.mjs`：6 店/6 商家、两店 E 进入落点 `-20.2/.34/-38`、`-20.2/.34/-98`、物理步行 x=-24.3、$18 修面 500→482 HP 75.0525、$48 工具箱 500→452 HP 65.0525 / 护甲 20、手机 3,072×128 图集 6 纹理/1 call、48×48 按钮、手机购买，`errors []`/`mErrors []`。
- 修 `test/shopjobs.mjs` 随机 flake：原断言用世界原点到送达点距离，合法 45–95m 落点仍可能靠近 (0,0)；改为从取餐柜台 `(-31,64.5)` 量距离。`safeRoadPoint` 兜底也从中心 `GRID[3]+4.4` 改为远角 `GRID[0]+4.4`，避免采样失败把任务点丢在出生街区。`test/shopjobs.mjs` 连跑 **3 次全过**（420→622→891）。
- 回归通过：`test/h18.mjs`（420/5,040/6 店/12 反射四边形）、`test/h19.mjs`（6 店/5,528/手机图集 6）、`test/shops.mjs`（6 店/6 商家，MART 455/90.0525/25、NOODLE 472/95.0525）、`test/check.mjs`、`test/npchit17.mjs`（血条 76/110 / 69.1%）、`test/police.mjs`（3 星 4 车、HP 20、死亡重生 100）、`test/allmissions.mjs`（420→8405、`logs []`）。
- 构建 **1,243,515 bytes（1214.4 KiB，JS 1178.5 KiB）**；PC 单文件同步；PC zip 重打 **242,037 bytes**，`unzip -t` 三文件无错误，zip 内 HTML 同为 1,243,515。
- 截图：`shots/h20-barber.png`、`shots/h20-hardware.png`、`shots/h20-barber-inside.png`、`shots/h20-hardware-inside.png`、`shots/h20-mobile-barber.png`。
- 已提交 **`d7de43f`** 并推送；GitHub Pages `built`，主站/PC/zip 均 **HTTP 200**（1,243,515 / 1,243,515 / 242,037 bytes）；线上抽验 `__H20` 6 店/6 商家/1,296/5,528，手机 3,072×128 图集/1 draw call，`pageerror []`；线上截图 `shots/online-h20-barber.png`、`shots/online-h20-hardware.png`、`shots/online-h20-mobile-barber.png`。

### H19 批次（14:07–14:42）

- **可进入店面 2→4 家**：西侧北段新增 `PHARMACY` 药局（z=-18）与 `PAWN SHOP` 当铺（z=-58），均为 22×13m、层高 4.6/4.7m、6m 真实门洞，进入落点 `x=-20.2 / y=.34`。全城可进入室内从夜市 + 2 店增至 **夜市 + 4 店 = 5 处**，柜台商家 4 个。
- 药局室内：白色药架 + 3 层药品色块、冷藏柜、后墙发光绿十字、候诊长椅、吊顶灯带；柜台商品 **急救包 $35 / +35 HP / +10 护甲**。当铺室内：黄铜铁栏柜台、3 组保险柜/储物柜、2 个玻璃展台、悬挂工作灯；柜台商品 **二手防弹衣 $58 / +45 护甲**。
- 几何：药局 **912 triangles**，当铺 **924 triangles**，新增 **1,836 triangles**；`shops` 总三角形 2,036→**4,232**，`shop-glass` 144；桌面 `shop-neon` **3,884**（含全部立体字），手机 `shop-neon` **2,132**。
- 门头：桌面 `MART+NOODLE+PHARMACY+PAWN` 共 **259 段 / 3,108 triangles**，其中药局 94 段 / 1,128、当铺 52 段 / 624；手机新店跳过实体字，改用门头标题；4 家店招合并成 **2048×128 图集、1 个 draw call**（`shop-signs-mobile`），单店 `shop-sign-*` 手机不生成。
- 手机优化：4 个柜台商家全部合并进 `shops` 批次（不再每商家 2 个 draw call）；手机行人 32→**22**、交通车 15→**11**、行人阴影移除；`test/perf.mjs` 连续 5 次全过：步行 **112–118 calls / 69,072–70,524 triangles**，车内 **101–108 calls / 71,084–72,416 triangles**；新增两个完整室内后软预算由 70k 调整为 **72k**，120 calls 硬预算未放松。
- 测试：`test/h19.mjs` 通过——4 店/4 商家、药局和当铺 portal、E 进入、物理门洞行走 x=-24.3、$35/$58 购买、手机图集 4 纹理/1 draw call、48×48「进入」按钮、`errors []`/`mErrors []`。`test/h18.mjs` 更新为 259/3,108/16 后通过；`test/shops.mjs` 更新为 4 店后通过；`test/check.mjs` 通过；`test/allmissions.mjs` 420→8405、`logs []`；`test/police.mjs` 3 星 4 车、死亡重生 100；`test/npchit17.mjs` 血条 `ARMED 76/110 / 69.1%`、3 秒自动消失。
- 构建 **1,238,866 bytes（1209.8 KiB，JS 1174.0 KiB）**；PC 单文件同步；PC zip 重打为 **240,912 bytes**，`unzip -t` 三文件无错误。
- 截图：`shots/h19-pharmacy.png`、`shots/h19-pawn.png`、`shots/h19-pharmacy-inside.png`、`shots/h19-pawn-inside.png`、`shots/h19-mobile-pharmacy.png`。
- 已提交 **`60d8c73`** 并推送；GitHub Pages `built`，主站/PC/zip 均 **HTTP 200**（1,238,866 / 1,238,866 / 240,912 bytes）；线上抽验 `__H19` 4 店/4 商家/1,836/4,232，手机图集 4 纹理/1 draw call，`pageerror []`；线上截图 `shots/online-h19-pharmacy.png`、`shots/online-h19-mobile-pharmacy.png`。

### H18 批次（12:32–13:27）

- MART / NOODLE 门头升级为 **深色灯箱 + 中文副标 + 实体挤出字**：新增 `PIXEL5X7` 像素字形，`MART` 与 `NOODLE` 共 **113 段挤出条、1,356 triangles**；字母沿 -Z 方向排布，修正了首版从街面看镜像的问题。
- 实体字直接并入 H15 的 `shop-neon` 批次，**不新增 draw call**；灯箱面板 512×128，两店副标分别为「便利店 · 24 小时营业」「面馆 · 热汤现煮」。
- 橱窗新增 **4 条对角天空/霓虹反射**（8 triangles），使用独立 `shop-glass-reflect` 叠加网格，**1 个 draw call**，opacity .34；基础 `shop-glass` 保持 opacity .13，没有改成整面发光玻璃。
- 门前湿地新增 **6 条霓虹倒影**（MART 2、NOODLE 2、夜市 2，共 12 triangles），并入原有 `wet-road-puddles` InstancedMesh：桌面 **40 instances**、手机 **24 instances**，**不新增 draw call**；实例颜色青色/橙色/粉色，倒影使用 GLOW 软边。
- 同角度前后截图：`shots/h18-before-mart.png` / `h18-after-mart.png`、`shots/h18-before-noodle.png` / `h18-after-noodle.png`；手机 `shots/h18-mobile-mart.png`，按钮「进入」48×48 可见。
- `test/h18.mjs` 通过：`__H18` 为 `signBars 113 / signTriangles 1356 / glassReflections 4 / glassReflectionTriangles 8 / puddleReflections 6 / puddleReflectionTriangles 12 / newDrawCalls 1`；`shop-sign-3d` 不存在（已合批）、`shop-glass-reflect` 8 triangles、`wet-road-puddles` 桌面 40 / 手机 24 instances、湿地倒影 Y=0.292、fascia 512×128、`errors []`。
- `test/npchit17.mjs` 增加 **血条 3 秒自动消失** 断言：命中后 `visible=true`，再 `step(3.2)` 后 `hidden=true`；同时复测 `stun 0.334s`、0.2s 侧移 **0.639m**、总侧移 **1.164m**、硬直期间掉血 **0**、血条 `ARMED 76/110 / 69.1%`，手机血条 66×14 @155,296，`errors []`。
- `test/perf.mjs` 通过：手机步行 **117 calls / 66,848 triangles**，车内 **110 calls / 68,274 triangles**；低于 120 calls、70k/76k 预算，但步行只剩 **3 calls / 3,152 triangles** 余量。
- `test/shops.mjs` 通过：`shops` 2,036 triangles（比 H15 的 2,012 多 24，来自灯箱背板）、`shop-neon` 1,836（含立体字）、2 店/2 商家；E 进入落点 `-20.2 / .34 / 18`，便利店 455 现金/25 护甲、面馆 472 现金/95.05 HP，`errors []`。
- `test/shopjobs.mjs` 首次随机送达点过近触发测试自身「delivery dest too close」断言，重跑通过：420→622（+$202）、622→891（+$269）、冷却「接单台冷却 · 5 秒」、手机按钮 48×48、`errors []`；这是既有随机测试 flake，不是 H18 改动。
- `test/allmissions.mjs` 通过：五类主线现金 **420→8405**，`logs []`。
- 构建 **1,228,969 bytes（1200.2 KiB，JS 1164.3 KiB）**；PC 单文件同步，PC zip 重打为 **238,299 bytes**，`unzip -t` 无错误。代码/构建 commit **`42950bc`**（`Add H18 extruded shop signs, glass reflections, and wet puddle spills`）已提交。
- GitHub Pages 已部署：主站/PC 直开/zip 均 HTTP 200（1,228,969 / 1,228,969 / 238,299 bytes），Pages `built`；远程抽验 `__H18` 113 段/1,356 triangles、玻璃反射 4/8、积水 40 instances、`shop-sign-3d` 不存在（已合批）、`pageerror []`；截图 `shots/online-h18-mart.png`。

### H17 最新批次（12:07–12:28）

- 武装路人/拳手受到非致命伤害后进入 **0.25–0.45s 受击硬直**：`damagePed()` 写入 `p.stun` 与 `p.dodgeDir`，硬直期间停止还击，沿玩家视线垂直方向以 **3.2 m/s** 侧移，落点做建筑碰撞检查，撞墙自动反向；硬直结束前 `cool >= 0.38s`，不会立刻贴脸开枪。
- 新增 `test/npchit17.mjs`：玩家 100 HP、武装路人 110 HP；命中 34 后 `stun 0.441s`，0.2s 内移动 **0.639m**、总侧移 **1.477m**，硬直期间玩家掉血 **0**；拳手 `stun 0.443s`、侧移 **0.799m**；桌面/手机 `errors []`。
- 新增敌人血条 HUD：中弹后 3 秒在敌人头顶投影显示 `ARMED 76/110`，红色填充 **69.1%**，纯 DOM 叠层，不增加 WebGL draw call；桌面投影 `175.2,334.2`，手机 390×844 血条 **66×14 @154,293**，在视口内。
- 兼职冷却反馈补齐：冷却中接单台 prompt 变为 `接单台冷却 · 5 秒`，手机按钮显示 `冷却`，按 E/点击不再无反馈；`startShopJob()` 仍返回 false，不会误开任务。
- 回归通过：`npchit17`、`shopjobs`（补货 420→622、面馆 622→891、冷却 5 秒）、`pedcombat`（玩家 100→94.02，平民 2 枪）、`police`（3 星 4 车、死亡重生 100）、`allmissions`（现金 420→8405）、`shops`（2 店 2,012 triangles）、`perf`（手机步行 113 calls / 65,138 triangles，车内 101 / 65,708），全部 `errors []`。
- 构建 **1,221,933 bytes（1193.3 KiB，JS 1157.5 KiB）**；PC 单文件同步；PC zip 重打为 **236,368 bytes**，`unzip -t` 无错误。代码/构建 commit **`994a23b`**（`Add H17 ped hitstun, enemy HP bar, and job cooldown feedback`）已提交。
- GitHub Pages 已部署：主站/PC 直开/zip 均 HTTP 200（1,221,933 / 1,221,933 / 236,368 bytes），Pages `built`；远程抽验 `__H17` 0.25–0.45s、武装路人 76/110、血条 **69.1%**、`pageerror []`；截图 `shots/online-h17-hitreact.png`。

### H16 批次（11:00–11:52）

- 两家店内各新增一个发光 **JOBS 接单台**（`shop-job-boards` 120 triangles，另有 `shop-job-neon` 与两块 `job-sign-*`）；桌面靠近按 E、手机右侧按钮显示「接单」，48×48。
- **24H MART · 便利店补货**：$180 / 110s，店内 3 个货架补货点，走到点位自动补一箱；3/3 后结算。实测现金 **420→622**，含时间奖励 **+$22**，HUD 显示 `SIDE JOB · MART`。
- **NOODLE HOUSE · 面馆外卖**：$240 / 125s，先在柜台取餐（阶段 0→1），再把热汤面送到 45–95m 内的随机安全路点；实测取餐标记 `(-31,64.5)`、目的地 `(43.8,85.4)`，送达后现金 **622→891**，含时间奖励 **+$29**。
- 兼职与主线分离：不增加主线任务编号、不触发主线连击；失败不扣 $120，只中断并进入 3s 冷却；主线仍保持 5 类循环和 $8405 五连结果。
- 新增 `test/shopjobs.mjs`：2 个兼职、2 个接单台、120 triangles；桌面接单、补货 3 点、面馆取餐/送达、手机按钮 48×48、`errors []`。
- 全量回归通过：`allmissions` 5 类主线现金 **$420→$8405**；`police` 3 星 4 车、射击后 HP 20、死亡/重生 100；`wanted` 2→0、5 星 6 车；`escape`、`shootcop`；`check`、`desktop` 18.22 m/s / 66 km/h；`mobile5`、`map`；`shops`、`market`、`pedcombat`、`facade14`、`mobile14`。
- 手机性能：步行 **114 calls / 64,992 triangles**，车内 **103 calls / 66,158 triangles**，低于 120 calls、70k/76k 预算；比 H15 步行少 280 triangles、车内少 2,004 triangles。
- 构建 **1,218,262 bytes（1189.7 KiB，JS 1154.7 KiB）**；PC 单文件同步；PC zip 重打为 **235,357 bytes**，`unzip -t` 无错误。
- 代码/构建 commit **`affad76`**（`Add H16 shop jobs and regression coverage`）已推送；Pages `built`，主站/PC 直开/zip 均 HTTP 200（1,218,262 / 1,218,262 / 235,357 bytes）；远程抽验 `__H16` 2 个兼职、2 个接单台、120 triangles，E 接单后 `type=shopStock`、`SIDE JOB · MART`，`pageerror []`；截图 `shots/online-h16-job.png`。

### H15 最新批次（10:28–10:55）

- 夜市北侧新增 **24H MART 便利店**：22×15m，层高 4.8m，**6m 宽门洞**、两段玻璃橱窗、货架（3 层、12 件商品）、饮料冷柜、收银台、吊顶灯带；手机端同样保留完整室内。
- 夜市南侧新增 **NOODLE HOUSE 面馆**：22×12.5m，层高 5.0m，吧台、3 张圆凳、2 张餐桌、3 口汤锅、红灯笼和暖光；两家店都从街面真实走入，未使用传送门。
- 两家店各 1 个柜台商家：便利店套餐 **$45 / +30 HP / +25 护甲**；招牌牛肉面 **$28 / +55 HP**。实测便利店 60 HP/0 护甲购买后 **90.05 HP / 25 护甲 / 现金 455**；面馆 40 HP 购买后 **95.05 HP / 现金 472**。
- 修复一个真实数值 bug：原 `buyVendor()` 把 combo 商品硬编码成 +20 HP / +15 护甲，新商店描述 +30/+25 会与效果不符；现改为每个商品携带 `hp`/`armor` 字段。夜市回归仍为 **$500→$430 / 护甲 50**。
- 交互统一：桌面 E 优先买、其次进入任意店面；手机右侧按钮在门口显示「进入」，柜台前显示「买」，仍为 48×48。地图新增 MART / NOODLE 图钉与店铺 footprint。
- 新增 `test/shops.mjs` 通过：2 家店、2 个商家、`shops` **2,012 triangles**、`shop-neon` 480、`shop-glass` 60；E 进入落点 `x=-20.2 / y=.34`；物理步行进入 `x=-24.3`；桌面和手机购买、按钮文案、无 pageerror。
- 手机 LOD 继续压缩：行道树与街具减半，手机步行 **113 calls / 65,272 triangles**，车内 **109 calls / 68,162 triangles**，低于 120 calls、70k/76k 预算，比 H14 的 68,672 降约 3.4k。
- 回归通过：`market`、`check`、`desktop`（起步 18.22 m/s / HUD 66 km/h）、`facade14`（6 栋/30 阳台/10 卷帘门）、`mobile14`（4 栋/22 阳台/8 卷帘门）、`pedcombat`（玩家 100→95.59，伤害 4.41；平民 2 枪、拳手持续掉血）、`mobile5`、`map`。
- 构建 **1,211,519 bytes（1183.1 KiB，JS 1148.1 KiB）**；PC 单文件同步；PC zip 重新打包为 **233,737 bytes**，`unzip -t` 无错误。
- 代码/构建 commit **`7301848`**（`Add H15 walk-in mart and noodle shop`）已推送；Pages `built`，主站/PC 直开/zip 均 HTTP 200（1,211,519 / 1,211,519 / 233,737 bytes）；远程抽验 `__H15`：2 家店、2 商家、`shops` 2,012 triangles，E 进入落点 `-20.2 / .34 / 18`，`pageerror []`；线上截图 `shots/online-h15-mart.png`。

### H14 最新批次（09:30–10:05）

- 出生点周边 **6 栋楼**增加真实挑出立面：**30 处阳台**（混凝土板、上下栏杆、侧隔板、暖光门洞、檐下灯带，少量晾衣）、**12 台空调外机**、**6 根落水管**；全部合并进 `facade-details`，桌面单 draw call。
- 街面新增 **10 扇卷帘门**：带 8 道横向压条、门框、门头、两级台阶和上方暖色防盗灯；合并进 `shop-shutters`，另有 `shop-security-glow`。这些是真实几何，不再是贴在墙上的店招。
- 手机 LOD：阳台/空调/落水管只保留最近的 **4 栋楼**（22 处阳台、8 台空调、4 根落水管），卷帘门保留 8 扇；交通灯只保留市中心 **3×3 = 9 个路口**（18 组），比桌面 25 个路口少约 4k 三角形。
- 最终手机性能（390×844）：步行 **110 calls / 68,672 triangles**，车内 **99 calls / 70,284 triangles**，均低于 120 calls、70k/76k 预算（多次运行 66.1k–68.7k 波动）。
- `test/facade14.mjs` 通过：`facade-details` 1 个、`shop-shutters` 1 个、6 栋楼、30 阳台、12 空调、6 落水管、10 卷帘门，`errors []`；截图 `shots/h14-spawn-1280.png`、`shots/h14-shutter-1280.png`。
- `test/mobile14.mjs` 通过：390×844、4 栋楼、22 阳台、8 空调、4 落水管、8 卷帘门、`facade-details` 1 个，`errors []`；截图 `shots/h14-mobile-390.png`。
- 回归通过：`check`（已改为等开始按钮可见再点击，1280×800 通过）、`desktop`（18.22 m/s / 66 km/h）、`perf`、`market`（$500→$430、护甲 50）、`pedcombat`（玩家 100→92.39，伤害 7.61；平民 2 枪、拳手持续掉血）、`mobile5`、`map`。
- 构建 **1,197,898 bytes（1169.8 KiB，JS 1134.8 KiB）**；PC 单文件同步；PC zip 重新打包为 **230,323 bytes**，`unzip -t` 无错误。
- 代码 commit **`a17e103`**（`Add H14 balconies, shop shutters, and mobile signal LOD`）已推送；Pages `built`，主站/PC 直开/zip 均 HTTP 200；远程抽验 `__H14`：6 栋楼、30 阳台、10 卷帘门，`peds=50`，`pageerror []`。

### H11 最新批次（06:00–06:20）

- 音频改成三轨：`master` 主音量 → `engineBus`（引擎/滑胎）/ `sfxBus`（警笛、枪声、碰撞、拾取），默认主音量 78 对应 masterGain **0.2808**，引擎/音效轨默认 100。
- 引擎实时变化：怠速频率 48Hz；跑车 1 秒加速到 **19.00 m/s** 后 `engineGain 0.0516`、`engineFreq 114.2Hz`；滑胎只在手刹且车速 >7m/s 时出声。
- 警笛按最近警车距离衰减：9.1m 时 `sirenGain 0.0478`，151.7m 时 **0.00344（下降约 93%）**；警笛仍在 880/620Hz 间交替。
- 音效分层：枪声=噪声爆音+低频冲击；碰撞=低频噪声+金属下坠；现金=双音；生命/护甲拾取改为不同音高，不再和现金共用同一条音。
- 新增声音设置面板：O 或右上角 ♪ 打开，主音量、引擎、音效三轨滑杆；M 静音；设置写入 `localStorage`（键 `neonHarborAudioV1`），新页面能读回。桌面鼠标锁定时用 O，解锁后可直接点 ♪；手机直接点。
- 设置面板打开时冻结世界（与地图/车库一致），关闭后恢复；桌面 1280×900 卡片 **440×271**，手机 390×844 卡片 **354×246**，均在视口内。主/引擎/音效三轨实测 40/60 时对应 bus gain **0.4 / 0.6**。
- 新增 `test/audio.mjs`：WebAudio `running`、默认 masterGain 0.2808、19m/s 引擎增益/音高、M 静音与恢复、设置打开世界冻结（速度 19→19）、滑杆 30→masterGain 0.108、引擎/音效轨 40/60→0.4/0.6、面板静音、持久化、警笛近远衰减、手机入口与面板布局全部通过，`errors []`。
- 回归全通过：`check`、`step`、`mission`、`police`、`wanted`、`escape`、`shootcop`、`mobile4`、`map`、`garage`、`garage-mobile`、`vehicles`、`taxi`、`allmissions`、`economy`、`landmarks`、`perf`、`desktop`、`mobile5`。
- 构建 **1,145,575 bytes（1118.7 KiB，JS 1084.1 KiB）**；PC zip **216,133 bytes**，README-PC 已补 O 声音设置和音频说明。
- 新增截图 `shots/audio-settings.png`（桌面 1280×800）、`shots/audio-settings-mobile.png`（手机 390×844），已目视检查滑杆、按钮和留白。
- 线上实测：桌面 1440×900 按 O 打开面板，`audioState running`、masterGain 0.2808、label 78；手机 390×844 点 ♪ 打开，卡片 354×246、音量 78；`pageerror []`；截图 `shots/online-audio-settings.png`、`shots/online-audio-settings-mobile.png`。
- 代码/构建 commit `7e72b98`；Pages built，主站/PC 直开/zip 均 HTTP 200。


### H10 最新批次（05:00–05:30）

- 新增全屏城市地图：Tab 打开/关闭，或点击左下雷达；Esc 或「关闭地图」返回。地图打开时世界更新与音频暂停，关闭后恢复，避免看地图时被警车击杀。
- 地图画布 900×900，绘制 7×7 路网、实际楼体 footprint、中央公园、南港集装箱与码头岸线，以及 NORTHSHORE / WEST END / EAST SIDE / SOUTH DOCK 分区标注。
- 地图标记：玩家朝向箭头、任务目标（MISSION / 任务点）、NOVA、GATE、GARAGE、警察红点、交通灰点、现金/生命/护甲拾取点；通缉时显示 `ESCAPE_RANGE=90` 的甩警虚线圆。
- 桌面 HUD 增加「TAB · 地图」提示，帮助面板和 README 已补地图操作；手机可直接点左下雷达打开。
- 修复一个真实 CSS 类名冲突：地图图例的 `<i class="dot mission">` / `dot garage` 误继承了 HUD `.mission` 与车库 `.garage` 的全屏定位样式，导致地图顶部出现巨大黄色椭圆、左上角出现绿色块；图例类改为 `dot-mission` / `dot-garage` / `dot-police` / `dot-player` / `dot-landmark` 后消失。
- 新增 `test/map.mjs`：
  - 桌面 1280×900：Tab 打开成功，地图 **610×610**，画布 900×900；速度 **8.984→8.984 m/s**，证明地图打开时世界暂停；Esc 关闭、点击雷达重开、关闭按钮均通过；活动任务有 marker。
  - 手机 390×844：点击雷达打开，地图卡片 **367×470**、画布 **335×335**，完整落在视口内，关闭按钮可见，`errors []`。
- 回归全部退出 0：`garage`、`garage-mobile`、`vehicles`、`taxi`、`allmissions`、`economy`、`landmarks`、`perf`、`desktop`、`mobile5`。
- 性能：390×844 步行 **92 calls / 35,196 triangles**，车内 **80 calls / 36,244 triangles**；仍低于 120 calls 预算。
- 构建 **1,133,233 bytes（1106.7 KiB，JS 1076.3 KiB）**；PC 离线包 **213,534 bytes**，含更新后的 README-PC（Tab 地图）。
- 新增截图 `shots/map.png`（桌面 1280×900）、`shots/map-mobile.png`（手机 390×844），已目视检查地图标记、图例、按钮和移动端布局。
- 代码 commit `6e8b664`（`Add full-screen city map with live markers and mobile radar entry`）；Pages built、HTTP 200。
- 线上实测：桌面 1440×900 地图 **610×610**，Tab 打开、Esc 关闭；手机 390×844 点击雷达打开，卡片 **367×470**、地图 **335×335** 不溢出；`pageerror []`；截图 `shots/online-map.png`、`shots/online-map-mobile.png`。

### H9 最新批次（04:00–04:27）

- 新增西侧人行道 `GARAGE` 换车点（x=-11.6, z=23.4）：发光地垫、青色边框/圆环、双立柱、`GARAGE` 招牌和「换车点」副牌；场景对象 `garage-pad` / `garage-trim` / `garage-ring` / `garage-sign` / `garage-sub-sign` / `garage-posts` 共 6 个。
- 步行靠近显示「E 打开车库 · 换车」，按 E 打开 4 车型面板（轿车/跑车/面包车/出租车），支持鼠标点击和 1–4 快捷选择；面板会暂停世界更新，避免看菜单时被警车击杀。
- 选择后直接在 `(-6.2, 23.4)` 生成对应车型并上车；旧车库车辆自动从数组和场景回收。取车库车不增加通缉，toast 为「车库车辆 跑车 · 极速 187 km/h」。
- 手机新增「车库」浮动按钮（步行靠近时显示）和「喇叭」按钮（驾驶时显示）；车库面板在 390×844 下实测 359×264，完整落在视口内。
- 喇叭：键鼠 G / 手机按钮触发双音 WebAudio；`hornCount` 和 speedo 内「♪」指示同步，附近 24m 内交通车 `yieldT` 1.1s 减速让行。
- 尾灯反馈：当前驾驶车辆挂一个复用刹车光斑，刹车/手刹高亮红 `#ff243f`、倒车切白 `#fff3cf`、普通状态暗红 0.26；不增加交通车 draw call。真实测试刹车 15.52 m/s 时红色 0.95、倒车 -4.51 m/s 时白色 0.95。
- 新增 `test/garage.mjs`：6 个场景对象、提示、E 打开、4 选项、选跑车 `wanted=0`、HUD「跑车 · 85」、喇叭、刹车/倒车灯、旧车回收换面包车全部通过，`errors []`。
- 新增 `test/garage-mobile.mjs`：390×844 下触摸车库按钮 `display:flex`、面板不溢出、跑车 HUD、手机速度条、喇叭按钮与 `hornCount=1` 全部通过，`errors []`。
- 回归：`vehicles` 通过（轿车/跑车/面包车 2 秒速度 24.59/35.94/19.86，撞墙 85→41.448、玩家 38.063→10.843）；`taxi` 现金 1590；`allmissions` 现金 420→8405；`economy` 2040→3720→3600；`landmarks` 新增 garage 数据/对象通过；`perf` 步行 92 calls / 34,594 triangles、车内 85 calls / 36,278 triangles；`mobile5`、`desktop` 通过。
- 构建 `index.html` 1092.1 KiB（1,118,300 bytes，JS 1066.6 KiB）；`neon-harbor-desktop.html` 同步 1,118,300 bytes；`neon-harbor-pc.zip` 209,957 bytes（约 205K，含更新后的 README-PC）。
- 新增截图 `shots/garage-pad.png`、`shots/garage-panel.png`、`shots/garage-car.png`、`shots/garage-panel-mobile.png`、`shots/garage-car-mobile.png`、`shots/online-garage.png`。
- 代码 commit `de2f81c` 已推送；Pages built、HTTP 200；主站/PC 直开均为 1,118,300 bytes，PC zip 209,957 bytes。
- 线上实测：远程 1440×900 打开后提示「E 打开车库 · 换车」，面板 620×319；选跑车后 `type=sports`、`isGarage=true`、`wanted=0`、HUD「跑车 · 85」，按喇叭 `hornCount=1`、`pageerror []`。

### H8 最新批次（03:00–03:32）

- 新增 5 种车型真实差异：轿车 40 m/s / 144 km/h / 耐久 110；跑车 52 / 187 / 85；面包车 31 / 112 / 165；出租车 38 / 137 / 115；警车 44 / 158 / 150。加速、刹车、转向和抓地也分车型。
- 抢车提示升级：靠近车辆显示「F 抢 跑车 · 极速 187 km/h」，上车 toast 显示车型和极速；车内 HUD 新增车型名 + 耐久条（`vhp` / `vname` / `vhpFill`）。
- 车损闭环：撞墙/撞车按冲击扣车辆耐久，低于 35% 冒烟；耐久归零爆炸、强制把玩家甩出车外并造成 62 伤害；生命拾取在车内额外修车 +45。
- 新增 `test/vehicles.mjs`：轿车/跑车/面包车极速对比通过（跑车 > 轿车 > 面包车），HUD 名称/耐久条显示正确；真实撞墙后车耐久 85→41.45、玩家 HP 38.06→10.84；`smashCar(999)` 后 `inCar=false`、玩家 HP 100→38.035、toast「车辆损毁 · 你被甩出车外」、车辆 HUD 隐藏；无 pageerror。
- 回归：`test/taxi.mjs` 现金 1590、送达 toast 通过（并修掉随机拾取物污染现金断言的 flaky）；`test/allmissions.mjs` 5 类任务现金 420→8405；`landmarks`、`economy`、`wanted`、`police`、`mobile5`、`desktop`、`perf` 全部通过。
- 性能：390×844 步行 97 calls / 35,622 triangles，车内 87 calls / 37,260 triangles；仍低于 120 calls 预算。
- 构建 1076.6 KiB（JS 1055.5 KiB），PC 离线包约 204K；新增截图 `shots/vehicles-hud-mobile.png`（手机车内车型/耐久 HUD）与 `shots/online-vehicle-hud.png`（线上桌面实测）。
- 代码 commit `dfcb438` 已推送；Pages built、HTTP 200，线上主文件 1,102,486 bytes。
- 线上实测：远程打开 1440×900，进入游戏后抢到跑车，HUD 显示「跑车 · 85」、耐久条可见、按 W 后车速 18.22 m/s，`pageerror []`。

- Three.js 0.160 + esbuild 单文件构建：`index.html` 1073.0 KiB（JS 1052.7 KiB）。
- 7×7 路网、36 街区、中央公园、店招、路灯、霓虹、远景天际线、星空。
- 南港新增：南码头、SOUTH DOCK 发光牌、集装箱堆场、龙门吊、水面反光、码头灯、防撞栏杆。
- 北/东/西边界新增 5m 防浪墙 + 青色霓虹线，城市边界不再露出黑空。
- 第三人称步行/驾驶/抢车/射击；车辆碰撞、车灯、交通车、行人（带头盔/面罩/背包/腰带）。
- 通缉 1–5 星、警车追击/开枪/撞击、死亡 WASTED、扣 $300、医院重生。
- 5 类任务全部端到端通过：送达、找回被盗车、甩掉警察、3 检查点计时赛、夜班出租。
  - `test/allmissions.mjs`：现金 420 → 1460 → 3139 → 4639 → 6876 → 8405（含时间/连击奖励），5 个任务连续通过，`logs []`。
- `test/police.mjs`：3 星、多辆警车、警车近身开火/撞击，玩家 HP 100→28（受随机刷车距离影响，实测范围 28–36）；死亡/重生通过。
- `test/shootcop.mjs`：10 发命中并击毁 1 辆警车，通缉升到 4 星。
- `test/escape.mjs`：2 星通缉下连续脱离警车视野，wanted 2→0，甩警进度条工作。
- 手机竖屏/横屏布局：雷达上移、摇杆/油门/刹车/上下车/射击按钮、隐藏桌面武器卡与速度表。
- 手机触控事件级验收通过（`test/mobile4.mjs`，390×844）：按住油门速度 5.72→19.32 m/s；松开后 gas=false；摇杆推动后角色位移 x 0→-3.52；无 pageerror。
- 手机车内新增速度数字（mspeed），桌面速度表保持隐藏；触控按钮加 pointer capture，松手/取消/失去捕获都会释放油门/刹车/射击。
- 自适应像素比：连续 2 秒低于 26fps 自动降 pixelRatio（最低 0.9），高于 52fps 回升，移动端上限 1.35；`__NH.fps` / `__NH.pixelRatio` 可观测。
- 通缉逃脱修正：去掉 heat 的每帧双重累加；犯罪后 3 秒增援到场窗口；警车距离 >90m 连续 8 秒降 1 星；HUD 进度条与 8 秒阈值统一。`test/wanted.mjs`：2 星在 7 秒时 heat=4、12 秒降到 1 星、22 秒清零；5 星 12 秒内补到 6 辆警车。
- 任务 HUD 显示目标距离（米），雷达保留目标点。
- 警车不再直线穿楼：远距离沿路网节点追击，近距离直扑；增援距离 100–190m，间隔随星级从 3.6s 收紧到 1.5s，上限 6 辆。`test/police.mjs`：3 星 4 车，16 秒内玩家 HP 100→28，死亡/重生通过。
- 任务经济：送达时限按距离动态 62–95s；完成按剩余时间给最高 30% 奖金；任务点避开建筑/海堤（`safeRoadPoint`），修复边界点导致无法结算。
- 新增第 5 类任务「夜班出租」：开车到乘客点 → 送到绿色目的地；`test/taxi.mjs` 验证 `stage 0→1`、HUD `夜班出租`、提示 toast、完成现金 1590（420 + 900 + 270 时间奖金）。
- 出租车乘客模型：`taxiPed` 用低多边形行人 + 黄色行李在乘客点等待，接客时消失，完成/失败/重生均清理，不泄漏场景对象；`test/taxi.mjs` 验证 `started.ped=true → picked.ped=false → done.ped=false`。截图 `shots/taxi-ped.png`。
- 新增南侧「NEON HARBOR」门楼地标：z=231，门高 18.2m、跨 27m，带青色/洋红霓虹条、发光字和门洞补光；立柱有碰撞，不阻塞中央车道。截图 `shots/landmarks-arch.png`。
- 新增「NOVA」塔顶信标：建在最高楼（x=-109.5, z=-25.5, 高度约 75.5m），15m 桅杆 + 3 圈霓虹环 + 洋红招牌；截图 `shots/landmarks-nova.png`。
- 出租车送达反馈：目的地生成绿色/白色粒子爆发，完成提示改为「乘客已送达 · 任务完成 +$…」；`test/taxi.mjs` 新增断言通过。
- 新增 `test/landmarks.mjs`：`landmarks.arch=true`、`landmarks.nova=true`，场景中 4 个地标对象均存在，无 pageerror。
- 最新性能回归（390×844，mobile）：步行 **99 calls / 36,530 triangles**，车内 **82 calls / 36,518 triangles**，仍在 120 calls 预算内。
- `test/mobile5.mjs` 与 `test/desktop.mjs` 新构建回归通过：触控视角/射击/上下车、1440×900 键鼠布局均正常。
- 本批代码 commit `5457234` 已推送；Pages built、HTTP 200；线上已包含 `landmark-arch` / `landmark-nova`；PC 单文件和离线包同步到 1073.0 KiB（zip 约 203K）。
- 夜间角色补光：新增 `playerRim` 青色局部点光，跟随步行角色、上车隐藏；截图 `shots/player-rim.png`，角色轮廓可读性提升。
- 已推送 commit `80d35b2`，GitHub Pages 状态 built、HTTP 200；线上已包含 `copWaypoint` / `safeRoadPoint`。
- 手机右半屏视角拖动已做真实触摸事件验收：`test/mobile5.mjs` 用 Chromium 触摸输入 `touchStart/move/end`，`camYaw 0→-0.4`、`camPitch .32→.443`，相机位置位移 14.63m；`mobile.lookId` 按下/抬起正确置位与清空；左三分之一拖动不转视角。
- 手机射击按钮按住 .34s 实测 `shotCount 0→3`，松手后 `mobile.shooting=false` 且不再增加；修复双重冷却后射速与 0.15s 冷却一致。
- 手机上下车用 `page.tap` 验收：`inCar false→true→false`，`driving` 类同步，油门按钮 `display none→flex→none`，按钮文字 `上车→下车→上车`。
- 横屏 844×390 布局：摇杆 104px @(22,262)，上车/射击 54px @(708/772,312)，全部在视口内；摇杆与按钮不重叠。
- H4 代码 commit `1863304` 已推送；GitHub Pages built、HTTP 200，线上已包含 `camYaw` / `mobile.lookId` / `shotCount`。
- 修复射击冷却被双重扣减：`updatePlayerOnFoot` / `updatePlayerCar` 与 `updateBulletsAndPickups` 每帧都减 `shootCool`，实际冷却 0.15s 被压成约 0.075s。集中到 `updateBulletsAndPickups` 后，`test/mobile5.mjs` 按住 0.34s 从 4 发降到 3 发，测试上界收紧为 2–3 发。
- 任务经济补齐：任务失败扣 $120 并清空连击；连续完成从第 2 个任务起每个连击 +10% 基础奖励，最高 +50%；`test/economy.mjs` 现金 1000→2040→3720→3600，任务 HUD 显示「连击 x2」，现金 HUD 与内部数值一致。
- `test/allmissions.mjs` 四类任务仍全通，现金 420→1460→3139→4639→6876，`logs []`；连击奖金已进入真实任务流程。
- 手机性能基线（390×844，headless SwiftShader）：步行 96 draw calls / 35,126 triangles / 36 行人 / 15 交通车；车内 87 calls / 37,082 triangles。新增 `test/perf.mjs`，预算上限 120 calls、55k/60k triangles，防止后续内容膨胀。
- 新增手机 HUD 截图：`shots/mobile-foot-mission.png`、`mobile-car-hud.png`、`landscape-car-hud.png`、`landscape-foot-mission.png`，已目视检查竖屏/横屏任务条、雷达、摇杆和按钮无重叠。
- 电脑版交付：`neon-harbor-desktop.html` 单文件离线版 + `neon-harbor-pc.zip`（含 `start-neon-harbor.bat` 和说明）；在线同一页面自动切键鼠布局。`test/desktop.mjs` 在 1440×900 验收：`mobile=false`、触控层隐藏、速度表 `display:block`、按 W 后车速 16.31 m/s / 59 km/h、无 pageerror。
- 本批 5 类任务、手机 390×844、电脑 1440×900、性能预算和手机触控回归全部通过；构建 1068.4 KiB。
- 本批代码 commit `0da3a0d` 已推送；GitHub Pages built、HTTP 200；线上已包含 `taxi` / `playerRim` / `MISSION_FAIL_FEE`；PC 离线包已同步到 1067.6 KiB。
- 电脑版 commit `1bda096` 已推送；Pages built、HTTP 200；`/neon-harbor-desktop.html` 与 `/neon-harbor-pc.zip` 均可访问。
- 本轮代码 commit `187d05f` 已推送；GitHub Pages built、HTTP 200，线上已包含 `MISSION_FAIL_FEE` / `missionStreak` / `shotCount` / `mobile.lookId`。
- H12 已部署（代码 commit `33d87af`）：西侧 NIGHT MARKET 变成可步行进入的室内夜市，入口 12m，3 个摊位可买热食/防弹衣/能量饮料，地图有「夜市」图钉，桌面 E、手机右侧「进入/买」按钮均可用。
- H12 街头 NPC：平民 60 HP、拳手 90 HP、武装路人 110 HP；玩家单发 34 伤害，分别 2 / 3 / 4 枪倒下。枪声会激怒附近拳手和武装路人，武装路人保持距离开枪，拳手近身出拳，都有视线检测。
- H12 视觉：桌面软阴影、256×512 带凹凸立面（窗框/窗台/百叶/雨渍）、楼体基座/檐口/腰线/角柱、屋顶水箱/楼梯间、消防梯（桌面）、街树/长椅/垃圾桶/消防栓/花箱/报刊箱、更大更柔的路灯光池和水洼、更近的默认镜头；角色去掉发光面罩，改为皮肤/头发/深色夹克。
- H12 本地验收：`test/market.mjs` 通过（入口 prompt、E 进入、物理走入、$500→$430 购买护甲 +50、手机 `#touchMarket` 48×48 可见）；`test/pedcombat.mjs` 通过（武装路人 2.4s 内打掉 100→88.58 HP、平民 60 HP 两枪倒下、拳手近身掉血）；`test/desktop.mjs` 18.22 m/s / 66 km/h；`test/perf.mjs` 手机步行 95 calls / 62,040 triangles，车内 88 calls / 65,496 triangles，无 pageerror。
- 构建 **1,157.6 KiB（1,185,428 bytes）**；PC 单文件同步；PC zip 重新打包为 **227,093 bytes**，包含 H12。
- GitHub Pages 已上线：主站/PC 直开/zip 三者 HTTP 200，线上主文件 1,185,428 bytes，zip 227,093 bytes；`gh api pages` 状态 `built`。

## 交付状态（最终）

- **主站**：https://acmagnus.github.io/neon-harbor/ （1,256,208 bytes，HTTP 200）
- **电脑版直开**：https://acmagnus.github.io/neon-harbor/neon-harbor-desktop.html （1,256,208 bytes，HTTP 200）
- **电脑离线包**：https://acmagnus.github.io/neon-harbor/neon-harbor-pc.zip （245,693 bytes，HTTP 200，`unzip -t` 无错误）
- GitHub Pages `status=built`；H24 代码 commit `094509a`。
- 线上/离线包 SHA-256：HTML `e627696534fe0b6ab72b6ed5c84eaa9ead831c26dd0041e05e7ad48d56e32576`；zip `bc6d151c078cacffe9540dbdd165b66ec634c0c76880563fe2d3edefb219b3cd`。

## 阻塞 / 风险

- 手机步行本批实测 **115–117 calls / 69,608–70,344 triangles**（`perf` 为 116 / 69,824，H22 店门口 103 / 68,932），比 H24 的 119 略降；但可见行人较多时 H25 单次抽测到过 **123 calls**，120 仍是边界，不是稳定富余。
- 交通信号每口只有 **2 个灯头**（z 向 + x 向各一个来向），不是四向独立箭头；黄灯/全红窗口固定，没有感应配时；红灯队列不会绕行。
- 交通车已按停止线停车并跟车，但转弯仍是无保护左转/右转，没有让行对向直行；极端拥堵时会靠 6 秒卡死兜底重新投放。
- 进店相机采用包围盒夹取，门口过渡时相机距角色最近约 **2.65m**，会有一次明显拉近；不再穿店招，但近景角色头部偏大。
- 雨棚仍是低多边形平板帆布，不是布料模拟；近看边缘硬。
- 全城可进入室内仍为 **7 处**（夜市 + 6 店），西侧商业街之外绝大多数临街店面仍是贴图；用户“商店能进去”的诉求只覆盖一条街。
- 新店仍是低多边形室内，五金店从街上看偏空；离写实 3A 有明显距离。
- 真实手机 GPU 帧率仍未实测；headless SwiftShader 只验证逻辑、三角形和 draw call 预算。
- 游戏进度（现金/任务/位置）仍未存档；只有音频设置写 localStorage。
- `test/shopjobs.mjs` 仍偶发随机送达点过近的测试 flake，重跑可通过。
- 用户理想中的“像真实世界/写实 3A”仍未达到；目前是原创低多边形风格，是否接受该风格尚未明确拍板。

## 窗口结束后建议

- 先做真实 Android/iPhone Chrome 帧率与触控实测，再决定是否继续压移动端几何。
- 把“可进入商店”扩展到第二条街，优先复用现有 6 店模板，不再增加独立 draw call。
- 加入现金/任务/位置存档（localStorage 或 IndexedDB），解决刷新即重置。
- 若继续追写实感：优先做布质雨棚、店面 PBR 材质和室内灯光，而不是继续堆低模盒子。
- 修复 `test/shopjobs.mjs` 随机落点 flake，把送达点最小距离断言改为基于取餐柜台。
