# 霓虹港 NEON HARBOR · 3D

一个用 Three.js 程序化生成的第三人称开放城市沙盒。不是 GTA 官方产品，也不使用任何 GTA 资产；这是对“夜间海港城市 + 抢车 + 通缉 + 任务”的低多边形原创致敬版。

## 在线玩

GitHub Pages：https://acmagnus.github.io/neon-harbor/

桌面 Chrome / Edge 直接打开即可；手机浏览器支持触控操作。

## 操作

| 操作 | 键鼠 | 手机 |
|---|---|---|
| 移动 / 驾驶 | WASD | 左摇杆 |
| 视角 | 按住鼠标拖动 | 右半屏拖动 |
| 冲刺 | Shift | — |
| 上车 / 下车 | F | 上车按钮 |
| 手刹 / 漂移 | Space | 刹车按钮 |
| 射击 | 鼠标左键 | 射击按钮 |
| 喇叭 | G | 驾驶时「喇叭」按钮 |
| 油门 / 刹车 | W / S | 油门 / 刹车按钮 |
| 全屏地图 | Tab / 点击左下雷达 | 点击左下雷达 |
| 暂停 / 帮助 | Esc / H | 右上角暂停 |
| 声音设置 | O（鼠标锁定时）/ 点右上角 ♪ | 点右上角 ♪ |
| 静音 | M | 声音设置内 |

## 已实现

- 7×7 路网、36 个街区、中央公园、程序化楼体与发光窗、店招、路灯、霓虹、远景天际线。
- 南港码头：集装箱堆场、龙门吊、SOUTH DOCK 发光牌、水面反光、码头灯与防撞栏杆；北/东/西三面防浪墙收边。
- 第三人称角色、跑步、驾驶、抢车、车辆碰撞、车灯、交通车与行人。
- 5 种车型有真实差异：轿车 144 km/h / 110 耐久，跑车 187 km/h / 85 耐久，面包车 112 km/h / 165 耐久，出租车 137 km/h / 115 耐久，警车 158 km/h / 150 耐久；加速、刹车、转向手感也不同。
- 车损：撞墙/撞车会扣车辆耐久，低于 35% 冒烟，归零爆炸并把玩家甩出车外；车内 HUD 显示车型与耐久条，生命拾取可修车 +45。
- 灯光反馈：刹车和手刹时尾灯高亮红色，倒车时切白色；按 G 按喇叭，附近交通车会短暂减速让行。
- 西侧人行道有 GARAGE 换车点：步行靠近按 E（手机点「车库」）打开 4 车型面板，选车直接开走；旧车库车辆自动回收，不占街道，也不会因取车涨通缉。
- 通缉 1–5 星、警车追击/撞击/开枪、死亡扣 $300、医院重生。
- 5 类循环任务：限时送达、找回被盗车、甩掉警察、城市计时赛、夜班出租；全部有端到端自动测试。出租车任务有低多边形乘客和黄色行李，接客后自动下车，送达有绿色粒子和「乘客已送达」提示。
- 任务按剩余时间给最高 30% 时间奖金；连续完成按每个连击 +10% 基础奖励、最高 +50%；任务失败扣 $120 并清空连击。
- 警车沿路网追击，通缉越高增援越快（上限 6 辆）。
- 现金 / 生命 / 护甲拾取，雷达、速度表、任务提示、WASTED 界面；夜间角色局部补光。
- 全屏城市地图：Tab 或点击左下雷达打开，标出 7×7 路网、实际楼体、公园、南港、GARAGE、NOVA、GATE、任务点、警察/交通/拾取物和玩家朝向；打开时世界暂停，Esc 或关闭按钮返回。
- WebAudio 分轨音频：引擎音高/音量随车速变化，警笛按最近警车距离衰减，枪声/碰撞/现金/生命/护甲各有独立分层；主音量、引擎、音效三轨可调，M 静音，设置自动保存。
- 可进入夜市「NIGHT MARKET」：西侧街区固定室内市场，入口宽 12m，可步行进入；3 个摊位分别卖热食（$25 / +40 HP）、防弹衣（$70 / +50 护甲）、能量饮料（$40 / +20 HP +15 护甲）。桌面按 E，手机点右侧「进入/买」按钮；地图有「夜市」图钉。
- 街头 NPC 分三类：平民 60 HP、街头拳手 90 HP、武装路人 110 HP；玩家单发 34 伤害，分别需要 2 / 3 / 4 枪。枪声会激怒附近武装路人和拳手，武装路人会保持距离开枪，拳手会冲近身出拳；都有视线检测。
- H12 视觉：桌面软阴影、256×512 带凹凸的立面（窗框/窗台/百叶/雨渍）、楼体基座/檐口/腰线/角柱、屋顶水箱/楼梯间、消防梯（桌面）、街道树/长椅/垃圾桶/消防栓/花箱/报刊箱、更大更柔的路灯光池和湿路水洼、更近的默认镜头；角色去掉发光面罩，改为普通皮肤/头发/深色夹克。
- H13 街道氛围：25 个路口共 50 组交通信号灯（红/绿相位、发光灯面），跟随镜头的雨丝（桌面 620 条 / 手机 260 条），车库招牌改为单面显示，避免从背面看到镜像文字。
- 单文件构建，无外部图片/模型/字体依赖。

## 开发

```bash
npm install
node build.mjs        # 生成 index.html 与 dist/index.html
node build.mjs --min  # 压缩版
```

测试依赖本机 Chromium：

```bash
node test/check.mjs
node test/step.mjs
node test/mission.mjs
node test/police.mjs
node test/allmissions.mjs
node test/shootcop.mjs
node test/escape.mjs
node test/wanted.mjs
node test/economy.mjs
node test/taxi.mjs
node test/vehicles.mjs
node test/garage.mjs
node test/garage-mobile.mjs
node test/map.mjs
node test/audio.mjs
node test/mobile4.mjs
node test/mobile5.mjs
node test/perf.mjs
node test/desktop.mjs
node test/market.mjs
node test/pedcombat.mjs
```

## 技术

- Three.js 0.160.0
- esbuild 打包为单个 HTML
- 所有几何、材质、贴图、音效运行时生成
- 桌面开启 Bloom，移动端关闭 Bloom 并降低交通/行人/点光数量

## 电脑版 / 离线

- 在线直接打开：https://acmagnus.github.io/neon-harbor/ ，电脑浏览器会自动使用键鼠布局，不显示触控层。
- 离线单文件：`neon-harbor-desktop.html`，Chrome / Edge 直接打开。
- Windows 免安装包：`neon-harbor-pc.zip`，解压后双击 `start-neon-harbor.bat`。
- 电脑操作：WASD 移动/驾驶、鼠标视角、左键开枪、F 上下车、G 喇叭、Shift 冲刺/手刹、空格跳/手刹、E 互动/车库、Tab 地图、R 翻正、Esc 暂停、M 静音、O 声音设置、H 帮助。

## 说明

- `shots/` 与 `node_modules/` 不进入仓库。
- 这是 24 小时 vertical slice，优先保证“能打开、能开车、能被追、能做任务、手机能玩”，不以 3A 级内容量为目标。
