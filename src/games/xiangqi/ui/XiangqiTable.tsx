import { useRestart } from '../../../ui/Restart';
import { TrainerModal } from '../../../ui/TrainerModal';
import { useCardGameSession, type SessionProps } from '../../../ui/CardGameSession';
import type { ReactNode } from 'react';
import { useXiangqiGame } from '../hooks/useXiangqiGame';
import type { XqState } from '../engine/types';
import { useState } from 'react';
import { Flag, Lightbulb, Undo2 } from 'lucide-react';
import { pieceLabel } from '../engine/board';
import { getLevelSpec, XIANGQI_LEVELS } from '../engine/ai';
import type { XqPiece } from '../engine/types';
import type { UseXiangqiGameReturn } from '../hooks/useXiangqiGame';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings } from '../../../platform/types';
import {BirdIcon} from '../../birds/BirdIcon';
import { Back, Coins, GameTools } from '../../../ui/Tools';
import { VfxOverlay, vfxShakeClass } from '../../../ui/VfxOverlay';
import { XiangqiBoard } from './XiangqiBoard';
import { XiangqiSettlementModal } from './XiangqiSettlementModal';
import './xiangqi.css';

export interface XiangqiTableProps {
  game: UseXiangqiGameReturn;
  restartButton: ReactNode;
  settings: AppSettings;
  balance: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

function Taken({pieces}:{pieces:readonly XqPiece[]}) {
  if(!pieces.length) return null;
  const counts=new Map<string,number>();
  for(const p of pieces) counts.set(pieceLabel(p),(counts.get(pieceLabel(p))||0)+1);
  return <div className="xq-taken">{Array.from(counts,([label,n])=>
    <span key={label} className={pieces[0].side}>{label}{n>1&&<sup>{n}</sup>}</span>)}</div>;
}

export function XiangqiTable(props:XiangqiTableProps) {
  const {game,settings,balance,onUpdateSettings}=props;
  const {state,selectedPos,hintMove,banner}=game;
  const [confirm,setConfirm]=useState(false);
  const level=getLevelSpec(settings.xiangqiLevel);
  const playing=state.phase==='playing',red=state.turn==='red';
  const status=state.inCheckSide==='red'?'红方被将，先应将':!playing?'本局结束':!red?
    (game.aiThinking?'黑方正在推演…':'黑方思考中…'):selectedPos?
    (game.legalTargets.length?'点击标记处落子':'此子暂无可走位置'):'请走红方';
  return <div className="xq-layout safe-area">
    <aside className="xq-aside">
      <div className="xq-nav"><Back onClick={game.resetToLobby}/>{props.restartButton}<span>第 {state.history.length+1} 手</span></div>
      <section className={'xq-player'+(!red&&playing?' turn':'')}>
        <i aria-label="八哥 · 黑方"><BirdIcon id={2}/></i><div><strong>{level.name}{settings.cheats.xqFreezeAi?' · 定身':''}</strong>
          <small>黑方 · 吃子 {state.capturedByBlack.length}
            {game.lastAiInfo&&(game.lastAiInfo.fromBook?' · 棋谱':' · '+game.lastAiInfo.depth+' 层')}</small></div>
      </section>
      <div className="xq-levels" role="group" aria-label="棋力">
        {XIANGQI_LEVELS.map(l=><button key={l.level} aria-pressed={l.level===level.level}
          onClick={()=>{soundEngine.playSelectTick();onUpdateSettings({xiangqiLevel:l.level});}}>
          <b>{l.level}</b>{l.shortName}</button>)}
      </div>
      <Taken pieces={state.capturedByBlack}/>
      <div className="xq-log">
        <strong>棋谱{settings.cheats.xrayVision&&<span>局势 {game.evalScore>0?'+':''}{game.evalScore}</span>}</strong>
        {!state.history.length?<small>红方先行，点棋子查看走法</small>:state.history.slice(-20).reverse().map((entry,i)=>
          <div key={state.history.length-i} data-side={entry.turn}><small>{state.history.length-i}</small>
            <b>{entry.turn==='red'?'红':'黑'}</b>{entry.move.notation}{entry.move.captured&&<em>吃{pieceLabel(entry.move.captured)}</em>}</div>)}
      </div>
    </aside>
    <main className={'xq-board-col '+vfxShakeClass(game.vfxEvent)}>
      <VfxOverlay event={game.vfxEvent}/>
      <XiangqiBoard board={state.board} selectedPos={selectedPos} legalTargets={game.legalTargets}
        lastMove={state.lastMove} hintMove={hintMove} inCheckSide={state.inCheckSide} onClickSquare={game.clickSquare}
        disabled={!playing||!red} animateMove={state.lastBanner!=='已悔棋'}/>
    </main>
    <aside className="xq-aside">
      <GameTools {...props}/>
      <section className={'xq-player xq-red'+(playing&&red?' turn':'')}>
        <i aria-label="红耳鹎 · 红方"><BirdIcon id={1}/></i><div><strong>我方 · 红棋</strong><Coins value={balance}/></div></section>
      <Taken pieces={state.capturedByRed}/>
      <div className={'xq-status'+(state.inCheckSide==='red'?' danger':'')} role="status">
        <b>{status}</b>
        <span>{banner || (hintMove?'推荐 '+hintMove.notation:state.lastMove?.notation) ||
          (state.cheatMultiplier>1?'积分 ×'+state.cheatMultiplier:'点击同一枚棋子取消')}</span>
      </div>
      <div className="xq-actions">
        <button type="button" className="btn btn-gold" disabled={!playing||!red} onClick={game.requestHint}><Lightbulb/>提示一步</button>
        <button type="button" className="btn" disabled={!playing||!state.history.length} onClick={game.undoMove}><Undo2/>悔棋</button>
        <button type="button" className="btn" disabled={!playing} onClick={()=>setConfirm(true)}><Flag/>认输</button>
      </div>
    </aside>
    {confirm&&playing&&<div className="modal-backdrop" role="dialog" aria-label="认输确认">
      <div className="modal-card"><div className="modal-header"><h2 className="modal-title">结束本局并认输？</h2></div>
        <div className="modal-footer">
          <button data-dismiss className="btn" onClick={()=>setConfirm(false)}>继续下棋</button>
          <button className="btn btn-danger" onClick={()=>{setConfirm(false);game.resign();}}>确认认输</button>
        </div></div></div>}
    {state.phase==='finished'&&state.settlement&&<XiangqiSettlementModal settlement={state.settlement}
      balance={balance} onPlayAgain={()=>{setConfirm(false);game.startMatch();}} onBackToLobby={game.resetToLobby}/>}
  </div>;
}

export function XiangqiSession(props: SessionProps & { onMatchFinished: (s: XqState) => void }) {
  const replay = useRestart();
  const game = useXiangqiGame(props.settings, props.onMatchFinished, props.paused || replay.asking);
  const handleReset = useCardGameSession(game.startMatch, game.resetToLobby, props.onExitToLobby);
  return (
    <>
      <XiangqiTable
        restartButton={replay.button}
        game={{ ...game, resetToLobby: handleReset }}
        settings={props.settings}
        balance={props.balance}
        onUpdateSettings={props.onUpdateSettings}
        onOpenRules={props.onOpenRules}
        onOpenSettings={props.onOpenSettings}
        onOpenTrainer={props.onOpenTrainer}
      />
      {props.trainerOpen && (
        <TrainerModal
          context="xiangqi"
          cheats={props.settings.cheats}
          balance={props.balance}
          onUpdateCheats={props.onUpdateCheats}
          onSetBalance={props.onSetBalance}
          onClose={props.onCloseTrainer}
        />
      )}
      {replay.sheet(game.startMatch)}
    </>
  );
}
