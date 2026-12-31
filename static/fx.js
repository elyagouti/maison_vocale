/* Effects with canvas-confetti (ISC licence). If the library is not loaded, the game runs without them. */
window.FX = (() => {
  const boom = o => window.confetti && confetti({disableForReducedMotion: true, zIndex: 5, ...o});
  /* one effect per device, at its place in the 3D room */
  const AT = {DOOR: [-2.95, 1.6, -3.4], WINDOW: [.2, 2, -3.4], LIGHT: [-3.8, 2.2, -2.3], FAN: [2.6, 3.2, -2.35],
    ALARM: [-1.6, 2.85, -3.1], TV: [-3.9, 1.3, .2], MUSIC: [3.8, 1.4, -.6], HEATER: [2.4, 1, -3.1]};
  const LOOK = {
    DOOR: {colors: ['#e4572e', '#ffd93d']},
    WINDOW: {colors: ['#a5d8ff', '#ffffff'], gravity: .4, drift: 1},
    LIGHT: {colors: ['#ffd43b', '#fff3bf'], shapes: ['star'], spread: 360, gravity: 0, ticks: 70},
    FAN: {colors: ['#66d9e8', '#e3fafc'], drift: 2, gravity: .2},
    ALARM: {colors: ['#ff2a1a', '#ffa8a8'], spread: 360, gravity: 0, ticks: 60},
    TV: {colors: ['#ff6b6b', '#51cf66', '#339af0'], shapes: ['square']},
    MUSIC: {emoji: '🎵', gravity: -.3},
    HEATER: {colors: ['#ff922b', '#f03e3e'], gravity: -.5},
  };
  function device(key, on) {
    const v = new THREE.Vector3(...AT[key]).project(House.kit.cam);
    const r = House.kit.R.domElement.getBoundingClientRect();
    const origin = {x: (r.left + (v.x + 1) / 2 * r.width) / innerWidth, y: (r.top + (1 - v.y) / 2 * r.height) / innerHeight};
    if (!on) return boom({origin, colors: ['#adb5bd'], particleCount: 25, spread: 70, startVelocity: 12, ticks: 60});
    const {emoji, ...look} = LOOK[key];
    if (emoji && window.confetti) Object.assign(look, {shapes: [confetti.shapeFromText({text: emoji, scalar: 2})], scalar: 2});
    boom({origin, particleCount: emoji ? 18 : 60, spread: 80, startVelocity: 22, ticks: 120, ...look});
  }
  const success = () => boom({particleCount: 140, spread: 100, origin: {y: .7}});
  function win() {  // fireworks for 3 s
    let n = 0;
    const t = setInterval(() => {
      boom({particleCount: 80, spread: 360, startVelocity: 30, origin: {x: Math.random(), y: Math.random() * .5}});
      if (++n === 10) clearInterval(t);
    }, 300);
  }
  return {device, success, win};
})();
