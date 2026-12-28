const by = (selector) => document.querySelector(selector);
const players = Array.from(document.querySelectorAll('audio'));
for (const player of players) {
  player.addEventListener('play', () => {
    for (const other of players) if (other !== player) other.pause();
    player.closest('.track')?.classList.add('audible');
  });
  player.addEventListener('pause', () => player.closest('.track')?.classList.remove('audible'));
}
for (const btn of document.querySelectorAll('.loop')) {
  btn.onclick = () => {
    const player = btn.closest('article').querySelector('audio');
    player.loop = !player.loop;
    btn.setAttribute('aria-pressed', String(player.loop));
  };
}
const voice = by('#voice'),
  now = by('#playing');
const birds = Array.from(document.querySelectorAll('.species'));
const kinds = Array.from(document.querySelectorAll('.search button'));
let filter = '',
  selected;
function applyFilter() {
  const text = by('#filter').value.trim().toLowerCase();
  let count = 0;
  for (const b of birds) {
    b.hidden = !!((filter && filter !== b.dataset.kind) || !b.dataset.name.toLowerCase().includes(text));
    if (!b.hidden) count++;
  }
  by('#matches').textContent = count + ' 种';
  by('.empty').hidden = !!count;
}
for (const el of kinds)
  el.onclick = () => {
    filter = el.dataset.kind;
    for (const b of kinds) b.setAttribute('aria-pressed', String(b === el));
    applyFilter();
  };
by('#filter').oninput = applyFilter;
function state() {
  selected?.setAttribute('aria-pressed', String(!voice.paused));
}
voice.addEventListener('play', state);
voice.addEventListener('pause', state);
for (const b of birds)
  b.onclick = () => {
    if (b === selected && !voice.paused) {
      voice.pause();
      return;
    }
    selected?.setAttribute('aria-pressed', 'false');
    selected = b;
    now.replaceChildren(b.querySelector('template').content.cloneNode(true));
    voice.src = b.dataset.audio;
    voice.setAttribute('aria-label', b.getAttribute('aria-label'));
    voice.play().catch((error) => {
      if (b === selected && error.name !== 'AbortError') now.append(document.createTextNode(' 暂时无法播放'));
    });
  };
