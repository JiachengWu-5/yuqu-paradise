/** 24 high-contrast recognizable emoji-like minimal vector tokens for Lianliankan */
const LLK_ITEMS: ReadonlyArray<{ bg: string; glyph: string }> = [
  { bg: '#fee2e2', glyph: '🍎' }, { bg: '#fef3c7', glyph: '🍋' },
  { bg: '#dcfce7', glyph: '🍉' }, { bg: '#e0e7ff', glyph: '🍇' },
  { bg: '#ffedd5', glyph: '🍊' }, { bg: '#fce7f3', glyph: '🍓' },
  { bg: '#fef9c3', glyph: '🍌' }, { bg: '#d1fae5', glyph: '🥝' },
  { bg: '#ffe4e6', glyph: '🍒' }, { bg: '#ecfccb', glyph: '🍐' },
  { bg: '#fef3c7', glyph: '🍑' }, { bg: '#cffafe', glyph: '💎' },
  { bg: '#ede9fe', glyph: '🌸' }, { bg: '#fee2e2', glyph: '🏮' },
  { bg: '#e0f2fe', glyph: '🐟' }, { bg: '#fef9c3', glyph: '⭐' },
  { bg: '#fce7f3', glyph: '🎀' }, { bg: '#dcfce7', glyph: '🍀' },
  { bg: '#ffedd5', glyph: '🦊' }, { bg: '#e0e7ff', glyph: '🌙' },
  { bg: '#fef3c7', glyph: '👑' }, { bg: '#ffe4e6', glyph: '❤️' },
  { bg: '#d1fae5', glyph: '🍵' }, { bg: '#ede9fe', glyph: '🦋' },
];

export function LlkTileFace({ kind }: { kind: number }) {
  const item = LLK_ITEMS[(kind - 1) % LLK_ITEMS.length];
  return (
    <span className="llk-tile-inner" style={{ background: item.bg }}>
      <span className="llk-glyph">{item.glyph}</span>
    </span>
  );
}
