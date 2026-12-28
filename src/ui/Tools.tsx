import { speciesNames } from '../games/birds/species';
import { BirdIcon } from '../games/birds/BirdIcon';
import type { ReactNode } from 'react';
import { BookOpen, ChevronLeft, Settings, Zap, type LucideIcon } from 'lucide-react';
import { isAnyCheatActive, type AppSettings } from '../platform/types';
import { soundEngine } from '../platform/soundEngine';

export function Tool({
  icon: Icon,
  label,
  onClick,
  active,
  text,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  text?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={'game-tool' + (text ? ' with-text' : '')}
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={() => {
        soundEngine.playSelectTick();
        onClick();
      }}
    >
      <Icon strokeWidth={2.25} />
      {text && <span>{label}</span>}
    </button>
  );
}

export function Coins({ value }: { value: number }) {
  return (
    <span className="coins" aria-label={'积分 ' + value}>
      <i aria-hidden="true">★</i>
      {value.toLocaleString('en-US')}
    </span>
  );
}

export interface NavProps {
  settings: AppSettings;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onOpenRules?: () => void;
}

export function GameTools({
  settings,
  onOpenTrainer,
  onOpenSettings,
  onOpenRules,
}: Omit<NavProps, 'onExitToLobby'>) {
  return (
    <div className="game-tools">
      {onOpenRules && <Tool icon={BookOpen} label="规则" onClick={onOpenRules} />}
      <Tool icon={Zap} label="修改器" active={isAnyCheatActive(settings.cheats)} onClick={onOpenTrainer} />
      <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
    </div>
  );
}

export function Back({ onClick }: { onClick: () => void }) {
  return <Tool icon={ChevronLeft} text label="大厅" onClick={onClick} />;
}

export function GameBar({ children, ...props }: NavProps & { children?: ReactNode }) {
  return (
    <header className="game-bar">
      <Back onClick={props.onExitToLobby} />
      {children}
      <GameTools {...props} />
    </header>
  );
}

export function Avatar({
  seat,
  className = '',
  bird = seat % 4,
  lead = false,
}: {
  seat: number;
  className?: string;
  lead?: boolean;
  bird?: number;
}) {
  return (
    <span
      role="img"
      aria-label={speciesNames[bird]}
      title={speciesNames[bird]}
      className={'buddy portrait-' + (seat % 4) + ' ' + (lead ? 'captain ' : '') + className}
    >
      <BirdIcon id={bird} />
    </span>
  );
}
