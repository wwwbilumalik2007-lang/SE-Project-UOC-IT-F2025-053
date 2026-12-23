/**
 * Lamp welcome screen: pull (or click) the cord, the lamp lights up, the homepage opens.
 * server.js decides when it shows: every time the site is opened from outside.
 */
(function () {
  const box = document.getElementById('lamp_intro');
  if (!box) return;
  // Mobile: already shown once in this tab -> never show it again on reloads
  if (window.__lampSkip) { box.remove(); return; }
  function markSeen() {
    if (!window.__lampMobile) return;
    try { sessionStorage.setItem('lampSeen', '1'); } catch (e) {}
  }
  const knob = document.getElementById('li_knob');
  const line = document.getElementById('li_line');
  const cord = box.querySelector('.li-cord');
  const MAX = 170, ENOUGH = 80;
  let startY = null, pull = 0, moved = false, done = false, audio = null;

  document.body.classList.add('li-open');
  // Keep keyboard focus on the lamp while it covers the page
  let covered = [];
  document.addEventListener('DOMContentLoaded', () => {
    if (!box.isConnected) return;
    covered = Array.from(document.body.children).filter(el => !el.contains(box) && el.tagName !== 'SCRIPT' && !el.inert);
    covered.forEach(el => { el.inert = true; });
  });

  function set(p) {
    pull = p;
    line.setAttribute('y2', 645 + p);
    knob.setAttribute('transform', 'translate(0 ' + p + ')');
  }

  function wakeAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
    } catch (e) { audio = null; }
  }

  function tone(type, freq, from, peakAt, peak, end) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, from);
    gain.gain.setValueAtTime(0.001, from);
    gain.gain.linearRampToValueAtTime(peak, peakAt);
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(from);
    osc.stop(end + 0.03);
  }

  // Switch click, then the lamp's hum
  function sound() {
    if (!audio) return;
    const now = audio.currentTime;
    tone('square', 1500, now, now + 0.005, 0.07, now + 0.05);
    tone('sine', 120, now + 0.05, now + 0.08, 0.12, now + 0.45);
  }

  function close() {
    covered.forEach(el => { el.inert = false; });
    document.body.classList.remove('li-open');
    box.classList.add('leaving');
    setTimeout(() => box.remove(), 850);
  }

  function lightUp() {
    if (done) return;
    done = true;
    markSeen();
    sound();
    set(0);
    cord.classList.remove('held');
    box.classList.add('lit');
    setTimeout(close, 3000); // lamp on -> website opens after 3 seconds
  }

  // A plain click or Enter: the cord stretches down by itself, then the lamp lights
  function autoPull() {
    cord.classList.add('held');
    const began = performance.now();
    (function step(t) {
      if (done) return;
      const k = Math.min(1, (t - began) / 280);
      set(MAX * 0.7 * k);
      if (k < 1) requestAnimationFrame(step); else lightUp();
    })(began);
  }

  knob.addEventListener('pointerdown', e => {
    if (done) return;
    e.preventDefault();
    wakeAudio();
    startY = e.clientY;
    moved = false;
    cord.classList.add('held');
    knob.setPointerCapture(e.pointerId);
  });
  knob.addEventListener('pointermove', e => {
    if (startY === null) return;
    const scale = knob.ownerSVGElement.getScreenCTM().d;
    const dist = (e.clientY - startY) / scale;
    if (Math.abs(dist) > 8) moved = true;
    set(Math.max(0, Math.min(MAX, dist)));
  });
  knob.addEventListener('pointerup', () => {
    if (startY === null) return;
    startY = null;
    wakeAudio();
    if (!moved) autoPull();
    else if (pull >= ENOUGH) lightUp();
    else { set(0); cord.classList.remove('held'); }
  });
  knob.addEventListener('pointercancel', () => { startY = null; set(0); cord.classList.remove('held'); });
  knob.addEventListener('keydown', e => {
    if (done || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    wakeAudio();
    autoPull();
  });
})();
