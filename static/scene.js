/* 3D house. window.House.set(state) receives the state sent by Flask. */
(() => {
const box = document.getElementById('scene');
const R = new THREE.WebGLRenderer({antialias: true});
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.outputEncoding = THREE.sRGBEncoding;
box.appendChild(R.domElement);
const S = new THREE.Scene();
const col = c => new THREE.Color(c).convertSRGBToLinear();
S.background = col(0xbfe7ff);
const cam = new THREE.PerspectiveCamera(40, 1, .1, 100);
S.add(new THREE.HemisphereLight(0xffffff, 0x886655, .55));
const sun = new THREE.DirectionalLight(0xffffff, .35); sun.position.set(5, 9, 6); S.add(sun);

function mesh(geo, color, x, y, z, parent = S) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: col(color), roughness: .8}));
  m.position.set(x, y, z); parent.add(m); return m;
}
const B = (w, h, d, ...a) => mesh(new THREE.BoxGeometry(w, h, d), ...a);
const Ball = (r, ...a) => mesh(new THREE.SphereGeometry(r, 20, 14), ...a);
const Cyl = (r, h, ...a) => mesh(new THREE.CylinderGeometry(r, r, h, 20), ...a);
function group(x, y, z, parent = S) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

/* Room: floor, grass, back wall (with door and window openings), left wall */
const ground = B(16, .1, 14, 0x86c96b, 0, -.2, 0);
B(9, .2, 7, 0xd9a066, 0, -.1, 0);
const WALL = 0xffd9a8;
B(.9, 3.8, .2, WALL, -4.05, 1.9, -3.5);
B(1.3, 1.2, .2, WALL, -2.95, 3.2, -3.5);
B(1.4, 3.8, .2, WALL, -1.6, 1.9, -3.5);
B(2.2, 1.0, .2, WALL, .2, .5, -3.5);
B(2.2, 1.2, .2, WALL, .2, 3.2, -3.5);
B(3.2, 3.8, .2, WALL, 2.9, 1.9, -3.5);
B(.2, 3.8, 7, 0x9ad9c4, -4.5, 1.9, 0);
Ball(.45, 0xffd93d, 1.2, 3.4, -5.5);

/* Door (pivot on its left edge) and sliding window */
const door = group(-3.6, 0, -3.45);
B(1.3, 2.6, .12, 0xe4572e, .65, 1.3, 0, door);
Ball(.08, 0xffd93d, 1.1, 1.25, .12, door);
const sash = group(.2, 1.0, -3.45);
[[2.2, .1, 0, .05], [2.2, .1, 0, 1.55], [.1, 1.6, -1.05, .8], [.1, 1.6, 1.05, .8], [.07, 1.6, 0, .8]]
  .forEach(([w, h, x, y]) => B(w, h, .12, 0x3a6ea5, x, y, 0, sash));

/* Kenney / Poly Pizza models. A missing file keeps the simple shape. */
const loader = THREE.GLTFLoader ? new THREE.GLTFLoader() : null;
function prop(file, pos, {size, rot = 0, center = false, onLoad} = {}, fallback) {
  const holder = group(...pos);
  const simple = group(0, 0, 0, holder);
  fallback(simple);
  if (loader) loader.load(`/static/models/${file}`, gltf => {
    const m = gltf.scene;
    m.rotation.y = rot;
    let b = new THREE.Box3().setFromObject(m);
    const s = b.getSize(new THREE.Vector3());
    m.scale.multiplyScalar(size / Math.max(s.x, s.y, s.z));
    b = new THREE.Box3().setFromObject(m);
    const c = b.getCenter(new THREE.Vector3());
    m.position.set(-c.x, center ? -c.y : -b.min.y, -c.z);
    holder.remove(simple); holder.add(m);
    if (onLoad) onLoad(new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()));
  }, undefined, () => console.info(`static/models/${file} absent: simple shape used`));
  return holder;
}

/* Furniture */
prop('rugRound.glb', [-2.1, 0, .2], {size: 2.8}, g => Cyl(1.4, .04, 0xf06595, 0, .02, 0, g));
prop('loungeSofa.glb', [-.9, 0, .2], {size: 2.2, rot: -Math.PI / 2}, g => {
  B(.9, .5, 2.2, 0x4dabf7, 0, .3, 0, g); B(.25, 1, 2.2, 0x339af0, .4, .6, 0, g);
});
prop('tableCoffee.glb', [-2.3, 0, .2], {size: 1.1, rot: Math.PI / 2}, g => {
  B(.6, .08, 1.1, 0x8d5524, 0, .45, 0, g); B(.4, .45, .9, 0xa9713f, 0, .22, 0, g);
});
prop('pottedPlant.glb', [3.9, 0, 2.4], {size: 1.1}, g => {
  Cyl(.25, .4, 0xc0622f, 0, .2, 0, g); Ball(.42, 0x2f9e44, 0, .75, 0, g);
});
prop('cabinetTelevision.glb', [-3.95, 0, .2], {size: 2, rot: Math.PI / 2}, g => B(.7, .6, 2, 0x8d5524, 0, .3, 0, g));

/* TV: the screen plane lights up in front of the model */
const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({color: 0x222831}));
const tv = prop('televisionModern.glb', [-3.95, .62, .2], {size: 1.6, rot: Math.PI / 2, onLoad: s => {
  screen.scale.set(s.z * .86, s.y * .62, 1); screen.position.set(s.x / 2 + .01, s.y * .6, 0);
}}, g => B(.12, .95, 1.6, 0x222831, 0, .55, 0, g));
screen.rotation.y = Math.PI / 2; screen.scale.set(1.45, .8, 1); screen.position.set(.07, .55, 0); tv.add(screen);

/* Lamp */
prop('lampRoundFloor.glb', [-3.8, 0, -2.3], {size: 2.2}, g => {
  Cyl(.25, .06, 0x333333, 0, .03, 0, g); Cyl(.04, 1.8, 0x555555, 0, .9, 0, g);
});
const bulb = Ball(.27, 0xfff3bf, -3.8, 2.15, -2.3); bulb.material.transparent = true;
const lamp = new THREE.PointLight(0xffc766, 0, 9); lamp.position.set(-3.4, 2.4, -1.9); S.add(lamp);

/* Ceiling fan on a wall bracket */
B(.1, .1, 1.2, 0x495057, 2.6, 3.6, -2.95);
const fan = prop('ceilingFan.glb', [2.6, 3.25, -2.35], {size: 1.7, center: true}, g => {
  Cyl(.04, .4, 0x495057, 0, .2, 0, g); Cyl(.16, .14, 0x495057, 0, 0, 0, g);
  for (let i = 0; i < 4; i++) { const a = group(0, 0, 0, g); a.rotation.y = i * Math.PI / 2; B(.22, .04, .72, 0x15aabf, 0, 0, .48, a); }
});

/* Heater (Poly Pizza) */
const coils = [];
prop('radiator.glb', [2.4, 0, -3.15], {size: 1.3}, g => {
  for (let i = 0; i < 7; i++) coils.push(B(.13, .8, .2, 0xced4da, -.54 + i * .18, .55, 0, g));
});
const warmth = new THREE.PointLight(0xff6b1a, 0, 4); warmth.position.set(2.4, .8, -2.6); S.add(warmth);
const waves = [...Array(9)].map((_, i) => Ball(.05, 0xff922b, 1.9 + (i % 5) * .25, 1, -3.05));

/* Speaker and notes */
const speaker = prop('speaker.glb', [3.8, 0, -.6], {size: 1.2, rot: -Math.PI / 4}, g => {
  B(.55, 1.2, .55, 0x7048e8, 0, .6, 0, g); const c = Cyl(.18, .05, 0x222831, -.29, .7, 0, g); c.rotation.z = Math.PI / 2;
});

/* Alarm (Poly Pizza) */
prop('siren.glb', [-1.6, 2.75, -3.25], {size: .5, center: true}, g => Cyl(.24, .1, 0x495057, 0, -.15, 0, g));
const siren = Ball(.17, 0x8a2b22, -1.6, 2.85, -3.15);
const red = new THREE.PointLight(0xff2a1a, 0, 7); red.position.set(-1.6, 2.8, -2.6); S.add(red);

/* Emoji badges */
function emoji(text, bg) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); }
  x.font = '72px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
function sprite(map, x, y, z, s) {
  const p = new THREE.Sprite(new THREE.SpriteMaterial({map, depthTest: false}));
  p.position.set(x, y, z); p.scale.set(s, s, 1); S.add(p); return p;
}
const badges = Object.entries({DOOR: ['🚪', -2.95, 3.25, -3.3], WINDOW: ['🪟', .2, 3.3, -3.3], LIGHT: ['💡', -3.8, 2.85, -2.3],
  FAN: ['🌀', 2.6, 4.05, -2.35], ALARM: ['🚨', -1.6, 3.5, -3.2], TV: ['📺', -3.9, 2.05, .2], MUSIC: ['🎵', 3.8, 1.75, -.6],
  HEATER: ['🔥', 2.4, 1.75, -3.1]}).map(([key, [e, x, y, z]]) => {
  const off = emoji(e, '#ffffff'), on = emoji(e, '#69db7c');
  return {key, off, on, s: sprite(off, x, y, z, .55)};
});
const notes = ['🎵', '🎶', '🎵'].map(n => sprite(emoji(n), 3.8, 1.3, -.6, .45));

function size() {
  const w = box.clientWidth, h = box.clientHeight;
  R.setSize(w, h); cam.aspect = w / h;
  const k = Math.max(1, 1.35 / cam.aspect);
  cam.position.set(5.5 * k, 6.2 * k, 10 * k); cam.lookAt(-.3, 1.2, -.8); cam.updateProjectionMatrix();
}
addEventListener('resize', size); size();

let home = {}, speed = 0, last = performance.now();
const hooks = [];
window.House = {
  kit: {S, cam, R, mesh, group, col}, ground,
  onFrame: f => hooks.push(f),
  set: h => { home = {...h}; badges.forEach(b => b.s.material.map = h[b.key] ? b.on : b.off); if (window.Hero) Hero.state(home); },
};
R.setAnimationLoop(t => {
  const dt = Math.min((t - last) / 1000, .05) || 0; last = t;
  const k = Math.min(1, dt * 4), s = t / 1000;
  door.rotation.y += ((home.DOOR ? 1.6 : 0) - door.rotation.y) * k;
  sash.position.y += ((home.WINDOW ? 2.15 : 1.0) - sash.position.y) * k;
  lamp.intensity = home.LIGHT ? 1.3 : 0;
  bulb.material.emissive.copy(col(home.LIGHT ? 0xffc04d : 0x000000)); bulb.material.opacity = home.LIGHT ? 1 : .55;
  speed += ((home.FAN ? 12 : 0) - speed) * Math.min(1, dt * 2); fan.rotation.y += speed * dt;
  if (home.TV) screen.material.color.setHSL((s * .15) % 1, .75, .35); else screen.material.color.copy(col(0x222831));
  warmth.intensity = home.HEATER ? 1.2 : 0;
  coils.forEach(c => c.material.emissive.copy(col(home.HEATER ? 0xd9480f : 0x000000)));
  waves.forEach((w, i) => { const p = (s * .5 + i / 9) % 1; w.visible = !!home.HEATER; w.position.y = 1 + p; w.scale.setScalar(1 - p); });
  speaker.scale.y = home.MUSIC ? 1 + .06 * Math.abs(Math.sin(s * 8)) : 1;
  notes.forEach((n, i) => { const p = (s * .4 + i / 3) % 1; n.visible = !!home.MUSIC; n.position.set(3.8 + Math.sin(p * 6 + i) * .3, 1.4 + p * 1.5, -.6); });
  const blink = home.ALARM && Math.floor(t / 300) % 2;
  red.intensity = blink ? 2 : 0; siren.material.emissive.copy(col(blink ? 0xff2a1a : 0x000000));
  hooks.forEach(f => f(dt));
  R.render(S, cam);
});
})();
