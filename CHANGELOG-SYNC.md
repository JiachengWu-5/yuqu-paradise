# 《羽趣乐园》本轮同步修改日志（21 馆 `3×7` 扩展 + 羽林远征地图重绘）

> 日期：2026-12-28 · 版本基线：`package.json` `3.5.0` · **100% 纯单机离线（零联机 / 零抽卡 / 零外部网络请求）**

---

## 一、本轮核心改动总览

### 1. 重绘《羽林远征》章节路线地图 + P0 平衡修复
- **横向 5 列探索式湿地地图**（[TrailView.tsx](file:///d:/doudizhu/src/games/ranger/TrailView.tsx) · [trail.css](file:///d:/doudizhu/src/games/ranger/trail.css)）：
  - 将原垂直堆叠的宽胶囊按钮改为**从左到右 5 列水平探险路径**，节点呈圆形彩色徽章（巡护绿、精英红金、奇遇青翠、集市琥珀、事件紫雾、营地暖火、放大金冠头目徽章）。
  - SVG 连接线改为平滑横向贝塞尔曲线，实时高亮「已走路径（金实线）」与「当前选中后续可达路径（金虚线）」，未可达节点自动降暗，消除杂乱感。
  - 顶栏增加 `1 / 2 / 3 / 4 / 王` 章节圆点进度条；右侧详情栏新增敌人立绘预览卡片（复用 `wardens.webp` / `rivals.webp`）。
- **P0 平衡修复**（[cards.ts](file:///d:/doudizhu/src/games/ranger/cards.ts) · [engine.ts](file:///d:/doudizhu/src/games/ranger/engine.ts)）：
  - `24 乌鸫` 队长重构为 **「林间警哨（寻踪）」**：每回合首次施加标记或单牌抽 ≥2 张即可触发，并重配初始标记向搭档牌组。
  - `31 黑水鸡` 强化：回合结束每点剩余行动转为 **`9` 点护盾**（原 `6` 点）。
  - 远征模式（`b.x`）下对 `17 / 19 / 24 / 25 / 28 / 33` 无上限被动增加每回合最多触发 `2` 次的安全阀（不影响既有经典 `startRun` 单元测试口径）。

### 2. 新增 3 款纯离线单机游戏（补齐 `3 × 7 = 21` 黄金矩阵）
| 编号 | 游戏 | 模块目录 | 核心玩法与亮点 | 封面图 |
| --- | --- | --- | --- | --- |
| #19 | **鸟儿大战盗猎者**（简称「鸟战盗猎」） | `src/games/meadow/` | 仿 PVZ 横屏 `5×9` / `6×9` 湿地塔防；20 种真实飞鸟单位（两栖、荷叶水台、扎胎蓝孔雀、驱雾戴胜、吞噬鹈鹕）；11 关（5 章 + 无尽 + 传送带盲盒）；滑屏磁吸露珠 + `2.8s` 自动缓吸；击碎遗弃鸟笼得 `+50` 露珠与助战奖励；`1×/2×` 倍速 + 巡护救援车兜底 | [meadow.webp](file:///d:/doudizhu/public/art/meadow.webp) |
| #20 | **合成大肥鸟** | `src/games/plump/` | 仿《合成大西瓜》11 阶团子合成（`红喉蜂鸟` → `帝企鹅王`）；零外部库 `< 300` 行圆形物理引擎 + 果冻挤压形变 + 羽毛粒子 + `1.5%` 闪光金色胖团子；3 个免费羽能道具（换鸟/轻摇/放归）；4 模式（经典/荷塘浮力/每日固定种子/极速狂欢）；双企鹅王相撞触发「满窝放飞 +5000」 | [plump.webp](file:///doudizhu/public/art/plump.webp) |
| #21 | **羽翼防线** | `src/games/arkbirds/` | 仿《明日方舟》硬核纯单机塔防；7 职业 18 位飞鸟干员；自由折线多路径 + 高台/地面/深潭地形杀；**4 方向滑动部署 + 拖拽自动 `0.25×` 子弹时间**；阻挡数/最后部署远程仇恨/物防法抗双轨/手动开大；5 战（含断桥深潭推拉关、无人机峡谷、终章首脑、湿地剿灭 50 敌持久战）+ 星级免费精英化 | [arkbirds.webp](file:///d:/doudizhu/public/art/arkbirds.webp) |

### 3. 大厅 `3 × 7 = 21` 与全平台离线同步
- [LobbyScreen.tsx](file:///d:/doudizhu/src/ui/LobbyScreen.tsx) & [lobby.css](file:///d:/doudizhu/src/ui/lobby.css)：
  - 全部游戏改为 **`7 列 × 3 行 = 21 款`**（竖屏自动降为 `3 列 × 7 行`）。
  - 分类升级为均衡 **5 分类**：`策略(4) / 棋牌(5) / 益智(5) / 休闲(3) / 街机(4)`。
- [types.ts](file:///d:/doudizhu/src/platform/types.ts)：`gameIds` 扩充至 `21` 项。
- [journal.ts](file:///d:/doudizhu/src/games/birds/journal.ts)：接入 `meadow / plump / arkbirds` 三个鸟友图鉴发现来源。
- [gameGuide.ts](file:///d:/doudizhu/src/ui/gameGuide.ts)：补充 3 款新游戏的目标与规则说明。
- [App.tsx](file:///d:/doudizhu/src/App.tsx)：懒加载挂载 3 款新游戏、配乐映射与修改器快捷技能。
- [build-offline.mjs](file:///d:/doudizhu/scripts/build-offline.mjs) & [check-offline.py](file:///d:/doudizhu/scripts/check-offline.py)：离线预缓存与自动化检查列表同步至 `21` 款（`256` 项离线资源 / `17.29 MiB`）。
- [.gitignore](file:///d:/doudizhu/.gitignore)：增加 `/*.apk` 规则，避免将根目录大体积安装包误提交至 Git。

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
- **GitHub 仓库创建与推送**：本机尚未安装 `gh` CLI 且尚未配置 `git remote`；在 Antigravity 中点击 GitHub 插件卡片完成授权后，即可一键创建私有仓库并推送同步，或手工执行：
  ```powershell
  git add -A
  git commit -m "feat: 21-game offline hall, ranger map redesign, meadow/plump/arkbirds"
  git remote add origin https://github.com/<你的用户名>/<仓库名>.git
  git push -u origin main
  ```
