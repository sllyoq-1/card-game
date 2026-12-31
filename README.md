# 雾岛来信 · 五境航记

## 开始游戏

在 Windows x64 上双击 **雾岛来信.exe**。选择「启程」，点选航线、难度和职业，进入关卡后读信，点击「迎战」。五关可以直接挑战，也可以按顺序打完五封信。每关开始时生命、牌组、职业技能和任务都会重置。

程序内置游戏资源，可以离线运行。电脑需有 Microsoft Edge WebView2 运行时。建议开启硬件加速，使用横屏。若画面卡顿，可在设置中选择「节能渲染」或「减弱动态效果」。没有 WebGL 时仍能操作战斗界面，三维人物和场景无法显示。

[主菜单实机画面](preview/title.png) · [选择航线](preview/map.png) · [职业选择](preview/crew.png)

## 五封信

| 关卡与实机截图 | 首领 | 应对方法 |
|---|---|---|
| [潮汐回廊](preview/fight0.png) | 沉钟看守 | 第 3、6、9 等回合，打出两张攻击牌打断坠钟。 |
| [烬帆港](preview/fight1.png) | 赤弦船长 | 削弱对每箭生效。火雨回合叠到 8 护甲，截掉一箭。 |
| [断礁海渊](preview/fight2.png) | 沧海巨蟒 | 每回合重生 5 鳞甲。单次打出至少 10 点伤害可以直接破鳞。 |
| [空相禅院](preview/fight3.png) | 无面禅师 | 首领按你实际损失的生命吸血，完全格挡会让他反受 1 点伤害。 |
| [日蚀龙宫](preview/fight4.png) | 蚀日龙王 | 降到半血后立即加强攻击。日蚀阶段每回合从第 4 张牌起，继续出牌会额外增加本轮的敌方攻击。 |

标准和风暴难度分别记录通关情况。风暴提高首领生命与每一击的伤害。两种难度均从第 9 回合开始，每过一回合，首领单次攻击再加 1。详细数值和两套出牌策略的模拟结果见 [战斗平衡记录](BALANCE.md)。

## 职业和牌组

全游戏共 34 种卡牌。三种职业各有 10 种专属牌，另有 4 种通用牌。每副牌 15 张，含一张额外的职业牌。主菜单的卡牌图鉴可以按职业查看完整牌组。

| 职业 | 生命 | 零费技能 | 出牌建议 |
|---|---:|---|---|
| 潮纹守卫 | 36 | 坚壁获得 6 护甲 | 先叠甲，再用撞潮或碎钟。完全格挡时反击 3 点，可叠加反击牌。 |
| 雾刃游侠 | 34 | 追猎造成 4 伤害，抽 1 张并启动连击 | 有静默狙击时先手打出。之后用逐影或穿云矢吃连击加成。 |
| 潮汐术师 | 37 | 汲潮回复 4 生命，削弱 2，获得 1 枚潮印 | 潮印能跨回合保留，最多 3 枚。用海啸集中输出，或留给贝壳结界抵挡重击。 |

每回合通常有 3 点能量、5 张手牌，职业技能每 3 回合可用一次。结束回合时，剩余手牌进入弃牌堆，首领行动后清空当回合护甲与削弱。抽牌堆耗尽时重洗弃牌。

悬停在手牌、技能或「结束回合」上，查看当前动作结算后的伤害以及立即结束回合的后果。手牌上的大字数值已经计入职业和条件加成，预计生命损失会随护甲、破招和首领形态变化更新。

每战可以从 6 种委托中免费抽取 3 个不同任务。任务从接取时开始计数，完成后自动给予增益。点击任务可以查看进度和奖励。战斗记录显示本次进入战斗以来的行动。

| 按键 | 操作 |
|---|---|
| 方向键、Enter | 菜单选择与确认 |
| 1–9 | 按手牌下方编号出牌 |
| Q | 抽取任务，抽满后查看详情 |
| E | 职业技能 |
| 空格 | 结束回合 |
| Esc | 暂停战斗、关闭弹窗或返回 |
| F11 | 切换全屏 |

## 本机存档

游戏自动保留一场未完成的战斗，包含手牌、抽牌顺序、任务、首领状态和技能冷却。按 Esc 后选「保存并返回主菜单」，下次选择「继续航程」。另开一场会先提示，进入新战斗后会替换旧战斗。胜败结算会清除当前战斗存档，已过关记录仍保留。

Windows 版的用户数据位于 `%LOCALAPPDATA%\MistIsland\WebView2`。首次读取时可继承旧版 `mist-v3` 中的通关标记和选关位置，新版使用 `mist-v5`。直接打开 `index.html` 也可以试玩，浏览器版需要保留源文件，和 Windows 版各自存档。直接打开文件时建议在同一标签页内游玩，浏览器对本地文件存储的处理有所差异。

## 开发与复测

- `index.html` 承载主菜单、航线与选人。五关依次加载 `bell.html`、`harbor.html`、`trench.html`、`shrine.html`、`eclipse.html`。
- `rules.js` 实现战斗规则、存档校验与数值。界面、卡牌图标与动画控制见 `game.js`、`emblems.js`、`styles.css` 和 `features.css`。
- `haven.js`、`realms.js`、`actors.js` 和 `theater.js` 创建实时三维场景、角色、特效与合成音效。旧版 `assets` 以及本页的 `preview` 截图均不参与游戏渲染。
- `desktop/main.cpp` 负责原生窗口、全屏、DPI 适配和内嵌资源读取。资源表见 `desktop/game.rc`。Three.js 许可保存在 `vendor/THREE-LICENSE.txt`，也可在程序设置中查看组件许可。

从项目根目录运行下列命令。规则测试需要 Node.js。重新生成 x64 程序需要 Visual Studio C++ 桌面开发工具、Windows SDK 和 WebView2 SDK。先退出正在运行的游戏再重新构建。缺少本地 WebView2 SDK 时，构建脚本会尝试从 NuGet 获取。

```powershell
node --test tests/combat.test.js
node tests/combat-sim.js 1000
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\desktop\build.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\tests\verify-exe.ps1
```

界面回归测试使用独立的 Edge 临时配置，截图写入 `desktop/obj`。仅在缺少测试依赖时运行第一行。

```powershell
npm install --prefix desktop/obj/tooling playwright-core@1.56.1
node tests/preview.js demo
node tests/preview.js all
node tests/preview.js flow 880 540
node tests/preview.js campaign 1200 720
```
