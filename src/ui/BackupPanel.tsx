import { useRef, useState } from 'react';
import { registerPlugin } from '@capacitor/core';
import { ArrowLeft, Archive, Download, FileCheck2, FolderOpen } from 'lucide-react';
import { isNativeAndroid } from '../platform/nativeBridge';
import { exportBackup, previewBackup, importBackup, fileLimit } from '../platform/backup';
import { freezeSavesForReload } from '../platform/save';
import { dayString } from '../platform/daily';

type FileResult = { cancelled?: boolean; json?: string };
const files = registerPlugin<{
  save(opts: { json: string }): Promise<FileResult>;
  open(): Promise<FileResult>;
}>('YuquFiles');
type Pending = ReturnType<typeof previewBackup> & { raw: string };
export default function BackupPanel({ back }: { back: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, tell] = useState('');
  const [busy, wait] = useState(false);
  const [pending, prepare] = useState<Pending | null>(null);
  const [omitted, show] = useState<ReturnType<typeof exportBackup> | null>(null);
  const [license, view] = useState('');
  async function run(action: () => Promise<void>) {
    tell('');
    wait(true);
    try {
      await action();
    } catch (e) {
      tell(e instanceof Error ? e.message : '文件操作失败，请重试');
    } finally {
      wait(false);
    }
  }
  function preview(raw: string) {
    prepare({ ...previewBackup(raw), raw });
  }
  async function pick() {
    if (!isNativeAndroid()) {
      input.current?.click();
      return;
    }
    const result = await files.open();
    if (!result.cancelled) preview(result.json ?? '');
  }
  async function save() {
    const result = omitted ?? exportBackup();
    if (!omitted && result.skipped.length) {
      show(result);
      return;
    }
    const { json } = result;
    if (isNativeAndroid()) {
      const response = await files.save({ json });
      if (response.cancelled) return;
      tell('已保存到所选位置');
    } else {
      const a = document.createElement('a');
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json;charset=utf-8' }));
      a.href = url;
      a.download = '羽趣乐园-' + dayString() + '-' + String(Date.now()).slice(-6) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      tell('已生成 JSON 文件，请查看下载记录');
    }
    show(null);
  }
  async function apply() {
    if (!pending) return;
    importBackup(pending.raw);
    freezeSavesForReload();
    // Reload without stale in-memory game/session state.
    window.location.reload();
  }
  const cancel = () => {
    if (pending || omitted || license) {
      prepare(null);
      show(null);
      view('');
      tell('');
    } else back();
  };
  return (
    <div className="modal-backdrop" role="dialog" aria-label="本地存档" aria-modal>
      <section className="modal-card prefs backup-sheet">
        <div className="modal-header">
          <h2 className="modal-title">
            <Archive />
            {license ? '开源许可' : pending ? '确认恢复' : omitted ? '部分记录异常' : '本地存档'}
          </h2>
          <button data-dismiss className="btn-chip" disabled={busy} onClick={cancel}>
            <ArrowLeft />
            {pending || omitted ? '取消' : '返回'}
          </button>
        </div>
        <div className="modal-body">
          {license ? (
            <pre>{license}</pre>
          ) : pending ? (
            <div className="backup-preview">
              <b>
                <FileCheck2 />
                {new Date(pending.created).toLocaleString('zh-CN')} · {pending.count} 项
              </b>
              <div>
                <span>{pending.games} 局</span>
                <span>{pending.balance} 积分</span>
                <span>图鉴 {pending.birds}</span>
                <span>相册 {pending.photos}</span>
                <span>勋章 {pending.medals}</span>
              </div>
              <p>恢复会替换本机所有游戏存档，包括备份里没有的记录。当前对局会结束，应用将重新打开。</p>
            </div>
          ) : omitted ? (
            <p>
              以下记录无法通过校验，将从备份中跳过。
              <br />
              {omitted.skipped.join('、')}
              <br />
              本机记录不受影响。
            </p>
          ) : (
            <>
              <div className="backup-buttons">
                <button disabled={busy} onClick={() => void run(save)}>
                  <Download />
                  导出存档<small>保存 JSON 文件</small>
                </button>
                <button disabled={busy} onClick={() => void run(pick)}>
                  <FolderOpen />
                  导入存档<small>选择文件并预览</small>
                </button>
              </div>
              <p>
                备份设置、战绩、图鉴、相册、勋章和已保存的游戏进度。换机前请将文件保存到应用外，导入前建议先导出当前存档。
              </p>
              <input
                ref={input}
                type="file"
                hidden
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file)
                    void run(async () => {
                      if (file.size > fileLimit) throw Error('文件超过 4 MB');
                      preview(await file.text());
                    });
                }}
              />
            </>
          )}
          {!license && <div role="status">{busy ? '正在处理文件…' : message}</div>}
        </div>
        {!license && (
          <div className="modal-footer">
            {pending ? (
              <button className="btn btn-danger" disabled={busy} onClick={() => void run(apply)}>
                覆盖并恢复
              </button>
            ) : omitted ? (
              <button className="btn btn-gold" disabled={busy} onClick={() => void run(save)}>
                仅导出可用记录
              </button>
            ) : (
              <button
                className="btn-chip"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const r = await fetch('./chess-js-license.txt');
                    if (!r.ok) throw Error('许可文件无法打开');
                    view(await r.text());
                  })
                }
              >
                国际象棋 · chess.js 许可
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
