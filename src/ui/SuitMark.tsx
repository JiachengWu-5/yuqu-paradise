// All four shapes share a 20 × 20 box. Font fallback on Android previously
// changed the baseline and scale of the suit glyphs independently of the rank.
export const suitPaths: Record<string, string> = {
  '♠': 'M0 -10 C-2 -7 -9 -3 -9 2 C-9 7 -3.7 8 -1 4 Q-1.3 7 -4.3 9 H4.3 Q1.3 7 1 4 C3.7 8 9 7 9 2 C9 -3 2 -7 0 -10Z',
  '♥': 'M0 9 C-1 7 -9.5 1 -9.5 -4 C-9.5 -9.5 -3 -11 0 -5.6 C3 -11 9.5 -9.5 9.5 -4 C9.5 1 1 7 0 9Z',
  '♣': 'M-2.4 -1 A5 5 0 1 1 2.4 -1 A4.8 4.8 0 1 1 1 4.4 Q1.4 7 4.4 9 H-4.4 Q-1.4 7 -1 4.4 A4.8 4.8 0 1 1 -2.4 -1Z',
  '♦': 'M0 -10 L8.1 0 L0 10 L-8.1 0Z',
};

export function SuitMark({ symbol }: { symbol: string }) {
  return (
    <svg
      className="suit-mark"
      viewBox="-10 -10 20 20"
      fill="currentColor"
      focusable="false"
      role="img"
      aria-label={symbol}
    >
      <path d={suitPaths[symbol]} />
    </svg>
  );
}

// Keep notices on dark surfaces legible even when WebView uses full-color emoji.
export function SuitText({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/([♠♥♣♦])/)
        .map((part, i) => (suitPaths[part] ? <SuitMark key={i} symbol={part} /> : part))}
    </>
  );
}
