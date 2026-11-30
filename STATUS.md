# STATUS

更新时间：2026-12-01 03:32（Asia/Shanghai）
当前阶段：H8 车辆系统 / 连续开发批次

## 已完成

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
- GitHub Pages 已创建并首次上线：https://acmagnus.github.io/neon-harbor/

## 正在做

- H8 车辆系统：车型差异、车损、耐久 HUD、抢车提示已完成；继续补车灯细节、喇叭和车库/换车入口。
- H9 内容量：准备支线任务、跳台/收集点；先把车辆相关回归稳定住。
- H5 手机性能：低帧率自适应与窄屏 HUD 回归。

## 阻塞 / 风险

- 手机真实帧率未测；headless SwiftShader 约 0.8fps，不代表真机。
- 音频在 headless 下无法验收，需要用户手势后才能启动。
- 尚无存档/设置持久化。

## 下一小时

- H8：实现轿车/跑车/面包/出租的加速、极速、耐久差异，并补车辆受损表现和抢车提示。
- H7 回归：门楼/NOVA 从出生点和南港两个视角检查遮挡与霓虹曝光。
- 线上回归：GitHub Pages 手机布局与桌面 5 类任务各跑一次。

## 可玩地址

- https://acmagnus.github.io/neon-harbor/ （代码 commit `dfcb438`，Pages built，HTTP 200；线上主文件 1,102,486 bytes）
- 电脑版直开：https://acmagnus.github.io/neon-harbor/neon-harbor-desktop.html
- 电脑离线包：https://acmagnus.github.io/neon-harbor/neon-harbor-pc.zip
