# 轻弈棋牌 · 欢乐斗地主（Android / 低功耗离线版）

基于 **TypeScript + React 19 + Vite 6 + Capacitor 7** 构建的离线单机斗地主安卓游戏，底层棋牌引擎与平台省电层完全解耦，后续可直接在 `src/games/mahjong/` 接入麻将模块并复用同一套安卓工程与大厅。

## 一、核心亮点

1. **完整斗地主规则与双轨积分**（参考 `kwai/DouZero` 与 `datamllab/rlcard` 牌型空间）
   - 完整支持 12 类牌型家族（14 种枚举）：单牌、对子、三张、三带一、三带二、顺子、连对、飞机、飞机带单、飞机带对、四带二、四带两对、炸弹、王炸（含 `333444555666` 多义拆分校验）。
   - **经典倍率**：`底分 × 叫分 × 炸弹(2ⁿ) × 王炸(2ᵐ) × 春天/反春(×2) × 地主加倍 × 农民加倍`（严格零和）。
   - **牌型动作奖励（可开关切换回纯经典模式）**：三带一 +5、三带二 +8、顺子 +10 起、连对 +15 起、四带二 +20、四带两对 +25、飞机 +30 起、炸弹 +50、王炸 +80，每局结束展示逐项账单。

2. **三档公平离线 AI（平均决策 < 1ms）**
   - **新手**：贪心最小压牌。
   - **进阶**：基于手牌最优拆解器评估得失，保护队友、警惕对手报单/报双。
   - **大师**：**绝不偷看暗牌**；结合记牌器统计、必胜控制序列判断、地主上家顶牌/放走队友协同，以及限时 12ms 的残局采样 Alpha-Beta 搜索。

3. **安卓低功耗与省电架构**
   - **事件驱动渲染**：无 60fps 持续 `requestAnimationFrame` 主循环，静止时 CPU/GPU 帧率归零。
   - **三档功耗模式**：标准流畅 / 省电模式 / **OLED 极省模式**（纯黑 `#000000` 底色，零动画零阴影）。
   - **后台挂起与音效休眠**：切后台立刻冻结 AI 计时器；Web Audio 合成音效无需加载 MP3，空闲 2.5 秒自动休眠音频上下文。

## 二、本地开发与测试

```bash
npm install
npm test        # 运行牌型、计分、流程及 30 局大师 AI 性能基准测试
npm run dev     # 启动开发服务器（支持手机同一局域网打开试玩）
npm run build   # 类型检查 + 生产构建到 dist/
npm run cap:sync # 构建并同步资源到 android/
```

## 三、打包安卓 APK 两种方式

### 方式 1：GitHub Actions 云端自动打包（推荐，本机免装 JDK / Android SDK）
1. 将本项目推送到 GitHub 仓库（`main` 或 `master` 分支）。
2. 在仓库页面进入 **Actions -> Build Android APK**，等待任务完成。
3. 下载构建产物 `doudizhu-debug-apk`（内含 `app-debug.apk`），传到安卓手机即可安装。

### 方式 2：本机 Android Studio 打包
1. 安装 **Android Studio**（含 Android SDK 35 与 JDK 21）。
2. 运行 `npm run cap:sync`。
3. 用 Android Studio 打开 `android/` 目录，执行 **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**。

## 四、目录结构（为麻将模块预留扩展）

```text
src/
├─ platform/                 # 共享平台层：省电调度、原生桥接、合成音效、本地战绩存储
├─ ui/                       # 共享大厅与设置弹窗
└─ games/
   ├─ doudizhu/
   │  ├─ engine/             # 纯 TypeScript 引擎（零 DOM 依赖，可独立单测）
   │  ├─ hooks/              # 状态与 AI 调度 Hook
   │  └─ ui/                 # 牌桌、滑动连选、记牌器、结算账单、规则弹窗
   └─ mahjong/               # 下一阶段直接在此扩展麻将模块
tests/                       # Vitest 单元测试与 AI 基准测试
android/                     # Capacitor 生成的标准 Android Gradle 工程（已锁定横屏）
.github/workflows/           # 云端自动构建 APK 工作流
```
