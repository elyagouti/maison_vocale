/* Game rules, microphone and interface. */
const $ = id => document.getElementById(id);
const DEVICES = {DOOR: '🚪 Porte', WINDOW: '🪟 Fenêtre', LIGHT: '💡 Lumière', FAN: '🌀 Ventilo',
  ALARM: '🚨 Alarme', TV: '📺 Télé', MUSIC: '🎵 Musique', HEATER: '🔥 Chauffage'};
const TIME = {1: 40, 2: 45, 3: 60}, PER_LEVEL = 4;
/* Devices the loaded model can control (TV, music and heater need the new model) */
const SUPPORTED = new Set(Object.values(COMMANDS).map(c => c[1]).filter(Boolean));

/* M(level, title, text, goals, tip, scene). "scene" resets the house before the mission. */
const M = (level, title, text, goals, tip, scene) => ({level, title, text, goals, tip, scene});
const MISSIONS = [
  M(1, 'Il fait chaud 🥵', 'Rafraîchis-toi.', {FAN: true}, 'Un ventilateur consomme en général beaucoup moins qu\'un climatiseur.'),
  M(1, 'Plus besoin d\'air 😌', 'La pièce est agréable.', {FAN: false}, 'Un ventilateur rafraîchit les personnes, pas la pièce : éteins-le quand tu sors.'),
  M(1, 'Il fait sombre 🌙', 'On n\'y voit rien !', {LIGHT: true}, 'Les ampoules LED consomment beaucoup moins que les anciennes ampoules.'),
  M(1, 'Le soleil brille ☀️', 'La lumière du jour suffit.', {LIGHT: false}, 'Profite de la lumière naturelle : c\'est gratuit.'),
  M(1, 'On sonne 🔔', 'Ton ami attend devant la maison.', {DOOR: true}, 'Vérifie toujours qui est là avant d\'ouvrir.'),
  M(1, 'Courant d\'air 🍃', 'Ton ami est entré, mais la maison est grande ouverte.', {DOOR: false}, 'Une porte fermée protège la maison et garde la température.'),
  M(1, 'Odeur de brûlé 🍳', 'La tartine a brûlé : il faut aérer.', {WINDOW: true}, 'Aérer quelques minutes chaque jour renouvelle l\'air. Pour une odeur de gaz, n\'actionne aucun appareil électrique : sors et appelle les secours.'),
  M(1, 'Il pleut 🌧️', 'L\'eau va entrer !', {WINDOW: false}, 'Ferme les fenêtres avant de partir.'),
  M(1, 'Tu sors faire une course 🛒', 'Protège la maison.', {ALARM: true}, 'Une alarme aide, mais pense aussi à fermer portes et fenêtres.'),
  M(1, 'Tu rentres 🔑', 'Évite que la sirène sonne.', {ALARM: false}, 'Ne partage jamais le code d\'une alarme.'),
  M(1, 'Tu veux voir un film 🎬', 'Prépare l\'écran.', {TV: true}, 'Regarder la télé ensemble évite d\'allumer plusieurs écrans.'),
  M(1, 'Le film est fini 🏁', 'Plus personne ne regarde.', {TV: false}, 'En veille, une télé consomme encore un peu.'),
  M(1, 'Envie de danser 💃', 'Mets de l\'ambiance !', {MUSIC: true}, 'Pense à tes voisins : règle un volume raisonnable.'),
  M(1, 'Le téléphone sonne 📞', 'Tu n\'entends rien.', {MUSIC: false}, 'Un volume trop fort et prolongé abîme l\'audition.'),
  M(1, 'Il fait froid 🥶', 'Réchauffe la pièce.', {HEATER: true}, 'Ne pose jamais de linge sur un chauffage : risque d\'incendie.'),
  M(1, 'Il fait assez chaud 🌡️', 'Économise l\'énergie.', {HEATER: false}, 'Un pull coûte moins cher qu\'un degré de chauffage en plus.'),

  M(2, 'Grosse chaleur dehors 🌞', 'Empêche l\'air chaud d\'entrer et rafraîchis-toi.', {WINDOW: false, FAN: true}, 'En journée chaude, ferme ; aère quand il fait plus frais dehors.'),
  M(2, 'Belle soirée fraîche 🌆', 'Laisse entrer l\'air frais, le ventilo devient inutile.', {WINDOW: true, FAN: false}, 'L\'air frais du soir rafraîchit sans électricité.'),
  M(2, 'Bonjour ☀️', 'Aère la chambre et n\'utilise pas de lampe.', {WINDOW: true, LIGHT: false}, 'Le matin, la lumière du jour remplace la lampe.'),
  M(2, 'Un invité le soir 🌃', 'Accueille-le : qu\'il voie où il marche et puisse entrer.', {DOOR: true, LIGHT: true}, 'Une entrée éclairée évite les chutes.'),
  M(2, 'Petite absence 🚶', 'Bloque l\'entrée et surveille la maison.', {DOOR: false, ALARM: true}, 'Porte fermée et alarme : deux protections valent mieux qu\'une.'),
  M(2, 'Soirée cinéma 🍿', 'Lance le film dans le noir.', {TV: true, LIGHT: false}, 'Une petite lumière douce fatigue moins les yeux qu\'un noir total.'),
  M(2, 'Il gèle dehors ❄️', 'Garde la chaleur et chauffe.', {WINDOW: false, HEATER: true}, 'Chauffer fenêtre ouverte, c\'est chauffer la rue.'),
  M(2, 'Aérer en hiver 🌬️', 'Renouvelle l\'air sans gaspiller.', {HEATER: false, WINDOW: true}, 'Coupe le chauffage, aère quelques minutes, puis referme.'),

  M(3, 'Tu quittes la maison 🏠', 'Éteins tout ce qui consomme et protège la maison.', {LIGHT: false, FAN: false, ALARM: true},
    'Avant de partir : lumières, appareils, fenêtres, porte, alarme.', {LIGHT: true, FAN: true}),
  M(3, 'Bonne nuit 😴', 'Ferme l\'entrée, éteins tout et active la protection.', {DOOR: false, LIGHT: false, ALARM: true},
    'La nuit, les appareils inutiles restent éteints.', {DOOR: true, LIGHT: true}),
  M(3, 'Orage ⛈️', 'Ferme toutes les ouvertures, coupe le ventilo et éclaire la pièce.', {WINDOW: false, DOOR: false, FAN: false, LIGHT: true},
    'Pendant un orage, reste à l\'intérieur, ouvertures fermées.', {WINDOW: true, DOOR: true, FAN: true}),
  M(3, 'Retour à la maison 🔑', 'Coupe la protection, éclaire et aère.', {ALARM: false, LIGHT: true, WINDOW: true},
    'Désactive l\'alarme en premier en rentrant.', {ALARM: true}),
  M(3, 'La fête est finie 🎉', 'Silence, ferme la fenêtre et éteins les appareils.', {MUSIC: false, TV: false, WINDOW: false, LIGHT: false},
    'Respecter le calme des voisins fait partie de la vie en maison.', {MUSIC: true, TV: true, WINDOW: true, LIGHT: true}),
  M(3, 'Départ en vacances ✈️', 'Aucun appareil allumé, tout fermé, maison surveillée.', {HEATER: false, TV: false, WINDOW: false, ALARM: true},
    'Pour une longue absence, débranche aussi les appareils inutiles.', {HEATER: true, TV: true, WINDOW: true}),
];

let home = Object.fromEntries(Object.keys(DEVICES).map(d => [d, false]));
let game = {phase: 'idle'};  // idle | playing | between | over
let busy = false;            // recording, classifying or preparing a mission: timer paused

/* "actor": the one device Robi walks to before it visibly changes */
let shown = {...home};
function setHome(h, actor) {
  const changed = actor && h[actor] !== home[actor];
  home = h;
  if (changed) { shown = {...h, [actor]: !h[actor]}; House.set(shown); Hero.use(actor, () => { shown = {...home}; House.set(shown); FX.device(actor, h[actor]); }); }
  else { shown = {...h}; House.set(h); }
  $('devices').innerHTML = Object.entries(DEVICES).map(([k, label]) =>
    `<span class="${h[k] ? 'on' : ''}">${label}<br><b>${k === 'DOOR' || k === 'WINDOW' ? (h[k] ? 'Ouvert' : 'Fermé') : (h[k] ? 'On' : 'Off')}</b></span>`).join('');
}
async function postState(changes) {
  const r = await fetch('/state', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(changes)});
  if (!r.ok) throw new Error('state');
  setHome(await r.json());
}
const allOff = () => Object.fromEntries(Object.keys(DEVICES).map(d => [d, false]));
const phraseFor = (device, value) => Object.values(COMMANDS).find(c => c[1] === device && c[2] === value)[0];
const remaining = () => Object.entries(game.mission.goals).filter(([d, v]) => home[d] !== v);
const show = (ok, msg) => { $('result').className = ok === null ? '' : ok ? 'ok' : 'fail'; $('result').textContent = msg; };
function lock(v) { busy = v; ['start', 'next'].forEach(id => $(id).disabled = v); }

function render() {
  const g = game, playing = g.phase === 'playing';
  $('level').textContent = `Niveau ${g.level || '-'}`;
  $('score').textContent = `⭐ ${g.score || 0}`;
  $('lives').textContent = '❤️'.repeat(g.lives ?? 3) + '🖤'.repeat(3 - (g.lives ?? 3));
  $('time').textContent = playing ? `⏱️ ${Math.ceil(g.left)}` : '⏱️ -';
  $('start').hidden = playing || g.phase === 'between';
  $('start').textContent = g.phase === 'over' ? '↻ Rejouer' : '▶ Jouer';
  $('next').hidden = !(playing || g.phase === 'between');
  $('next').textContent = playing ? 'Passer (−1 ❤️)' : 'Mission suivante ➜';
  if (playing) {
    const todo = remaining(), total = Object.keys(g.mission.goals).length;
    $('progress').textContent = total > 1 ? '✅'.repeat(total - todo.length) + '⬜'.repeat(todo.length) : '';
    $('hint').textContent = g.level === 1 && todo.length ? `Dis : « ${phraseFor(...todo[0])} »` : 'Trouve la phrase en anglais (🔊 pour un indice)';
  } else { $('progress').textContent = ''; $('hint').textContent = g.phase === 'between'
    ? (COMMANDS.NEXT_MISSION ? 'Dis « next mission »' : 'Clique sur « Mission suivante »')
    : (COMMANDS.START_GAME ? 'Dis « start game »' : 'Clique sur « Jouer »'); }
}

function pickMission() {
  const usable = MISSIONS.filter(m => m.level === game.level && Object.keys(m.goals).every(d => SUPPORTED.has(d)));
  // a real change is required: scene missions create it, the others must differ from the house now
  const real = usable.filter(m => m.scene || Object.entries(m.goals).some(([d, v]) => home[d] !== v));
  let pool = real.filter(m => !game.used.has(m));
  if (!pool.length) pool = real.filter(m => m !== game.mission);
  return pool[Math.floor(Math.random() * pool.length)];
}

async function newMission() {
  lock(true);
  try {
    const m = pickMission();
    if (m.scene) await postState({...allOff(), ...m.scene});
    game.used.add(m);
    Object.assign(game, {mission: m, left: TIME[game.level], phase: 'playing'});
    $('title').textContent = m.title; $('text').textContent = m.text; $('tip').hidden = true;
    show(null, 'À toi de jouer !');
  } catch (e) { show(false, 'Serveur injoignable. Vérifie le terminal Flask.'); }
  lock(false); render();
}

async function startGame() {
  if (busy || game.phase === 'playing' || game.phase === 'between') return;
  lock(true);
  try { await postState(allOff()); }
  catch (e) { lock(false); return show(false, 'Serveur injoignable. Vérifie le terminal Flask.'); }
  game = {phase: 'between', level: 1, score: 0, lives: 3, done: 0, used: new Set()};
  lock(false); Hero.revive(); Hero.gesture('Wave'); await newMission(); tell(0);
}

function gameOver(won) {
  game.phase = 'over';
  if (won) FX.win();
  Hero.gesture(won ? 'Dance' : 'Death'); tell(won ? 3 : null);
  $('title').textContent = won ? 'Bravo, tu as gagné ! 🏆' : 'Partie terminée 💔';
  $('text').textContent = `Score : ${game.score} ⭐. Dis « start game » ou clique sur Rejouer.`;
}
function loseLife(reason) {
  game.lives--; show(false, reason); Hero.gesture('No');
  if (game.lives <= 0) gameOver(false);
}
function failMission(reason) {  // timeout or skip: show the answer
  const answer = remaining().map(g => `« ${phraseFor(...g)} »`).join(', ');
  const tip = game.mission.tip;
  game.phase = 'between';
  loseLife(reason);
  $('tip').textContent = `Il fallait dire : ${answer}. ${tip}`; $('tip').hidden = false;
  render();
}
function succeed() {
  const bonus = Math.floor(game.left / 5), points = 10 * game.level + bonus;
  game.score += points; game.done++;
  $('tip').textContent = `📘 ${game.mission.tip}`; $('tip').hidden = false;
  show(true, `Mission réussie : +${points} ⭐`); Hero.gesture('Jump'); FX.success();
  game.phase = 'between';
  if (game.done === PER_LEVEL) {
    if (game.level === 3) gameOver(true);
    else { game.level++; tell(game.level - 1); game.done = 0; $('title').textContent = `Niveau ${game.level} débloqué 🎊`; $('text').textContent = 'Les missions se compliquent.'; }
  }
}
async function nextMission() {
  if (busy) return;
  if (game.phase === 'playing') failMission('Mission passée.');  // stay here so the answer can be read
  else if (game.phase === 'between') await newMission();
  else show(null, 'Dis d\'abord « start game ».');
}

/* A recognised command; "before" is the house before it was applied by the server */
async function onCommand(label, before) {
  const [phrase, device, value] = COMMANDS[label];
  if (label === 'START_GAME') return startGame();
  if (label === 'NEXT_MISSION') return nextMission();
  if (game.phase !== 'playing') return show(true, `✓ ${phrase}`);
  const goal = game.mission.goals[device];
  if (before[device] === value) show(null, `« ${phrase} » : c'est déjà le cas.`);
  else if (goal !== value) loseLife(`Ce n'est pas la bonne action : « ${phrase} ».`);
  else if (remaining().length) show(true, `✓ ${phrase}. Continue !`);
  else succeed();
  render();
}

setInterval(() => {
  const now = performance.now(), dt = (now - (window.lastTick || now)) / 1000;
  window.lastTick = now;
  if (game.phase !== 'playing' || busy || !$('story').hidden) return;
  game.left -= dt;
  if (game.left <= 0) failMission('Temps écoulé ⏱️'); else $('time').textContent = `⏱️ ${Math.ceil(game.left)}`;
}, 100);

$('start').onclick = startGame;
$('next').onclick = nextMission;
$('listen').onclick = () => {
  if (!window.speechSynthesis) return show(false, 'Ce navigateur ne peut pas lire la phrase.');
  const todo = game.phase === 'playing' ? remaining() : [];
  const text = todo.length ? phraseFor(...todo[0]) : game.phase === 'between' ? 'next mission' : 'start game';
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .85; speechSynthesis.speak(u);
};

/* Microphone: up to 3 s, as in the notebook; click again to stop early */
let rec = null;
const wave = $('wave').getContext('2d');
const status = t => $('status').textContent = t;
$('mic').onclick = async () => {
  if (rec) { if (rec.state === 'recording') rec.stop(); return; }
  if (busy) return;
  if (window.speechSynthesis) speechSynthesis.cancel();
  $('mic').disabled = true; lock(true);
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); }
  catch (e) { $('mic').disabled = false; lock(false); return show(false, 'Micro bloqué. Autorise-le et ouvre http://localhost:5000.'); }
  const ctx = new AudioContext(), an = ctx.createAnalyser(), data = new Uint8Array(an.fftSize = 1024), chunks = [];
  ctx.createMediaStreamSource(stream).connect(an);
  rec = new MediaRecorder(stream);
  rec.ondataavailable = e => chunks.push(e.data);
  let raf, timer;
  (function draw() {
    an.getByteTimeDomainData(data); wave.clearRect(0, 0, 300, 44); wave.fillStyle = '#6c4cf1';
    for (let i = 0; i < 50; i++) {
      let m = 0; for (let j = 0; j < 20; j++) m = Math.max(m, Math.abs(data[i * 20 + j] - 128));
      const h = Math.max(2, Math.min(44, m * 1.2)); wave.fillRect(i * 6, 22 - h / 2, 4, h);
    }
    raf = requestAnimationFrame(draw);
  })();
  rec.onstop = async () => {
    clearTimeout(timer); cancelAnimationFrame(raf); wave.clearRect(0, 0, 300, 44);
    stream.getTracks().forEach(t => t.stop()); ctx.close();
    $('mic').classList.remove('rec'); $('mic').disabled = true; status('Analyse…');
    const fd = new FormData(); fd.append('audio', new Blob(chunks, {type: rec.mimeType}), 'command'); fd.append('lang', $('lang').value);
    let d = null;
    const before = {...home};
    try { d = await (await fetch('/predict', {method: 'POST', body: fd})).json(); }
    catch (e) { show(false, 'Erreur serveur. Regarde le terminal Flask.'); }
    rec = null; $('mic').disabled = false; status('Clique et parle'); lock(false);
    if (!d) return;
    if (d.home) setHome(d.home, d.ok && d.label && COMMANDS[d.label][1]);
    $('heard').textContent = [d.text && `Whisper : « ${d.text} »`, d.label && `Classe : ${d.label}`,
      d.confidence != null && `Keras ${(d.confidence * 100).toFixed(1)} %`].filter(Boolean).join(' · ');
    if (d.ok) await onCommand(d.label, before);
    else show(false, 'Pas compris, répète (aucune vie perdue).');
  };
  rec.start(); $('mic').disabled = false; $('mic').classList.add('rec'); status('Enregistrement… parle maintenant');
  timer = setTimeout(() => { if (rec && rec.state === 'recording') rec.stop(); }, 3000);
};

setHome(home); render();
fetch('/state').then(r => r.json()).then(setHome);

/* ---------- story: one original tale, told in the chosen place ---------- */
const STORIES = {
  village: {where: 'au village', foe: 'le Grand Gaspilleur', word: ['home', 'maison']},
  snow: {where: 'dans la montagne enneigée', foe: 'le Souffle de Givre', word: ['snow', 'neige']},
  desert: {where: 'au milieu du désert', foe: 'le Roi de la Canicule', word: ['sun', 'soleil']},
  forest: {where: 'dans la forêt de minuit', foe: 'l\'Ombre aux mille yeux', word: ['night', 'nuit']},
};
const CHAPTERS = [
  s => ['Chapitre 1 : Le réveil', `Une nuit, ${s.foe} a jeté un sort sur la maison ${s.where} : elle n'obéit plus qu'aux mots anglais. Robi, petit robot gardien, a besoin de ta voix.`, `Wake up, Robi. Our ${s.word[0]} needs you!`],
  s => ['Chapitre 2 : Les signes', `${s.foe[0].toUpperCase() + s.foe.slice(1)} recule, mais brouille les indices. Il faut maintenant comprendre chaque situation.`, 'Think first, then speak.'],
  s => ['Chapitre 3 : La grande épreuve', `Dernière attaque ${s.where} ! Plusieurs gestes à la suite pour sauver la maison.`, 'We are stronger together.'],
  s => ['Épilogue : La maison libérée 🏆', `Le sort est brisé. Robi danse : la maison est sûre et ne gaspille plus. Mot du voyage : « ${s.word[0]} » (${s.word[1]}).`, 'Well done, my friend!'],
];
let sentence = '';
function tell(i) {
  if (i === null) return;
  const [title, text, english] = CHAPTERS[i](STORIES[$('place').value]);
  sentence = english;
  $('stitle').textContent = title; $('stext').textContent = text; $('senglish').textContent = `« ${english} »`;
  $('story').hidden = false;
}
function say(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .85; speechSynthesis.speak(u);
}
$('sclose').onclick = () => $('story').hidden = true;
$('slisten').onclick = () => say(sentence);
$('place').onchange = e => { Hero.setPlace(e.target.value); e.target.blur(); };

/* ---------- magic words: they move Robi only, never the house ---------- */
const WORDS = {
  hello: ['bonjour', () => Hero.gesture('Wave')], jump: ['saute', () => Hero.gesture('Jump')],
  dance: ['danse', () => Hero.gesture('Dance')], 'thank you': ['merci', () => Hero.gesture('ThumbsUp')],
  'sit down': ['assieds-toi', () => Hero.sit()], run: ['cours', () => Hero.lap()], 'come here': ['viens ici', () => Hero.come()],
};
Object.entries(WORDS).forEach(([word, [fr, act]]) => {
  const b = document.createElement('button');
  b.className = 'chip'; b.innerHTML = `<b>${word}</b><br>${fr}`;
  b.onclick = () => { say(word); act(); };
  $('words').appendChild(b);
});
/* Heard by the browser's own recognition (Chrome, Edge), not by the Keras model */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!Recognition) $('magic').hidden = true;
$('magic').onclick = () => {
  if (rec || busy) return;
  const r = new Recognition(); r.lang = 'en-US'; r.maxAlternatives = 3;
  $('magic').disabled = true; $('mic').disabled = true; lock(true); status('✨ Dis un mot magique…');
  r.onresult = e => {
    const heard = [...e.results[0]].map(a => a.transcript.toLowerCase().trim());
    const word = Object.keys(WORDS).find(w => heard.some(h => new RegExp(`\\b${w}\\b`).test(h)));
    if (word) { WORDS[word][1](); show(true, `✨ ${word}`); } else show(false, `Entendu : « ${heard[0]} ». Essaie un mot de la liste.`);
  };
  r.onerror = () => show(false, 'Mot magique indisponible. Clique sur un mot.');
  r.onend = () => { $('magic').disabled = false; $('mic').disabled = false; lock(false); status('Clique et parle (en anglais)'); };
  r.start();
};
