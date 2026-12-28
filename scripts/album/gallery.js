const one = (sel) => document.querySelector(sel);
const all = (sel) => Array.from(document.querySelectorAll(sel));
const items = JSON.parse(one('#library').textContent);
const dlg = one('dialog');
let current, index, start;
function show(n) {
  const count = current.frames.length;
  index = (n + count) % count;
  const f = current.frames[index];
  one('#print').src = one('#save').href = f.src;
  one('#print').alt = current.name + ' · ' + f.label;
  one('#meter').textContent = index + 1 + ' / ' + count;
  one('#label').textContent = f.label;
  one('#source').textContent = f.credit;
  one('#save').download = current.name + '-' + f.label + '.png';
  all('#steps button').forEach((button, j) => {
    button.setAttribute('aria-pressed', String(index === j));
    if (j === index) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}
for (const btn of all('[data-open]'))
  btn.onclick = () => {
    current = items[+btn.dataset.open];
    one('#name').textContent = current.name;
    one('#steps').replaceChildren(
      ...current.frames.map((f, j) => {
        const el = document.createElement('button');
        el.textContent = f.label;
        el.onclick = () => show(j);
        return el;
      }),
    );
    dlg.showModal();
    document.documentElement.classList.add('reading');
    show(current.hero);
  };
one('.close').onclick = () => dlg.close();
dlg.addEventListener('close', () => document.documentElement.classList.remove('reading'));
dlg.addEventListener('click', (e) => {
  if (e.target === dlg) dlg.close();
});
one('#prev').onclick = () => show(index - 1);
one('#next').onclick = () => show(index + 1);
dlg.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    show(index + (e.key === 'ArrowRight' ? 1 : -1));
  }
});
one('#print').addEventListener(
  'touchstart',
  (e) => {
    start = e.touches[0];
  },
  { passive: true },
);
one('#print').addEventListener(
  'touchend',
  (e) => {
    if (!start) return;
    const x = e.changedTouches[0].clientX - start.clientX,
      y = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(x) > 45 && Math.abs(y) < Math.abs(x)) show(index + (x < 0 ? 1 : -1));
    start = null;
  },
  { passive: true },
);
for (const btn of all('[data-filter]'))
  btn.onclick = () => {
    for (const tile of all('[data-category]'))
      tile.hidden = btn.dataset.filter !== '全部' && btn.dataset.filter !== tile.dataset.category;
    for (const b of all('[data-filter]')) b.setAttribute('aria-pressed', String(b === btn));
  };
