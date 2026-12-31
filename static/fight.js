/* Fight mode: its own scene, arenas, two fighters, health bars, synthesized music. Loaded after game.js. */
(() => {
const {R, mesh, group, col} = House.kit;
const FIGHT = ['START_FIGHT', 'STOP_FIGHT', 'PUNCH', 'SWORD_ATTACK', 'BLOCK'];
const arena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 100);
arena.add(new THREE.HemisphereLight(0xffffff, 0x443344, .7));
const sun = new THREE.DirectionalLight(0xffffff, .7); sun.position.set(3, 8, 5); arena.add(sun);

function sky(top, bottom) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
const cyl = (a, b, h, c, x, y, z, p, n = 12) => mesh(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z, p);
const ARENAS = [
  {sky: ['#3b6fd4', '#ffd9a0'], floor: 0xd9b36c, stone: 0xc9a27a, decor: (x, z, p) => { cyl(.35, .4, 3, 0xe8d3b0, x, 1.5, z, p); cyl(.55, .4, .3, 0xc9a27a, x, 3.1, z, p); }},
  {sky: ['#0d0b1f', '#4a2350'], floor: 0x55505e, stone: 0x3d3947, decor: (x, z, p) => { cyl(.5, .55, 2.6, 0x4b4658, x, 1.3, z, p, 6); cyl(0, .22, .6, 0xff8c1a, x, 2.95, z, p).material.emissive.setHex(0xaa3300); }},
  {sky: ['#08203a', '#2f7d6d'], floor: 0x3f7d46, stone: 0x6b4a2f, decor: (x, z, p) => { cyl(.2, .25, 1, 0x5c3a21, x, .5, z, p); cyl(0, 1.1, 2.6, 0x1f5c38, x, 2.2, z, p, 8); }},
];
const sets = ARENAS.map(a => {
  const g = group(0, 0, 0, arena); g.visible = false;
  cyl(5.5, 5.8, .4, a.floor, 0, -.2, 0, g, 48); cyl(9, 9, .2, a.stone, 0, -.5, 0, g, 48);
  for (let i = 0; i < 9; i++) { const t = Math.PI * (.95 + i * .1375); a.decor(Math.cos(t) * 6.8, Math.sin(t) * 6.8, g); }
  return g;
});
let index = -1;

/* Fighters: character.glb (Universal Animation Library 2), otherwise robot.glb */
const WANT = {
  idle: [/^idle(_loop)?$/, /idle_shield(_loop)?$/, /idle_foldarms/, /idle/],
  punch: [/punch/, /melee_hook$/, /hook/], sword: [/sword_regular_a$/, /sword.*attack/, /sword_regular/, /punch/],
  block: [/sword_block/, /block/, /shield/, /^no$/], hurt: [/knockback$/, /hit/, /^no$/],
  death: [/death/, /knockback/], win: [/^yes$/, /dance/, /thumbs/],
};
function fighter(x, facing, tint) {
  const f = {root: group(x, 0, 0, arena), mixer: null, clips: [], current: null};
  const loader = new THREE.GLTFLoader();
  const ready = gltf => {
    const m = gltf.scene, box = new THREE.Box3().setFromObject(m);
    m.scale.multiplyScalar(2.4 / box.getSize(new THREE.Vector3()).y);
    m.rotation.y = facing;
    m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } });
    f.root.add(m);
    f.clips = gltf.animations;
    console.info('Animations:', f.clips.map(c => c.name).join(', '));
    f.mixer = new THREE.AnimationMixer(m);
    f.mixer.addEventListener('finished', () => { if (!f.dead) play(f, 'idle'); });
    play(f, 'idle');
  };
  loader.load('/static/models/character.glb', ready, undefined, () => loader.load('/static/models/robot.glb', ready));
  return f;
}
function play(f, kind) {
  if (!f.mixer) return;
  let clip;
  for (const re of WANT[kind]) if ((clip = f.clips.find(c => re.test(c.name.toLowerCase())))) break;
  if (!clip) return;
  const next = f.mixer.clipAction(clip), loop = kind === 'idle';
  if (f.current && f.current !== next) f.current.fadeOut(.15);
  next.reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); next.clampWhenFinished = !loop;
  next.fadeIn(.15).play(); f.current = next;
}

let on = false, hero, foe, hp, shield = 0, cooldown = 0, over = false, frozen = null;
const bars = () => ['you', 'foe'].forEach((k, i) => { $('hp-' + k).style.width = hp[i] + '%'; });

function enter() {
  if (!hero) { hero = fighter(-1.3, Math.PI / 2, 0x8fb8ff); foe = fighter(1.3, -Math.PI / 2, 0xff8a7a); }
  on = true; over = false; hp = [100, 100]; cooldown = 3; shield = 0;
  index = (index + 1) % sets.length;
  sets.forEach((s, i) => s.visible = i === index);
  arena.background = sky(...ARENAS[index].sky);
  [hero, foe].forEach(f => { f.dead = false; play(f, 'idle'); });
  frozen = game.phase === 'playing' ? game.left : null;
  $('fightbar').hidden = false; $('keys').hidden = true; $('story').hidden = true; bars();
  show(true, 'Combat : dis punch, sword attack ou block.');
}
function leave() {
  on = false; frozen = null; $('fightbar').hidden = true; $('keys').hidden = false;
}
function finish(won) {
  over = true;
  const [winner, loser] = won ? [hero, foe] : [foe, hero];
  loser.dead = true; play(loser, 'death'); play(winner, 'win');
  if (won) FX.win();
  show(won, won ? 'Victoire ! Dis « stop fight ».' : 'Perdu. Dis « start fight » pour rejouer.');
}
function hit(target, amount) {
  hp[target] = Math.max(0, hp[target] - amount); bars();
  play(target ? foe : hero, 'hurt');
  if (!hp[target]) finish(target === 1);
}
function command(label) {
  if (label === 'START_FIGHT') return enter();
  if (!on) return show(false, 'Dis d\'abord « start fight ».');
  if (label === 'STOP_FIGHT') { leave(); return show(true, 'Retour à la maison.'); }
  if (over) return;
  if (label === 'BLOCK') { shield = 6; play(hero, 'block'); return show(true, 'Protégé contre la prochaine attaque.'); }
  play(hero, label === 'PUNCH' ? 'punch' : 'sword');
  hit(1, label === 'PUNCH' ? 12 : 20);
}

House.onFrame(dt => {
  if (!on) return;
  if (frozen !== null) game.left = frozen;
  hero.mixer?.update(dt); foe.mixer?.update(dt);
  const w = R.domElement.clientWidth, h = R.domElement.clientHeight;
  cam.aspect = w / h; cam.updateProjectionMatrix();
  const k = Math.max(1, 1.4 / cam.aspect);
  cam.position.set(0, 3.6 * k, 8.5 * k); cam.lookAt(0, 1.1, 0);
  shield = Math.max(0, shield - dt);
  if (over || busy) return;          // the opponent waits while you record
  cooldown -= dt;
  if (cooldown <= 0) {
    cooldown = 5; play(foe, 'punch');
    if (shield) { shield = 0; show(true, 'Attaque bloquée !'); } else hit(0, 10);
  }
});
const render = R.render.bind(R);
R.render = (s, c) => on ? render(arena, cam) : render(s, c);

/* "start game" moves the house to a new environment */
const SKIES = {village: ['#4aa8ff', '#e8f7ff'], snow: ['#7f97c4', '#eef3fb'], desert: ['#f2884b', '#ffe7b3'], forest: ['#050a1f', '#2b3a6b']};
function world(name) { $('place').value = name; Hero.setPlace(name); House.kit.S.background = sky(...SKIES[name]); }
const start0 = startGame;
startGame = async function () {
  if (busy || game.phase === 'playing' || game.phase === 'between') { if (on) leave(); return; }
  leave();
  const names = Object.keys(SKIES);
  world(names[(names.indexOf($('place').value) + 1) % names.length]);
  return start0();
};
$('start').onclick = startGame;
$('place').onchange = e => { world(e.target.value); e.target.blur(); };
world($('place').value);

const command0 = onCommand;
onCommand = async function (label, before) {
  if (FIGHT.includes(label)) return command(label);
  if (label === 'START_GAME') leave();
  if (on) return show(null, 'Pendant le combat : punch, sword attack, block, stop fight.');
  return command0(label, before);
};
document.querySelectorAll('[data-fight]').forEach(b => b.onclick = () => command(b.dataset.fight));

/* Background music: calm in the house, drums in the arena; silent while recording */
let audio = null, step = 0;
function tone(freq, len, type, vol) {
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
}
let timer = null;
$('bgm').onclick = () => {
  if (timer) { clearInterval(timer); timer = null; $('bgm').textContent = '🔈 Musique de fond'; return; }
  audio = audio || new AudioContext(); audio.resume();
  $('bgm').textContent = '🔊 Couper la musique';
  timer = setInterval(() => {
    step++;
    if ($('mic').classList.contains('rec') || home.MUSIC || window.speechSynthesis?.speaking) return;
    if (on) {
      if (step % 2 === 0) tone(60, .15, 'sine', .25);
      tone([110, 110, 131, 98][(step >> 3) % 4], .18, 'sawtooth', .04);
    } else if (step % 3 === 0) tone([262, 330, 392, 440, 392, 330][(step / 3) % 6], .7, 'sine', .05);
  }, 220);
};
})();

/* Soft shadows for the house */
(() => {
  const {S, R} = House.kit;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  const sun = S.children.find(o => o.isDirectionalLight);
  sun.intensity = .65;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -10, right: 10, top: 10, bottom: -10});
  sun.shadow.bias = -.0005;
  const apply = () => S.traverse(o => {
    if (o.isMesh) { o.castShadow = o !== House.ground; o.receiveShadow = true; }
  });
  apply();
  setTimeout(apply, 3000);   // models that load late
})();
