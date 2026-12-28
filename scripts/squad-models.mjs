// Articulated, original miniatures, baked from the camera angle of the bridge.
// The runtime uses a billboarding pass so a low-end phone can draw a large crowd.
import * as T from 'three';
import { RoundedBoxGeometry } from './round.js';

const white = 0xf7f9ff,
  navy = 0x182442,
  cyan = 0x24eeff,
  orange = 0xff610a,
  steel = 0x535f85;
const gold = 0xffb20f,
  red = 0xed2134,
  dark = 0x101630,
  yellow = 0xffee51;
const tau = 2 * Math.PI,
  side = [-1, 1];
const cache = new Map();
function material(color, lit) {
  const key = color + ':' + lit;
  if (!cache.has(key))
    cache.set(
      key,
      new T.MeshStandardMaterial({
        color,
        roughness: 0.35,
        metalness: 0.22,
        emissive: lit ? color : 0,
        emissiveIntensity: lit ? 0.82 : 0,
      }),
    );
  return cache.get(key);
}
function node(parent, x = 0, y = 0, z = 0) {
  const obj = new T.Group();
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function mesh(p, shape, color, x, y, z, lit = false) {
  const obj = new T.Mesh(shape, material(color, lit));
  obj.position.set(x, y, z);
  p.add(obj);
  return obj;
}
function box(p, color, x, y, z, w, h, d, r = 0.055, lit = false) {
  return mesh(p, new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z, lit);
}
function orb(p, color, x, y, z, w, h, d, lit = false) {
  const obj = mesh(p, new T.SphereGeometry(1, 24, 16), color, x, y, z, lit);
  obj.scale.set(w, h, d);
  return obj;
}
function strut(p, color, a, b, r, r2 = r, lit = false) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b),
    vec = to.clone().sub(from);
  const obj = mesh(
    p,
    new T.CylinderGeometry(r2, r, vec.length(), 16),
    color,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    lit,
  );
  obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec.normalize());
  return obj;
}

const skin = 0xe9a066,
  leaf = 0x266d42,
  khaki = 0xffc269,
  brown = 0x573320,
  hair = 0x3b211c;
function ranger(scene, captain, phase) {
  const actor = node(scene, 0, 0.075 + 0.052 * Math.cos(2 * phase), 0);
  actor.rotation.x = -0.125;
  const band = captain ? orange : 0x17d7cc;
  const trim = captain ? gold : white;
  orb(actor, brown, 0, 0.84, 0, 0.39, 0.34, 0.31);
  box(actor, leaf, 0, 1.21, 0, 0.82, 0.69, 0.59, 0.21);
  for (const s of side) {
    const leg = node(actor, s * 0.194, 0.8, 0.019);
    const a = phase + (s === 1 ? Math.PI : 0);
    leg.rotation.x = -0.66 * Math.sin(a) + 0.054;
    strut(leg, leaf, [0, 0.06, 0], [0, -0.4, 0], 0.187, 0.145);
    const calf = node(leg, 0, -0.38, 0);
    calf.rotation.x = -0.68 * (1 - Math.cos(a));
    box(calf, brown, 0, -0.18, 0.01, 0.326, 0.32, 0.34, 0.085);
    box(calf, 0x2c201d, 0, -0.345, -0.059, 0.36, 0.227, 0.53, 0.08);
    box(calf, khaki, 0, -0.295, 0.195, 0.27, 0.11, 0.055, 0.015);
    const arm = node(actor, 0.423 * s, 1.45, -0.04);
    arm.rotation.set(0.04 * Math.sin(a), 0, 0.19 * s);
    orb(arm, leaf, 0, 0, 0, 0.2, 0.205, 0.201);
    strut(arm, leaf, [0, -0.04, 0], [0, -0.31, -0.23], 0.15, 0.156);
    strut(arm, skin, [0, -0.31, -0.23], [0, -0.29, -0.58], 0.16, 0.13);
    box(arm, brown, 0, -0.245, -0.6, 0.21, 0.2, 0.23);
    if (s === 1) {
      const gun = node(arm, 0.146, 0.095, -0.63);
      box(gun, 0x1166ab, 0, 0, 0, 0.26, 0.34, 1.06, 0.085);
      box(gun, white, 0, 0.1, -0.19, 0.31, 0.28, 0.65);
      strut(gun, cyan, [0, 0.07, -0.46], [0, 0.07, -0.75], 0.144, 0.137, true);
    }
  }
  const pack = captain ? 0x018ca0 : 0x095d69;
  box(actor, brown, 0, 1.168, 0.36, 0.747, 0.756, 0.32, 0.14);
  box(actor, pack, 0, 1.151, 0.47, 0.737, 0.71, 0.313, 0.107);
  box(actor, trim, 0, 1.151, 0.631, 0.14, 0.377, 0.045, 0.01);
  box(actor, trim, 0, 1.151, 0.631, 0.377, 0.14, 0.045, 0.01);
  for (const s of side) box(actor, khaki, 0.363 * s, 1.142, 0.505, 0.097, 0.45, 0.16);
  orb(actor, band, 0, 1.574, 0, 0.573, 0.194, 0.49);
  const scarf = node(actor, -0.3, 1.64, 0.16);
  scarf.rotation.set(0.23 * Math.cos(phase), -0.72, 0.23 * Math.sin(phase));
  box(scarf, band, 0, 0, 0.68, 0.258, 0.079, 1.07, 0.04);
  const head = node(actor, 0, 1.977, -0.04);
  head.rotation.set(-0.07, Math.sin(phase) * 0.06, -0.043 * Math.sin(phase));
  orb(head, skin, 0, -0.022, 0, 0.54, 0.53, 0.54);
  orb(head, hair, 0, 0.01, 0.116, 0.59, 0.56, 0.542);
  if (captain) {
    const tie = node(head, 0.35, -0.053, 0.47);
    tie.rotation.z = 0.53 + 0.37 * Math.sin(phase);
    orb(tie, orange, 0, 0, 0, 0.182, 0.18, 0.17);
    orb(tie, hair, 0, -0.274, 0.064, 0.203, 0.33, 0.186);
    strut(tie, hair, [0, -0.4, 0.13], [-0.09, -0.64, 0.21], 0.171, 0.045);
  }
  strut(head, brown, [0, 0.155, 0], [0, 0.218, 0], 0.798, 0.858);
  strut(head, khaki, [0, 0.203, 0], [0, 0.286, 0], 0.856, 0.827);
  strut(head, leaf, [0, 0.27, 0], [0, 0.463, 0], 0.612, 0.552);
  strut(head, khaki, [0, 0.463, 0], [0, 0.71, 0], 0.552, 0.458);
  orb(head, khaki, 0, 0.698, 0, 0.458, 0.083, 0.461);
  if (captain) orb(head, orange, 0.57, 0.367, 0.071, 0.086, 0.22, 0.126).rotation.z = -0.49;
}
function crook(scene, type, t) {
  const body = node(scene, 0, 0.109 + 0.061 * Math.sin(t * 2), 0);
  body.rotation.x = 0.116;
  const cloth = [red, 0xff8121, 0x8040b5, 0x2364d1][type];
  const vest = [0x57332d, 0xa6511d, 0x43295e, 0x423e55][type];
  box(body, vest, 0, 1.146, 0, 0.92, 0.861, 0.651, 0.21);
  box(body, 0x2d211f, 0, 0.863, 0.044, 0.945, 0.17, 0.725, 0.03);
  box(body, gold, 0, 0.87, 0.433, 0.21, 0.148, 0.069, 0.02);
  strut(body, khaki, [-0.361, 0.904, 0.372], [0.374, 1.427, 0.378], 0.064);
  for (const s of side) {
    const theta = t + (s * Math.PI) / 2;
    const thigh = node(body, s * 0.219, 0.78, 0);
    thigh.rotation.x = 0.78 * Math.sin(theta);
    strut(thigh, navy, [0, 0.06, 0], [0, -0.38, 0], 0.199, 0.177);
    const shin = node(thigh, 0, -0.337, 0);
    shin.rotation.x = 0.684 * (1 - Math.cos(theta));
    box(shin, brown, 0, -0.17, 0, 0.33, 0.339, 0.35, 0.11);
    box(shin, dark, 0, -0.343, 0.029, 0.363, 0.232, 0.487, 0.064);
    const arm = node(body, s * 0.494, 1.441, 0);
    arm.rotation.x = type === 2 ? -0.5 : Math.sin(theta) * 0.93;
    arm.rotation.z = s * (0.18 + 0.03 * Math.sin(t));
    orb(arm, cloth, 0, 0, 0, 0.237, 0.23, 0.217);
    strut(arm, skin, [0, 0, 0], [0, -0.417, 0.087], 0.16);
    orb(arm, brown, 0, -0.44, 0.19, 0.174, 0.198, 0.189);
    if (type === 1 && s === 1) {
      strut(arm, khaki, [0, -0.5, 0], [0, 0.495, 0.63], 0.044);
      const net = mesh(arm, new T.TorusGeometry(0.357, 0.047, 6, 18), khaki, 0, 0.716, 0.72);
      net.rotation.y = 0.22;
      for (const offset of [-0.13, 0.045, 0.195])
        strut(arm, white, [-0.278, 0.716 + offset, 0.72], [0.278, 0.716 + offset, 0.72], 0.016);
    }
  }
  const face = node(body, 0, 1.952, 0.087);
  face.rotation.y = 0.108 * Math.cos(t);
  orb(face, skin, 0, 0.025, 0, 0.652, 0.65, 0.662);
  orb(face, hair, 0, 0.137, -0.039, 0.69, 0.645, 0.65);
  orb(face, cloth, 0, 0.385, 0.032, 0.724, 0.484, 0.72);
  box(face, cloth, 0, 0.314, 0.429, 1.318, 0.285, 0.652, 0.124);
  box(face, dark, 0, -0.221, 0.406, 1.305, 0.41, 0.652, 0.198);
  for (const s of side) {
    orb(face, skin, s * 0.621, 0, 0.072, 0.126, 0.141, 0.108);
    orb(face, white, s * 0.229, 0.056, 0.641, 0.202, 0.138, 0.068);
    orb(face, hair, s * 0.197, 0.045, 0.708, 0.091, 0.105, 0.042);
    box(face, hair, s * 0.247, 0.19, 0.712, 0.452, 0.094, 0.078).rotation.z = s * 0.365;
    box(face, cloth, s * 0.29, -0.195, 0.734, 0.103, 0.172, 0.04, 0.015).rotation.z = 0.27;
    const tail = node(face, -0.589, 0.27, 0);
    tail.rotation.z = s * 0.41 + Math.sin(t) * 0.123;
    box(tail, cloth, -0.284, 0, -0.204, 0.633, 0.163, 0.154).rotation.y = -0.345;
  }
  if (type === 2) {
    const shield = node(body, 0, 0.884, 0.697);
    box(shield, navy, 0, 0, 0, 1.332, 1.1, 0.318, 0.167);
    box(shield, cloth, 0, 0, 0.063, 1.225, 0.987, 0.302, 0.089);
    for (const s of side)
      box(shield, gold, s * 0.161, 0, 0.231, 0.49, 0.153, 0.06, 0.02).rotation.z = s * 0.624;
  }
}
function truck(scene, type, t) {
  const shell = [0xd83d28, 0x6636af, 0xf68813][type];
  const chassis = node(scene, 0, 0.126 + 0.051 * Math.sin(2 * t), -0.32);
  box(chassis, 0x241a22, 0, 0.63, 0, 3.78, 0.84, 3.83, 0.25);
  box(chassis, shell, 0, 1.11, 0, 3.894, 0.996, 3.97, 0.192);
  for (const s of side) {
    for (const z of [-1.26, 1.08]) {
      const wheel = node(chassis, s * 1.82, 0.58, z);
      wheel.rotation.x = t;
      strut(wheel, dark, [-0.32, 0, 0], [0.32, 0, 0], 0.701);
      strut(wheel, steel, [0.31 * s, 0, 0], [0.352 * s, 0, 0], 0.423);
      strut(wheel, gold, [0.35 * s, 0, 0], [0.372 * s, 0, 0], 0.224);
      for (let i = 0; i < 10; i++) {
        const angle = (i * tau) / 10;
        box(
          wheel,
          0x343342,
          0,
          0.702 * Math.sin(angle),
          0.702 * Math.cos(angle),
          0.708,
          0.246,
          0.096,
          0.04,
        ).rotation.x = -angle;
      }
    }
    box(chassis, navy, s * 1.264, 0.939, 1.973, 1.17, 0.583, 0.245, 0.102);
    box(chassis, yellow, s * 1.264, 0.955, 2.124, 0.838, 0.302, 0.117, 0.05, true);
    box(chassis, steel, s * 1.93, 1.89, 0.762, 0.142, 1.03, 0.127);
    box(chassis, dark, s * 2.128, 2.311, 0.751, 0.498, 0.457, 0.329);
    box(chassis, red, s * 1.776, 1.78, 0.851, 0.27, 0.231, 0.285, 0.06, true);
  }
  box(chassis, steel, 0, 0.472, 2.078, 4.069, 0.39, 0.407, 0.13);
  box(chassis, dark, 0, 1.041, 2.012, 1.528, 0.856, 0.226, 0.091);
  for (let n = -2; n <= 2; n++) box(chassis, steel, n * 0.296, 1.01, 2.11, 0.089, 0.757, 0.101);
  box(chassis, shell, 0, 1.6, 0.985, 3.051, 0.394, 1.847, 0.13);
  for (const x of [-0.45, 0.45]) box(chassis, navy, x, 1.75, 1.1, 0.254, 0.106, 1.499);
  const driver = node(chassis, 0.15, 1.091, 0.021);
  driver.scale.setScalar(0.921);
  crook(driver, type, 0);
  const load = node(chassis, 0, 2.273, -1.35);
  for (let j = -3; j <= 3; j++)
    strut(load, gold, [j * 0.563, -0.71, -0.11], [j * 0.563, 1.197, -0.11], 0.053);
  box(load, brown, 0, 1.216, -0.111, 3.661, 0.171, 0.773);
  for (const s of side) {
    const cannon = node(chassis, s * 1.425, 2.461, -0.57);
    cannon.rotation.x = type === 1 ? -0.53 : -0.25;
    strut(cannon, dark, [0, 0, -0.78], [0, 0, 0.938], 0.368, 0.46);
    strut(cannon, shell, [0, 0, 0.885], [0, 0, 1.223], 0.506, 0.506);
    strut(cannon, yellow, [0, 0, 1.199], [0, 0, 1.267], 0.331, 0.318, true);
    if (type === 2) {
      strut(cannon, gold, [s * 0.807, 0, -0.698], [s * 0.807, 0, 0.729], 0.289);
      strut(cannon, dark, [s * 0.807, 0, 0.721], [s * 0.807, 0, 0.775], 0.184);
    }
  }
}

// Local axes point along the bridge (-Z). Shoulders drive the stroke, elbows
// lag behind it and the primaries fold back and fan out on each downstroke.
const charcoal = 0x161929,
  slate = 0x627391;
const birdPlumage = [
  [0x213d53, 0x96adc7, 0x718799, white, 0x1b2d3b, 0x19364b],
  [0x996452, 0x865245, 0x59332d, white, charcoal, charcoal],
  [0x252936, 0x272936, 0x1e243b, 0x232433, charcoal, yellow],
  [0x02d4e1, 0x148ac8, 0x14519b, orange, 0x126aab, charcoal],
  [charcoal, charcoal, 0x252734, white, red, slate],
  [0x845139, 0xad7657, 0x573123, khaki, 0xbb9471, 0xe4ac68],
  [white, white, 0xc1dfee, white, white, gold],
  [0xee9954, 0xffb675, 0x232236, 0xef945f, 0xf3a460, charcoal],
  [charcoal, 0x166388, 0x0e345c, white, charcoal, charcoal],
  [0x16386d, 0x204581, 0x17253b, 0xee633e, 0x152546, charcoal],
  [0x829647, 0x86a947, 0x495727, white, 0xffffff, charcoal],
  [0xd6e3f6, 0xb5c4d6, 0x273046, white, white, charcoal],
];
function flight(scene, id, t) {
  const [back, wing, tip, neck, cap, bill] = birdPlumage[id];
  const wader = id === 0 || id === 6,
    owl = id === 5,
    swift = id === 9;
  const root = node(scene, 0, 0.105 * Math.sin(t - 1), 0);
  root.rotation.x = 0.058 * Math.cos(t);
  root.rotation.z = 0.044 * Math.cos(t);
  const len = wader ? 0.73 : 0.62;
  const headZ = -(wader ? 0.84 : owl ? 0.44 : 0.625);
  orb(root, neck, 0, -0.04, 0, owl ? 0.436 : 0.327, 0.321, len);
  orb(root, back, 0, 0.095, 0.112, owl ? 0.417 : 0.31, 0.296, len * 0.865);
  if (wader) {
    orb(root, white, 0, 0.12, -0.52, 0.25, 0.29, 0.43);
    for (const s of side) {
      strut(root, id === 6 ? dark : gold, [s * 0.12, -0.1, 0.336], [s * 0.105, -0.1, 1.09], 0.037);
      strut(root, id === 6 ? dark : gold, [s * 0.105, -0.1, 1.09], [s * 0.135, -0.03, 1.229], 0.04, 0.012);
    }
  }
  const head = node(root, 0, 0.187, headZ);
  if (owl) head.scale.setScalar(1.56);
  orb(head, neck, 0, 0, 0, 0.296, 0.272, 0.329);
  orb(head, cap, 0, 0.117, 0.015, 0.277, 0.227, 0.323);
  strut(
    head,
    bill,
    [0, 0.03, -0.215],
    [0, -0.026, -(wader || id === 3 || id === 7 ? 0.96 : id === 4 ? 0.73 : 0.49)],
    0.097,
    0.013,
  );
  if (id === 1 || id === 2) {
    const end = id === 1 ? 0.677 : 0.506;
    strut(head, cap, [0, 0.207, -0.072], [0, end, id === 1 ? 0.17 : -0.225], 0.144, 0.019);
    strut(head, cap, [0.013, 0.22, -0.192], [0.065, end - 0.067, id === 1 ? 0.047 : -0.305], 0.099, 0.009);
  }
  if (id === 7)
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.38;
      const pt = [0.42 * Math.sin(a), 0.55 + 0.09 * Math.cos(a), 0.46 * Math.cos(a)];
      strut(head, 0xf58a33, [0, 0.2, 0], pt, 0.043, 0.099);
      orb(head, charcoal, ...pt, 0.079, 0.111, 0.097);
    }
  if (id === 10) orb(head, dark, 0, 0.104, -0.144, 0.303, 0.221, 0.182);
  for (const s of side) {
    if (id === 0) strut(head, white, [0.033 * s, 0.246, 0.15], [0.12 * s, 0.212, 0.912], 0.025, 0.008);
    if (owl) strut(head, 0x6e4434, [0.18 * s, 0.161, 0.07], [0.286 * s, 0.486, 0.089], 0.094, 0.009);
    if (id === 1 || id === 3 || id === 10)
      orb(head, id === 1 ? red : white, s * 0.27, 0.1, 0.09, 0.055, 0.099, 0.121);
    orb(head, id === 0 || id === 11 ? red : gold, s * 0.208, 0.108, -0.19, 0.061, 0.078, 0.061);
    orb(head, dark, s * 0.225, 0.12, -0.201, 0.042, 0.053, 0.049);
    const tail = swift ? 1.34 : id === 8 ? 1.24 : wader ? 0.57 : id === 3 ? 0.377 : 0.847;
    const rectrice = orb(
      root,
      id === 8 ? 0x164572 : id === 1 ? 0x60322a : tip,
      0.115 * s,
      0,
      len * 0.71 + 0.26 * tail,
      swift ? 0.097 : 0.151,
      0.111,
      tail * 0.63,
    );
    rectrice.rotation.y = s * (swift ? 0.42 : 0.134);
    if (id === 1) orb(root, red, 0.081 * s, 0.12, 0.615, 0.085, 0.072, 0.165);
    const arm = node(root, 0.232 * s, 0.079, -0.18);
    arm.rotation.z = s * (0.14 + 0.717 * Math.sin(t));
    arm.rotation.y = s * (0.073 - 0.145 * Math.cos(t));
    orb(arm, id === 11 ? charcoal : wing, s * 0.337, 0, 0.101, 0.562, 0.127, wader || owl ? 0.477 : 0.36);
    for (let i = 0; i < 6; i++) {
      const feather = orb(
        arm,
        wing,
        s * (0.15 + 0.102 * i),
        -0.032,
        0.263,
        0.121,
        0.094,
        swift ? 0.28 : 0.412,
      );
      feather.rotation.y = s * (-0.29 + 0.048 * i);
    }
    const hand = node(arm, s * 0.74, 0, -0.062);
    hand.rotation.z = s * (-0.196 + 0.646 * Math.sin(t - 1.039));
    hand.rotation.y = s * (-0.24 - 0.224 * Math.sin(t - 1.13));
    const primary = swift || wader ? 1.36 : 1.172;
    for (let i = 0; i < 8; i++) {
      const a = (i - 2) * 0.217,
        length = primary * (1 - 0.012 * (i - 2) ** 2);
      const blade = node(hand, 0, -0.02 + 0.008 * i, (i - 2) * 0.059);
      blade.rotation.y = -s * a;
      orb(blade, tip, s * length * 0.442, 0, 0, length * 0.594, 0.062, 0.102);
      if ([2, 4, 7, 8].includes(id)) {
        orb(blade, white, s * length * 0.376, 0.021, 0, length * (id === 4 ? 0.114 : 0.2), 0.054, 0.089);
        if (id === 7 || id === 4)
          orb(blade, white, s * length * 0.745, 0.018, 0, length * 0.069, 0.041, 0.061);
      }
    }
    orb(hand, wing, 0.157 * s, 0.05, 0.066, 0.414, 0.094, 0.29);
  }
}

function profile(scene, id, t) {
  // Smaller wing excursion and a rounder silhouette make the safe part of
  // the body easy to track at speed. The tail, head and both wing joints move.
  const long = id === 0;
  const [back, wing, tip, neck, cap, bill] = birdPlumage[id];
  const body = node(scene, 0, 0.026 * Math.sin(t - 0.73), 0.06);
  body.rotation.x = 0.046 * Math.sin(t + 0.11);
  orb(body, neck, 0, -0.05, 0, 0.512, 0.552, 0.84);
  orb(body, back, 0, 0.124, 0.092, 0.53, 0.46, 0.79);
  const head = node(body, 0, 0.25, -0.52);
  head.rotation.x = 0.089 * Math.sin(t - 0.8);
  orb(head, neck, 0, 0.033, 0, 0.493, 0.516, 0.513);
  orb(head, cap, 0, 0.22, -0.014, 0.491, 0.438, 0.544);
  const nose = node(head, 0, 0.078, -0.417);
  strut(nose, bill, [0, 0, 0], [0, -0.02, long ? -0.632 : -0.448], 0.17, 0.022);
  strut(nose, bill, [0, -0.082, 0], [0, -0.146, long ? -0.475 : -0.334], 0.103, 0.006);
  if (id === 1) {
    for (let i = -1; i <= 1; i++)
      strut(head, cap, [i * 0.09, 0.253, 0], [i * 0.063, 0.934 - 0.09 * Math.abs(i), 0.295], 0.188, 0.031);
    orb(head, charcoal, 0, -0.152, 0.216, 0.493, 0.174, 0.286);
  }
  if (id === 2) {
    for (let i = -1; i <= 1; i++) {
      const w = i * 0.092;
      strut(head, cap, [w, 0.344, -0.274], [w, 0.59, -0.51], 0.12, 0.072);
      strut(head, cap, [w, 0.558, -0.47], [w, 0.71, -0.354], 0.073, 0.022);
    }
  }
  const tail = node(body, 0, 0.032, 0.491);
  tail.rotation.x = 0.116 + 0.154 * Math.sin(t + 1.36);
  for (const i of [-1, 0, 1]) {
    const a = orb(tail, tip, 0.127 * i, 0, 0.37, 0.166, 0.101, long ? 0.405 : 0.602);
    a.rotation.y = 0.158 * i;
  }
  for (const s of side) {
    if (long) {
      strut(head, white, [0.105 * s, 0.543, 0.234], [0.26 * s, 0.396, 0.995], 0.049, 0.013);
      strut(body, 0xfcaa32, [s * 0.21, -0.213, 0.223], [s * 0.208, -0.215, 1.048], 0.045);
      strut(body, gold, [s * 0.21, -0.218, 1], [s * 0.219, -0.178, 1.217], 0.056, 0.016);
    } else {
      orb(body, id === 1 ? red : tip, s * 0.077, -0.129, 0.726, 0.143, 0.12, 0.235);
      strut(body, id === 1 ? dark : gold, [s * 0.203, -0.372, 0.268], [s * 0.213, -0.45, 0.519], 0.045);
      strut(
        body,
        id === 1 ? dark : gold,
        [s * 0.206, -0.447, 0.521],
        [s * 0.25, -0.421, 0.623],
        0.046,
        0.029,
      );
    }
    if (id === 1) {
      orb(head, white, s * 0.397, 0.048, 0.032, 0.15, 0.217, 0.272);
      orb(head, red, s * 0.449, 0.183, 0.092, 0.11, 0.117, 0.16);
    }
    orb(head, id === 0 ? red : gold, s * 0.412, 0.231, -0.218, 0.137, 0.166, 0.16);
    orb(head, 0x100e18, s * 0.473, 0.231, -0.223, 0.117, 0.142, 0.135);
    orb(head, white, s * 0.558, 0.283, -0.283, 0.046, 0.047, 0.049, true);
    const arm = node(body, 0.366 * s, 0.103, 0.018);
    arm.rotation.z = s * (0.21 + 0.954 * Math.sin(t));
    arm.rotation.y = -s * (0.553 + 0.072 * Math.cos(t));
    orb(arm, wing, 0.337 * s, 0, 0.021, 0.542, 0.162, 0.426);
    const hand = node(arm, 0.667 * s, 0, 0.03);
    hand.rotation.z = s * (-0.071 + 0.722 * Math.sin(t - 1.36));
    hand.rotation.y = -s * (0.28 + 0.16 * Math.sin(t - 0.62));
    for (let i = 0; i < 6; i++) {
      const root = node(hand, 0.034 * s, 0, (i - 2.5) * 0.113);
      root.rotation.y = -s * (i - 2.6) * 0.204;
      const len = 0.958 - 0.03 * (i - 2.5) ** 2;
      orb(root, tip, s * len * 0.32, 0, 0, len * 0.638, 0.089, 0.147);
      if (id === 2) orb(root, white, s * len * 0.316, 0.015, 0, 0.188, 0.093, 0.129);
    }
    orb(hand, wing, 0.012 * s, 0.046, 0.042, 0.293, 0.115, 0.359);
  }
}
export function atlas(birds = false) {
  const sideView = birds === 'side';
  const cell = sideView ? 196 : birds ? 128 : 192,
    n = sideView ? 14 : 10,
    rows = sideView ? 3 : birds ? 12 : 9;
  const canvas = document.createElement('canvas');
  canvas.width = n * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d');
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(cell * 2, cell * 2);
  gl.setClearColor(0x000000, 0);
  for (let row = 0; row < rows; row++)
    for (let frame = 0; frame < n; frame++) {
      const scene = new T.Scene();
      const rad = sideView ? 1.902 : birds ? 2.512 : row > 5 ? 3.3 : row < 2 ? 1.7 : 1.72;
      const cam = new T.OrthographicCamera(-rad, rad, rad, -rad, 0.01, 90);
      const y = birds ? 0 : row > 5 ? 1.8 : row < 2 ? 1.437 : 1.28;
      if (sideView) cam.position.set(14, 2.76, -2.26);
      else cam.position.set(0.055, (birds ? 15 : 6.57) + y, 11);
      cam.lookAt(0, y, 0);
      scene.add(new T.HemisphereLight(0xeaf7ff, 0xb293db, 1.26));
      for (const [x, h, z, col, power] of [
        [-5, 9, 3.4, 0xffecd3, 2.73],
        [5, 4, -6, 0x91dfff, 3.39],
        [0, 2, 8, 0xffe8ed, 0.57],
      ]) {
        const l = new T.DirectionalLight(col, power);
        l.position.set(x, h, z);
        scene.add(l);
      }
      const theta = (tau * frame) / n;
      if (sideView) profile(scene, row, theta);
      else if (birds) flight(scene, row, theta);
      else if (row < 2) ranger(scene, row === 0, theta);
      else if (row < 6) crook(scene, row - 2, theta);
      else truck(scene, row - 6, theta);
      gl.render(scene, cam);
      ctx.drawImage(gl.domElement, frame * cell, row * cell, cell, cell);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
  gl.dispose();
  return canvas.toDataURL();
}
