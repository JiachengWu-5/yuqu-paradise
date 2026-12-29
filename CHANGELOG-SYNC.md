# 《羽趣乐园》本轮同步修改日志（21 馆 `3×7` 扩展 + 羽林远征地图重绘）

> 日期：2026-12-28 · 版本基线：`package.json` `3.5.0` · **100% 纯单机离线（零联机 / 零抽卡 / 零外部网络请求）**

---

## 一、本轮核心改动总览

### 1. 重绘《羽林远征》章节路线地图 + P0 平衡修复
- **横向 5 列探索式湿地地图**（[TrailView.tsx](src/games/ranger/TrailView.tsx) · [trail.css](src/games/ranger/trail.css)）：
  - 将原垂直堆叠的宽胶囊按钮改为**从左到右 5 列水平探险路径**，节点呈圆形彩色徽章（巡护绿、精英红金、奇遇青翠、集市琥珀、事件紫雾、营地暖火、放大金冠头目徽章）。
  - SVG 连接线改为平滑横向贝塞尔曲线，实时高亮「已走路径（金实线）」与「当前选中后续可达路径（金虚线）」，未可达节点自动降暗，消除杂乱感。
  - 顶栏增加 `1 / 2 / 3 / 4 / 王` 章节圆点进度条；右侧详情栏新增敌人立绘预览卡片（复用 `wardens.webp` / `rivals.webp`）。
- **P0 平衡修复**（[cards.ts](src/games/ranger/cards.ts) · [engine.ts](src/games/ranger/engine.ts)）：
  - `24 乌鸫` 队长重构为 **「林间警哨（寻踪）」**：每回合首次施加标记或单牌抽 ≥2 张即可触发，并重配初始标记向搭档牌组。
  - `31 黑水鸡` 强化：回合结束每点剩余行动转为 **`9` 点护盾**（原 `6` 点）。
  - 远征模式（`b.x`）下对 `17 / 19 / 24 / 25 / 28 / 33` 无上限被动增加每回合最多触发 `2` 次的安全阀（不影响既有经典 `startRun` 单元测试口径）。

### 2. 新增 3 款纯离线单机游戏（补齐 `3 × 7 = 21` 黄金矩阵）
| 编号 | 游戏 | 模块目录 | 核心玩法与亮点 | 封面图 |
| --- | --- | --- | --- | --- |
| #19 | **鸟儿大战盗猎者**（简称「鸟战盗猎」） | `src/games/meadow/` | 仿 PVZ 横屏 `5×9` / `6×9` 湿地塔防；20 种真实飞鸟单位（两栖、荷叶水台、扎胎蓝孔雀、驱雾戴胜、吞噬鹈鹕）；11 关（5 章 + 无尽 + 传送带盲盒）；滑屏磁吸露珠 + `2.8s` 自动缓吸；击碎遗弃鸟笼得 `+50` 露珠与助战奖励；`1×/2×` 倍速 + 巡护救援车兜底 | [meadow.webp](public/art/meadow.webp) |
| #20 | **合成大肥鸟** | `src/games/plump/` | 仿《合成大西瓜》11 阶团子合成（`红喉蜂鸟` → `帝企鹅王`）；零外部库 `< 300` 行圆形物理引擎 + 果冻挤压形变 + 羽毛粒子 + `1.5%` 闪光金色胖团子；3 个免费羽能道具（换鸟/轻摇/放归）；4 模式（经典/荷塘浮力/每日固定种子/极速狂欢）；双企鹅王相撞触发「满窝放飞 +5000」 | [plump.webp](public/art/plump.webp) |
| #21 | **羽翼防线** | `src/games/arkbirds/` | 仿《明日方舟》硬核纯单机塔防；7 职业 18 位飞鸟干员；自由折线多路径 + 高台/地面/深潭地形杀；**4 方向滑动部署 + 拖拽自动 `0.25×` 子弹时间**；阻挡数/最后部署远程仇恨/物防法抗双轨/手动开大；5 战（含断桥深潭推拉关、无人机峡谷、终章首脑、湿地剿灭 50 敌持久战）+ 星级免费精英化 | [arkbirds.webp](public/art/arkbirds.webp) |

### 3. 大厅 `3 × 7 = 21` 与全平台离线同步
- [LobbyScreen.tsx](src/ui/LobbyScreen.tsx) & [lobby.css](src/ui/lobby.css)：
  - 全部游戏改为 **`7 列 × 3 行 = 21 款`**（竖屏自动降为 `3 列 × 7 行`）。
  - 分类升级为均衡 **5 分类**：`策略(4) / 棋牌(5) / 益智(5) / 休闲(3) / 街机(4)`。
- [types.ts](src/platform/types.ts)：`gameIds` 扩充至 `21` 项。
- [journal.ts](src/games/birds/journal.ts)：接入 `meadow / plump / arkbirds` 三个鸟友图鉴发现来源。
- [gameGuide.ts](src/ui/gameGuide.ts)：补充 3 款新游戏的目标与规则说明。
- [App.tsx](src/App.tsx)：懒加载挂载 3 款新游戏、配乐映射与修改器快捷技能。
- [build-offline.mjs](scripts/build-offline.mjs) & [check-offline.py](scripts/check-offline.py)：离线预缓存与自动化检查列表同步至 `21` 款（`256` 项离线资源 / `17.29 MiB`）。
- [.gitignore](.gitignore)：增加 `/*.apk` 规则，避免将根目录大体积安装包误提交至 Git。

---

## 二、本轮新增与修改文件清单

### 新增代码与资源
- `src/games/meadow/{engine.ts, MeadowTable.tsx, meadow.css}`
- `src/games/plump/{physics.ts, PlumpTable.tsx, plump.css}`
- `src/games/arkbirds/{engine.ts, ArkTable.tsx, ark.css}`
- `public/art/{meadow.webp, plump.webp, arkbirds.webp}`（均精确 `544×272`）
- `tests/{meadow.test.ts, plump.test.ts, arkbirds.test.ts}`

### 修改文件
- `src/games/ranger/{TrailView.tsx, trail.css, cards.ts, engine.ts}`
- `src/ui/{LobbyScreen.tsx, lobby.css, gameGuide.ts}`
- `src/platform/types.ts`、`src/games/birds/journal.ts`、`src/App.tsx`
- `scripts/{build-offline.mjs, check-offline.py}`
- `tests/streaks.test.ts`、`.gitignore`

### 配套设计文档（根目录）
- `羽林远征-Gemini构筑建议.md`
- `羽林远征-深度重构与打击感彩蛋提案.md`
- `羽趣乐园-既有游戏升级与21馆全规划.md`
- `鸟儿大战盗猎者-PVZ设计方案.md`
- `合成大肥鸟-大西瓜设计方案.md`
- `羽翼防线-明日方舟塔防设计方案.md`

---

## 三、验证与 GitHub 同步说明

- **单元测试**：`npx vitest run`（`32` 测试文件、`254` 用例）已全部通过（修正了 `rotateOffset` 的 `-0` 问题）。
- **构建与离线打包**：`npm run build`（`tsc --noEmit && vite build && node scripts/build-offline.mjs`）已零错误通过，`Offline cache v32-2a86d8c2ed22e2ca · 256 assets · 17.29 MiB`。
- **离线 Playwright 巡检与截图核验**：`scripts/check-offline.py` 已在离线 Chrome 下通过全部 `256` 项资源与 `21/21` 款游戏加载校验（零控制台/页面/图片错误）；已目视复核 `lobby.png`、`meadow.png`、`arkbirds.png`、`ranger_map.png` 与修复 `.plump-tiers` 编号裁切后的 `plump_fixed.png`。

---

## 四、体验打磨迭代（2026-12-28 第二轮：遗物牌信息 / 立绘比例 / 三款新游 UI 重构 / 塔防射程定制）

1. **《羽林远征》遗物选牌与立绘比例修复**：
   - [Relics.tsx](src/games/ranger/Relics.tsx) · [Encounter.tsx](src/games/ranger/Encounter.tsx) · [Market.tsx](src/games/ranger/Market.tsx) · [chorus.ts](src/games/ranger/chorus.ts)：新增 `relicCardPreview()`，在遗物三选一（`GearView`）内嵌完整「入队新牌 / 强化牌组 ×N」卡片信息（费用、牌型、遗物联动后的实际效果），同步补强商店遗物确认提示与奇遇 `+` 牌说明。
   - [habitat.css](src/games/ranger/habitat.css) · [trail.css](src/games/ranger/trail.css)：修复 `林间奇遇`（`GroveView`）、`未知林径`（`Story`）及窄屏手牌鸟立绘被横向/纵向拉伸的问题，统一锁定 `1:1` 圆形金边徽章。
2. **《鸟儿大战盗猎者》UI 与作用提示重构**（[engine.ts](src/games/meadow/engine.ts) · [MeadowTable.tsx](src/games/meadow/MeadowTable.tsx) · [meadow.css](src/games/meadow/meadow.css)）：
   - 为全部 20 种飞鸟补齐 `desc` / `habitat` / `category`，新增 8 类盗猎敌情元数据与「**鸟兵图鉴**」双页弹窗。
   - 顶部升级为**木质植物卡槽 + 实时选中/悬停战术说明条**（栖息地、阳光、冷却、生命、伤害、完整技能描述），悬停棋盘显示射程高亮与半透明预览，升级荷叶垫、产露进度环与木质巡护救援车绘制。
3. **《合成大肥鸟》绘本纸感 UI 重构**（[PlumpTable.tsx](src/games/plump/PlumpTable.tsx) · [plump.css](src/games/plump/plump.css)）：
   - 全新暖色实景背景（按模式切换，改用 `new URL(..., document.baseURI).href` 确保离线解析无误）+ 温润米白卡片 + 原木草编鸟窝画布、斜射阳光束、落点预估圆、糖果釉质感团子鸟与底缘阶数徽章、双格「当前 → 下一只」预览、全彩 11 阶进化谱（含编号与短名）。
4. **《羽翼防线》作用信息与可定制射程重构**（[engine.ts](src/games/arkbirds/engine.ts) · [ArkTable.tsx](src/games/arkbirds/ArkTable.tsx) · [ark.css](src/games/arkbirds/ark.css)）：
   - 新增 **3 种可切换射程形态**：`标准扇区` / `远距延伸`（向前延伸射程，攻 +8%、间隔 +12%）/ `广域环卫`（扩展侧翼与身后守护，攻 −8%）。
   - 支持**两步精准部署**（点击落格后弹出悬浮方向 `◀▲▼▶` + 射程形态 + 确认部署栏，同时保留拖拽转向与双击同格速布），已部署干员点击即可**实时调整朝向与射程形态**（`configureOpRange`）。
   - 底部干员卡升级显示地形标签、费用、鸟名与定位，上方新增实时干员属性/特性/技能简报条与「**干员图鉴**」双页战术手册；棋盘新增朝向箭头、`高台/深潭` 标注与 `rivals.webp` 敌军肖像。
5. **验证结果（第二轮）**：`npx vitest run` **33 文件 / 266 用例全通过**；`npm run build` 零错误通过（`Offline cache v32-84accad4b5865469 · 259 assets · 17.33 MiB`）；`scripts/check-offline.py` **259 项离线资源 + 21/21 款游戏零错误通过**；已逐张目视复核 `ranger_gear.png`、`ranger_grove.png`、`ranger_story.png`、`meadow_v2.png`、`plump_v2.png`、`arkbirds_aim.png`。

## 五、3.5.2 安卓试玩版

- 收录 3.5.1 的四人红五逐张降级、互抓顺移两席及跨局存档修正。
- 羽翼防线部署栏与操作栏自动避开所选半场，提高撤退按钮的文字对比度。
- 红耳鹎光环按实际射程和朝向生效，开技能后攻速增益从 25% 提至 45%。远距模式攻击间隔精确增加 12%。
- 羽林远征遗物预览按已有鸟牌的升级状态计算，同种鸟的基础牌和升级牌同时存在时分别列出效果。
- 33 个测试文件共 267 项通过。Android versionCode 18，签名与 3.5.1 一致。

## 六、PR #1 审查修复与玩法增强（2026-12-29，保持 3.5.2 基线）

- **审查发现修复**：
  - [theme.css](src/ui/theme.css)：修正圆形头像容器下 `.bird-icon[data-shot]::after` 相机角标贴边被裁切的问题，改用百分比内缩定位与 `min/max` 尺寸限制。
  - [monopolyEngine.ts](src/games/monopoly/engine/monopolyEngine.ts) / [MonopolyBoard.tsx](src/games/monopoly/ui/MonopolyBoard.tsx) / [MonopolyTable.tsx](src/games/monopoly/ui/MonopolyTable.tsx) / [city.css](src/games/monopoly/ui/city.css)：冬季结冰滑行限定为水乡地块（`isIceTile`）并同步进 `monopolyPath` 动画与经过起点结算；修正事件卡直达起点秋季双薪与详情框春季八折升级价；新增顶部四季规则提示、冰面着色与过起点**保护区生态分红（+¥500/处）**。
  - [ludoEngine.ts](src/games/ludo/engine/ludoEngine.ts) / [LudoBoard.tsx](src/games/ludo/ui/LudoBoard.tsx) / [LudoTable.tsx](src/games/ludo/ui/LudoTable.tsx)：修复定身跳过时未递减技能冷却且误播掷骰动画；补齐八哥/翠鸟领队技选领先鸟、占位与夺冠结算；新增 `maybeCastAiLudoSkill` 令 AI 择机施技；移除 `choose_plane` 下不可达的死 JSX，并在掷骰与选子阶段统一保留夜鹭技能按钮；新增 4 处外圈**顺风气流格**（`»`，落点再滑 +3）。
  - [engine.ts](src/games/watch/engine.ts) / [scene.ts](src/games/watch/scene.ts) / [FieldCamera.tsx](src/games/watch/FieldCamera.tsx) / [WatchTable.tsx](src/games/watch/WatchTable.tsx)：将异色鸟判定前置至 `Plan.shinySlots` / `Frame.shinySlot`，在取景器与导出照片中绘制金色光环与 `✦` 闪烁，结算卡片补齐 `姿` 评级与 `✦异色` 标签，并在相册 `collect()` 中保护异色照片不被低增幅普通高分覆盖。
- **玩法增强**：
  - [blaster.ts](src/games/arcade/blaster.ts) / [FlightConsole.tsx](src/games/arcade/FlightConsole.tsx) / [orbit.ts](src/games/arcade/orbit.ts) / [orbit.css](src/games/arcade/orbit.css) / [useArcadeCanvas.ts](src/games/arcade/useArcadeCanvas.ts)：新增**集中 / 散射阵型切换**（按钮或 `Space`/`Shift`，集中火力 1.22× 并绘制聚拢瞄准线）与**擦羽蓄能**（近距离躲避激光或敌机 +35 分并缩短全队鸟技冷却 1s）。
  - **三款新游断点续玩打磨与新机制**：初始化 `hud` 直接读取恢复快照、首步操作自动收起提示条、切后台/卸载即时落盘；《鸟战盗猎》新增**觉醒**（破笼 +1，上限 3）角色爆发技；《羽翼防线》开放**突袭模式**切换（通关 +50% 金币）与**迎敌 +4 费**；《合成大肥鸟》连合 ≥3 触发 **6 秒狂热**（1.5× 积分、1.6× 羽能）。
- **验证结果**：`npm test` **39 文件 / 286 用例全通过**；`npm run build` 零错误通过（`Offline cache v32-59da9d67dd40f058 · 260 assets · 17.35 MiB`）；同步更新 [check-offline.py](scripts/check-offline.py) 兼容生产构建禁用 `?demo=` 的改动（离线大厅点击进入各馆），官方脚本通过 **260/260 项离线资源 + 21/21 款游戏零错误**校验；已逐张目视复核 7 张实机截图（含突袭开关 `.active` 青绿高亮）。
