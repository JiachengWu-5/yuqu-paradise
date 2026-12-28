export function AppleInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="iPhone与Mac安装指南">
      <div className="modal-card" style={{ width: 'min(560px, 94vw)' }}>
        <div className="modal-header">
          <h2 className="modal-title">🍎 iPhone / iPad 与 Mac 离线安装指南</h2>
          <button type="button" className="btn-chip" onClick={onClose}>
            关闭
          </button>
        </div>

        <div
          className="modal-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12, lineHeight: 1.55 }}
        >
          <section className="trainer-section">
            <div className="trainer-section-title">iPhone 和 iPad 离线使用</div>
            <div>
              1. 首次使用时，在线打开部署了正式版的 HTTPS 网址。普通局域网 HTTP 链接只适合在线预览。
            </div>
            <div>2. 在 Safari 里轻点分享，选择「添加到主屏幕」，再从主屏幕进入。</div>
            <div>3. 保持联网，让浏览器缓存全部 18 款游戏及图片。稍后断网重新打开，确认可以进入游戏。</div>
          </section>

          <section className="trainer-section">
            <div className="trainer-section-title">Mac 桌面版</div>
            <div>
              • <strong>Safari</strong>：打开网址 → 菜单栏 <strong>文件 → 添加到程序坞</strong>。
            </div>
            <div>
              • <strong>Chrome / Edge</strong>
              ：点击地址栏右侧「安装应用」图标即可作为独立窗口运行并离线保存。
            </div>
          </section>

          <section className="trainer-section">
            <div className="trainer-section-title">iOS 原生安装包</div>
            <div style={{ color: 'var(--text-muted)' }}>
              iOS 安装包需要在 macOS 上构建并签名。没有签名安装包时，可以使用前面的主屏幕方式。
            </div>
          </section>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-gold" onClick={onClose}>
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
}
