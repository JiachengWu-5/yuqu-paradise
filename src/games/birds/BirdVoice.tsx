import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundEngine, type VoiceStatus } from '../../platform/soundEngine';
import { speciesNames } from './species';
import './voice.css';

interface Attribution {
  id: number;
  bird: string;
  species: string;
  kind: 'foley' | 'recording';
  creator?: string;
  license?: string;
  licenseUrl?: string;
  title?: string;
  source?: string;
  observation?: string;
}
let details: Promise<Attribution[]> | undefined;
export function useBirdVoice() {
  const [playing, update] = useState<{ id: number; state: VoiceStatus } | null>(null);
  const [credits, setCredits] = useState<Attribution[]>([]);
  const live = useRef(0);
  const cancel = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    let here = true;
    details ??= fetch(new URL('./calls/credits.json', document.baseURI)).then((response) => {
      if (!response.ok) throw Error('Missing local field notes');
      return response.json() as Promise<Attribution[]>;
    });
    void details
      .then((x) => {
        if (here) setCredits(x);
      })
      .catch(() => {
        details = undefined;
      });
    return () => {
      here = false;
      live.current++;
      cancel.current?.();
      cancel.current = undefined;
    };
  }, []);
  function play(id: number) {
    const token = ++live.current;
    cancel.current = soundEngine.playBirdCall(id, (state) => {
      if (live.current === token) update({ id, state });
    });
  }
  function stop() {
    live.current++;
    cancel.current?.();
    cancel.current = undefined;
    update(null);
  }
  return { playing, play, stop, credits };
}
export type BirdVoice = ReturnType<typeof useBirdVoice>;
export function VoiceLabel({
  voice,
  id,
  showName = false,
}: {
  voice: BirdVoice;
  id: number;
  showName?: boolean;
}) {
  const state = voice.playing?.id === id ? voice.playing.state : null;
  const on = state === 'playing';
  const status =
    state === 'silent' ? '音效已关' : state === 'unavailable' ? '播放失败' : on ? '播放中' : '听鸟鸣';
  const badge = voice.credits[id]?.kind;
  return (
    <span className="call-label" data-playing={on} role="status">
      {on ? (
        <span className="call-bars" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : state === 'silent' ? (
        <VolumeX />
      ) : (
        <Volume2 />
      )}
      {showName && speciesNames[id]}
      {showName ? ' · ' : ''}
      {status}
      {badge && ' · ' + (badge === 'foley' ? '拟声' : '实录')}
    </span>
  );
}
export function VoiceButton({ voice, id }: { voice: BirdVoice; id: number }) {
  return (
    <button
      type="button"
      className="call-button"
      aria-label={'听' + speciesNames[id] + '叫'}
      onClick={() => voice.play(id)}
    >
      <VoiceLabel voice={voice} id={id} />
    </button>
  );
}
export function VoiceCredit({ record }: { record?: Attribution }) {
  if (!record) return <p>正在读取本机资料</p>;
  return (
    <section className="call-credit">
      <b>
        {record.bird} · {record.kind === 'foley' ? '游戏拟声' : '现场实录'}
      </b>
      <em>{record.species}</em>
      {record.kind === 'foley' ? (
        <p>这是为游戏设计的合成音效，不能用于野外辨声。</p>
      ) : (
        <>
          <p>
            {record.creator} · {record.license}
          </p>
          <span>{record.title}</span>
          <span>{record.source}</span>
          {record.observation !== record.source && <span>{record.observation}</span>}
          <span>{record.licenseUrl}</span>
          <p>原录音经节选、滤噪、调平、淡入淡出与转码。片段沿用原许可，可能含环境声和其他鸟鸣。</p>
        </>
      )}
    </section>
  );
}
