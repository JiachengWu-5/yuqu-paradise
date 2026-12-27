export function AppleInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="iPhone与Mac安装指南">
      <div className="modal-card" style={{ width: 'min(560px, 94vw)' }}>
        <div className="modal-header">
          <h2 className="modal-title">🍎 iPhone / iPad 与 Mac 离线安装指南</h2>
          <button type="button" className="btn-chip" onClick={onClose}>关闭</button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12, lineHeight: 1.55 }}>
          <section className="trainer-section">
            <div className="trainer-section-title">✅ 方式一：iPhone / iPad（零费用、立即可用、完全离线）</div>
            <div>1. 在 Windows 电脑运行 <code>scripts\serve-lan.ps1</code> 启动局域网预览，或部署到任意静态站点（GitHub Pages / Cloudflare Pages）。</div>
            <div>2. 用 iPhone <strong>Safari 浏览器</strong> 打开显示的网址，等待首页加载完成（Service Worker 会自动缓存全部 10 款游戏与换装素材）。</div>
            <div>3. 点击底部分享按钮 <strong>↑</strong> → 选择 <strong>「添加到主屏幕」</strong> → 桌面即出现独立图标，<strong>断网也能全屏畅玩！</strong></div>
          </section>

          <section className="trainer-section">
            <div className="trainer-section-title">💻 方式二：Mac（独立桌面 App 体验）</div>
            <div>• <strong>Safari</strong>：打开网址 → 菜单栏 <strong>文件 → 添加到程序坞</strong>。</div>
            <div>• <strong>Chrome / Edge</strong>：点击地址栏右侧「安装应用」图标即可作为独立窗口运行并离线保存。</div>
          </section>

          <section className="trainer-section">
            <div className="trainer-section-title">📦 方式三：原生 iOS .ipa（需云端 macOS）</div>
            <div style={{ color: 'var(--text-muted)' }}>
              由于当前开发机为 Windows，苹果官方禁止在 Windows 上直接运行 Xcode 编译签名 <code>.ipa</code>。
              仓库已为你预置了 <code>.github/workflows/apple-builds.yml</code>，推送到 GitHub 后手动触发即可由云端 macOS 生成未签名 <code>.ipa</code>，再配合 <strong>AltStore / SideStore</strong> 自签安装（免费 Apple ID 每 7 天续签一次）。
            </div>
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-gold" onClick={onClose}>我知道了</button>
        </div>
      </div>
    </div>
  );
}
