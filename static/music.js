/* Sound for "play music" / "stop music". Plays static/music.mp3 if present, otherwise a small synthesized loop. */
(() => {
const file = new Audio('/static/music.mp3');
file.loop = true; file.volume = .4;
let useFile = true, wanted = false, ctx = null, timer = null, step = 0;
file.onerror = () => useFile = false;

const NOTES = [262, 330, 392, 523, 392, 330, 294, 349, 440, 587, 440, 349];
function note() {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = 'triangle'; o.frequency.value = NOTES[step++ % NOTES.length];
  g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .25);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .26);
}
function update() {
  /* silent while the microphone or the browser voice is active, so the model only hears you */
  const busy = document.getElementById('mic').classList.contains('rec') ||
    document.getElementById('magic').disabled || window.speechSynthesis?.speaking;
  const play = wanted && !busy;
  if (play && useFile) { if (file.paused) file.play().catch(() => {}); }
  else file.pause();
  if (play && !useFile && !timer) {
    ctx = ctx || new AudioContext(); ctx.resume();
    timer = setInterval(note, 250);
  } else if ((!play || useFile) && timer) { clearInterval(timer); timer = null; }
}
const set = House.set;
House.set = h => { set(h); wanted = !!h.MUSIC; update(); };
setInterval(update, 150);
})();
