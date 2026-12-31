/* Robi, the animated character, and the four places. Loaded after scene.js. */
(() => {
const {S, cam, R, mesh, group, col} = House.kit;

/* ---------- places ---------- */
const scenery = group(0, 0, 0);
const cone = (r, h, c, x, y, z, p) => mesh(new THREE.ConeGeometry(r, h, 8), c, x, y, z, p);
const cyl = (r, h, c, x, y, z, p) => mesh(new THREE.CylinderGeometry(r, r, h, 10), c, x, y, z, p);
const ball = (r, c, x, y, z, p) => mesh(new THREE.SphereGeometry(r, 10, 8), c, x, y, z, p);
const tree = (x, z, leaf) => { cyl(.18, .9, 0x7a4a2b, x, .35, z, scenery); ball(.75, leaf, x, 1.4, z, scenery); };
const pine = (x, z, leaf) => { cyl(.14, .6, 0x5c3a21, x, .2, z, scenery); [0, 1, 2].forEach(i => cone(.9 - i * .2, .9, leaf, x, .9 + i * .5, z, scenery)); };
const cactus = (x, z) => { cyl(.22, 1.6, 0x2f9e44, x, .7, z, scenery); cyl(.13, .7, 0x2f9e44, x + .42, 1.05, z, scenery); cyl(.13, .3, 0x2f9e44, x + .3, .72, z, scenery).rotation.z = 1.57; };
/* spots around the room, visible from the camera */
const SPOTS = [[-6.2, -3], [-6.6, 0], [-6.4, 3], [6, -3.5], [6.6, -.5], [6.8, 2.5], [-6, -5.5], [6, -6], [-3, -6], [3.8, -6]];
const PLACES = {
  village: {sky: 0xbfe7ff, ground: 0x86c96b, decor: (x, z) => tree(x, z, 0x2f9e44)},
  snow: {sky: 0xcfd8e6, ground: 0xf4f8ff, decor: (x, z) => pine(x, z, 0x2b6e5f), bits: {color: 0xffffff, size: .09, speed: -.8}},
  desert: {sky: 0xffd8a0, ground: 0xe9c46a, decor: cactus},
  forest: {sky: 0x17213f, ground: 0x2d5a3d, decor: (x, z) => pine(x, z, 0x1b4332), bits: {color: 0xffec6e, size: .12, speed: .25}},
};
let points = null, fall = 0;
function setPlace(name) {
  const p = PLACES[name];
  while (scenery.children.length) scenery.remove(scenery.children[0]);
  S.background = col(p.sky);
  House.ground.material.color.copy(col(p.ground));
  SPOTS.forEach(([x, z]) => p.decor(x, z));
  fall = p.bits ? p.bits.speed : 0;
  if (p.bits) {
    const pos = [];
    for (let i = 0; i < 350; i++) pos.push(Math.random() * 16 - 8, Math.random() * 6, Math.random() * 14 - 7);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    points = new THREE.Points(g, new THREE.PointsMaterial({color: col(p.bits.color), size: p.bits.size}));
    scenery.add(points);
  } else points = null;
}

/* ---------- walking: breadth-first search on a small grid ---------- */
const STEP = .35, X0 = -4.0, Z0 = -2.8, NX = 24, NZ = 18;
const BLOCKS = [[-3.0, -.3, -1.1, 1.5], [-4.5, -3.4, -.9, 1.3], [3.4, 4.5, -1.0, -.2], [-4.2, -3.4, -2.7, -1.9], [3.4, 4.5, 2.0, 2.8]];
const free = (x, z) => x >= X0 && x <= 4.1 && z >= Z0 && z <= 3.2 && !BLOCKS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
function path(from, to) {
  const cell = v => [Math.round((v.x - X0) / STEP), Math.round((v.z - Z0) / STEP)];
  const at = ([i, j]) => new THREE.Vector3(X0 + i * STEP, 0, Z0 + j * STEP);
  const start = cell(from), goal = cell(to), prev = new Map([[start.join(), null]]), queue = [start];
  while (queue.length) {
    const c = queue.shift();
    if (c.join() === goal.join()) {
      const out = [];
      for (let k = c; k; k = prev.get(k.join())) out.unshift(at(k));
      out.shift(); return out;
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const n = [c[0] + di, c[1] + dj], v = at(n);
      if (n[0] < 0 || n[1] < 0 || n[0] > NX || n[1] > NZ || prev.has(n.join()) || !free(v.x, v.z)) continue;
      prev.set(n.join(), c); queue.push(n);
    }
  }
  return [];
}

/* ---------- Robi (CC0 model "RobotExpressive") ---------- */
const hero = group(1.2, 0, 1.2);
const stand = group(0, 0, 0, hero);  // simple shape if the model is missing
cyl(.25, .7, 0xffb703, 0, .5, 0, stand); ball(.24, 0xffd166, 0, 1.08, 0, stand);
let mixer = null, actions = {}, current = null, gesture = null;
let route = [], speed = 2, face = null, arrived = null, queued = [], home = {};
function play(name, once) {
  const a = actions[name];
  if (!a || (a === current && !once)) return;
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = true;
  a.fadeIn(.2); if (current && current !== a) current.fadeOut(.2);
  a.play(); current = a;
}
const NAMES = {
  Idle: [/^idle(_loop)?$/, /idle_foldarms/, /idle/],
  Walking: [/^walk(_loop)?$/, /walk_formal/, /walk_carry/, /walk/],
  Running: [/sprint/, /jog/, /run/, /walk_carry/, /walk/],
  Wave: [/wave/, /^yes$/],
  Jump: [/ninjajump_start/, /jump/],
  Dance: [/dance/, /^yes$/],
  Sitting: [/sit/, /^idle/],
  Death: [/death/, /knockback/],
  No: [/idle_no/, /^no$/],
  ThumbsUp: [/thumbs/, /^yes$/],
  Punch: [/punch/, /melee_hook$/, /chest_open/],
};
if (THREE.GLTFLoader) new THREE.GLTFLoader().load('/static/models/character.glb', g => {
  const m = g.scene;
  const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
  m.scale.multiplyScalar(1.6 / size.y);
  m.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  hero.remove(stand); hero.add(m);
  mixer = new THREE.AnimationMixer(m);
  const clips = g.animations.map(c => [c.name.split('|').pop().toLowerCase(), c])
    .filter(([n]) => !n.endsWith('_rm'));
  for (const [key, patterns] of Object.entries(NAMES)) {
    for (const re of patterns) {
      const found = clips.find(([n]) => re.test(n));
      if (found) { actions[key] = mixer.clipAction(found[1]); break; }
    }
  }
  console.log(clips.map(([n]) => n));
    // بدل الرقص: حلقة من حركات القتال
  const combo = [/push/, /melee_hook$/, /sword_regular_a$/, /sword_regular_b$/, /sword_regular_c$/]
    .map(re => clips.find(([n]) => re.test(n)))
    .filter(Boolean)
    .map(([, c]) => mixer.clipAction(c));
  if (combo.length) {
    let i = 0;
    actions.Dance = combo[0];
    setInterval(() => {
      if (current === actions.Dance) actions.Dance = combo[++i % combo.length];
    }, 1100);
  }
  mixer.addEventListener('finished', () => { if (gesture !== 'Death') gesture = null; });
  play('Idle');
});

/* Where Robi stands to use each object, and what it looks at */
const USE = {DOOR: [[-2.95, -2.45], [-2.95, -3.5]], WINDOW: [[.2, -2.45], [.2, -3.5]], LIGHT: [[-2.95, -2.1], [-3.8, -2.3]],
  FAN: [[2.6, -1.4], [2.6, -2.35]], ALARM: [[-1.6, -2.45], [-1.6, -3.5]], TV: [[-2.95, -1.4], [-3.95, .2]],
  MUSIC: [[2.9, -.7], [3.8, -.6]], HEATER: [[2.4, -2.45], [2.4, -3.2]]};
function go(x, z, {run = false, look = null, done = null} = {}) {
  if (arrived) arrived();  // never lose a pending change
  gesture = null; queued = [];
  route = path(hero.position, new THREE.Vector3(x, 0, z));
  speed = run ? 4 : 2.2; face = look; arrived = done;
}
const turn = (angle, dt) => { const d = Math.atan2(Math.sin(angle - hero.rotation.y), Math.cos(angle - hero.rotation.y)); hero.rotation.y += d * Math.min(1, dt * 10); };
const keys = {};
const DIRS = {ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]};
addEventListener('keydown', e => { if (DIRS[e.code] && e.target.tagName !== 'SELECT') { keys[e.code] = true; e.preventDefault(); } });
addEventListener('keyup', e => delete keys[e.code]);
addEventListener('blur', () => Object.keys(keys).forEach(k => delete keys[k]));
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
R.domElement.addEventListener('pointerdown', e => {
  const r = R.domElement.getBoundingClientRect(), p = new THREE.Vector3();
  ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, cam);
  if (ray.ray.intersectPlane(floor, p) && free(p.x, p.z)) go(p.x, p.z);
});

House.onFrame(dt => {
  if (mixer) mixer.update(dt);
  if (points) {
    const a = points.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) + fall * dt;
      if (y < 0) y = 6; if (y > 6) y = 0;
      a.setY(i, y);
    }
    a.needsUpdate = true;
  }
  let dx = 0, dz = 0;
  Object.keys(keys).forEach(k => { dx += DIRS[k][0]; dz += DIRS[k][1]; });
  if (dx || dz) {
    if (arrived) { const f = arrived; arrived = null; f(); }
    route = []; gesture = null; queued = [];
    const n = Math.hypot(dx, dz), x = hero.position.x + dx / n * 2.4 * dt, z = hero.position.z + dz / n * 2.4 * dt;
    if (free(x, z)) hero.position.set(x, 0, z);
    turn(Math.atan2(dx, dz), dt); play('Walking');
  } else if (route.length) {
    const d = route[0].clone().sub(hero.position), dist = d.length(), step = speed * dt;
    if (dist <= step) { hero.position.copy(route[0]); route.shift(); } else hero.position.addScaledVector(d, step / dist);
    if (dist > .001) turn(Math.atan2(d.x, d.z), dt);
    play(speed > 3 ? 'Running' : 'Walking');
  } else {
    if (face) turn(Math.atan2(face[0] - hero.position.x, face[1] - hero.position.z), dt);
    if (arrived) { const f = arrived; arrived = null; f(); }
    if (!gesture && queued.length) { gesture = queued.shift(); play(gesture, true); }
    if (!gesture) {
      const nearTV = Math.hypot(hero.position.x - USE.TV[0][0], hero.position.z - USE.TV[0][1]) < .5;
      play(home.MUSIC ? 'Dance' : home.TV && nearTV ? 'Sitting' : 'Idle');
    }
    if (!mixer) gesture = null;
  }
});

window.Hero = {
  setPlace,
  state: h => home = h,
  /* walk to an object, use it, then call done() so the house changes */
  use(device, done) {
    const [[x, z], look] = USE[device];
    go(x, z, {run: true, look, done});
    if (device !== 'MUSIC' && device !== 'TV') queued.push('Punch');
  },
  gesture(name) { if (name === 'Death') { queued = []; route = []; gesture = null; } queued.push(name); },
  revive() { gesture = null; queued = []; },
  lap() { go(-3.6, 2.6, {run: true}); route = route.concat(path(new THREE.Vector3(-3.6, 0, 2.6), new THREE.Vector3(3.2, 0, 2.6))); },
  sit() { go(...USE.TV[0], {look: USE.TV[1], done: () => queued.push('Sitting')}); },
  come() { go(1.2, 2.2, {run: true, look: [6, 10]}); queued.push('Wave'); },
};
setPlace('village');
})();
