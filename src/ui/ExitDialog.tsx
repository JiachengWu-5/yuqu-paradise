import { useEffect, useState } from 'react';
import type { GameId } from '../platform/types';
import { exitCopy, liveExitContext } from './gameRegistry';

export function ExitDialog({
  game,
  daily,
  stay,
  leave,
}: {
  game: GameId;
  daily: boolean;
  stay: () => void;
  leave: () => void;
}) {
  const [note, describe] = useState<string>();
  useEffect(() => {
    let active = true;
    liveExitContext(game, daily).then(
      (ctx) => {
        if (active) describe(exitCopy(game, ctx));
      },
      () => {
        if (active) describe('未能确认本局是否已保存，离开可能丢失进度。');
      },
    );
    return () => {
      active = false;
    };
  }, [game, daily]);
  return (
    <div className="modal-backdrop" role="dialog" aria-label="返回大厅" aria-modal>
      <div className="modal-card prefs-confirm">
        <div className="modal-header">
          <h2 className="modal-title">返回大厅？</h2>
        </div>
        <div className="modal-body">{note ?? '正在检查本机进度…'}</div>
        <div className="modal-footer">
          <button className="btn" data-dismiss onClick={stay}>
            留下
          </button>
          <button className="btn btn-gold" disabled={!note} onClick={leave}>
            返回大厅
          </button>
        </div>
      </div>
    </div>
  );
}
