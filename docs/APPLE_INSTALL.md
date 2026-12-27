# 轻弈游乐厅 · iPhone / iPad 与 Mac 安装指南

当前电脑为 **Windows**，因此 Android APK 可以直接本地一键编译；对于苹果生态（iOS / iPadOS / macOS），本项目提供 **3 种实用方案**：

## 方式一：iPhone / iPad 离线 PWA（最推荐，零费用、免越狱、立即可用）
1. 在本机执行：
   ```powershell
   powershell -ExecutionPolicy Bypass -File d:\doudizhu\scripts\serve-lan.ps1
   ```
   （或将 `dist/` 部署到 GitHub Pages / Cloudflare Pages / 任意静态 HTTPS 主机。）
2. 确保 iPhone 与电脑在同一 Wi-Fi，用 **Safari** 打开终端打印的地址（如 `http://192.168.x.x:4173/`）。
3. 等待首屏加载完成后，内置 `sw.js` Service Worker 会自动缓存全部资源与换装图片。
4. 点击 Safari 底部分享按钮 **↑** → **「添加到主屏幕」**，即可获得全屏独立图标，**断网也能离线畅玩全部 10 款游戏！**

> 注：部分旧版 iOS 若需在 HTTP 局域网以外长期使用 Service Worker，建议将 `dist/` 上传到 HTTPS 静态托管（如 Cloudflare Pages 或 GitHub Pages）。

## 方式二：Mac 独立桌面应用（Safari / Chrome）
- **Safari（macOS Sonoma+）**：打开游戏网址 → 菜单栏 **文件 → 添加到程序坞**。
- **Chrome / Edge**：点击地址栏右侧的 **安装应用** 图标，即可像原生 App 一样固定在程序坞并离线打开。

## 方式三：云端 macOS 编译原生 iOS `.ipa`（侧载）
仓库已内置 [`.github/workflows/apple-builds.yml`](../.github/workflows/apple-builds.yml)：
1. 将项目推送至 GitHub 仓库。
2. 进入仓库 **Actions → Build iOS IPA (Unsigned Sideload) → Run workflow**。
3. 云端 `macos-latest` 会自动安装 `@capacitor/ios` 并构建出未签名的 `qingyi-unsigned.ipa` artifact。
4. 下载后使用 **AltStore / SideStore / Sideloadly**（免费 Apple ID 即可，每 7 天续签）或企业/个人开发者证书安装到 iPhone。
