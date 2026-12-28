export const references = [
  [
    '奥杜邦学会 · 负责任的鸟类摄影',
    'https://www.audubon.org/photography/awards/audubons-guide-ethical-bird-photography-and-videography',
  ],
  [
    '康奈尔鸟类学实验室 · 预防鸟撞窗',
    'https://www.allaboutbirds.org/news/why-birds-hit-windows-and-how-you-can-help-prevent-it/',
  ],
  ['美国观鸟协会 · 观鸟行为准则', 'https://www.aba.org/aba-code-of-birding-ethics/'],
] as const;
// One action on the loading card. Its longer explanation lives in the atlas.
export const fieldNotes = [
  [
    0,
    '留给夜鹭的距离',
    '夜鹭停下觅食盯着你时，慢慢退远一点。',
    '鸟儿留在原地也可能很紧张。等它恢复觅食，再用望远镜静静看。',
    0,
  ],
  [
    1,
    '一副耳机就够了',
    '野外听图鉴请戴耳机，别用外放鸟叫诱鸟。',
    '播放同类的鸣声，可能让亲鸟误以为有对手闯入，离开幼鸟去保卫领地。',
    0,
  ],
  [
    2,
    '让树叶留在枝头',
    '叶子挡了镜头就换个角度，保留巢边的遮蔽。',
    '巢边的枝叶能挡风遮雨，也能帮雏鸟藏身。遇到鸟巢，留在远处短暂观察就好。',
    0,
  ],
  [
    14,
    '把玻璃变得看得见',
    '防撞标记要贴在窗外侧，横竖间距都不超过约 5 厘米。',
    '鸟可能把玻璃中的树影当作去路。从室外看，标记应清晰、均匀，覆盖整片窗面。',
    1,
  ],
  [
    62,
    '耐心等一次俯冲',
    '拍猛禽捕食，等它自己出击，别摆活饵。',
    '食物引诱可能改变猛禽的觅食习惯。带上长焦镜头，在合适的距离记录自然行为。',
    0,
  ],
  [
    61,
    '一条绕远的小路',
    '沿步道走，别为了靠近水鸟踩进浅滩和芦苇。',
    '留心保护区边界和告示。有些栖息地很脆弱，脚下的小路是更好的观察点。',
    2,
  ],
  [
    5,
    '夜里收起闪光灯',
    '夜遇猫头鹰，关掉闪光灯，留住它眼前的夜色。',
    '闪光会暂时影响夜行鸟类捕食和避开障碍的能力。光线太暗时，听一听也是观鸟。',
    0,
  ],
  [
    51,
    '分享照片，藏好位置',
    '发照片前先检查定位，别公开稀有鸟和鸟巢的坐标。',
    '一张照片可能引来很多人。留意地点标签、照片定位和画面里显眼的地标。',
    0,
  ],
  [
    60,
    '为雏鸟留条路',
    '在海滩拍鸟，给小鸟和水线之间留出通道。',
    '雏鸟要来回觅食。绕开亲鸟与雏鸟，中途遇到保护围栏就沿外侧走。',
    0,
  ],
  [
    66,
    '让鸟群安静落脚',
    '收起无人机，别靠近鸟群或飞到巢区上方。',
    '低空跟拍会让鸟受惊。远处固定机位更适合等候起飞、降落和求偶。',
    0,
  ],
  [
    12,
    '给窗外的树影加个提示',
    '大窗只贴一只猛禽剪影，仍会留下大片危险的倒影。',
    '可以选用密集的小圆点或条纹，在玻璃外侧均匀排布，帮助飞鸟看清整面窗户。',
    1,
  ],
  [
    27,
    '等亲鸟回家',
    '看到衔虫的亲鸟一直徘徊，先退出这片区域。',
    '在巢边等候可能挡住亲鸟的归路。离开后，让它安心回巢喂食。',
    0,
  ],
  [
    20,
    '拍下自然的一瞬',
    '别为了飞行照故意惊起休息的水鸟。',
    '看到它们警觉抬头或准备起飞，就放慢脚步、拉开距离。整群安静理羽也值得拍下来。',
    0,
  ],
  [
    39,
    '把枯木留在林间',
    '沿林道观鸟，保留枯立木和原有的植被。',
    '不为取景清理枯木、踩出新路，尽量让离开时的生境和你到来前一样。',
    2,
  ],
  [
    13,
    '把望远镜递给同伴',
    '遇见安静栖息的鸟群，站在远处轮流看。',
    '多人围近会增加干扰。提前选一个合适的观察点，远远欣赏就很好。',
    2,
  ],
  [
    57,
    '先看岸边的告示',
    '遇到繁殖区的警示牌，即使看不见巢也请绕行。',
    '有的巢和雏鸟就藏在沙石之间。遵守当地保护要求，在开放区域观鸟。',
    0,
  ],
] as const;
export const noteStore = 'yuqu.fieldnote.v1';
let recentNote = 0;
export function lastNote() {
  try {
    const v = Number(localStorage.getItem(noteStore) ?? NaN);
    if (Number.isInteger(v) && v >= 0 && v < fieldNotes.length) return v;
  } catch {
    /* Keep the notes available without storage. */
  }
  return recentNote;
}
export function rememberNote(index: number) {
  recentNote = index;
  try {
    localStorage.setItem(noteStore, String(index));
  } catch {
    /* Session only. */
  }
}
