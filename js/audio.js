// 소리와 진동: 외부 파일 없이 WebAudio로 직접 만든 효과음
const SFX = (function () {
  let ac = null, master = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('td_muted') === '1'; } catch (e) {}
  const last = {};                      // 같은 소리가 너무 자주 겹치지 않게
  function init() {
    if (ac) return;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  function unlock() { init(); if (ac && ac.state === 'suspended') ac.resume(); }
  // 음 하나: 시작/끝 주파수, 길이, 파형, 크기
  function tone(f0, f1, dur, type, vol, delay) {
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, q, delay, sweepTo) {
    const t = ac.currentTime + (delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q || 1;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  const defs = {
    machinegun: () => { noise(0.07, 0.35, 2200, 1.2); tone(300, 90, 0.07, 'square', 0.12); },
    cannon:     () => { tone(150, 40, 0.28, 'sawtooth', 0.35); noise(0.25, 0.4, 500, 0.7, 0, 120); },
    sniper:     () => { noise(0.18, 0.5, 3500, 0.8, 0, 600); tone(900, 120, 0.2, 'triangle', 0.25); },
    frost:      () => { tone(1500, 800, 0.22, 'sine', 0.2); tone(2200, 1200, 0.18, 'sine', 0.1, 0.03); },
    tesla:      () => { noise(0.18, 0.35, 3000, 3, 0, 800); tone(700, 200, 0.16, 'sawtooth', 0.14); },
    flame:      () => { noise(0.14, 0.25, 900, 0.6, 0, 400); },
    boom:       () => { tone(110, 30, 0.35, 'sine', 0.5); noise(0.4, 0.5, 700, 0.6, 0, 80); },
    kill:       () => { tone(520, 260, 0.1, 'triangle', 0.18); },
    coin:       () => { tone(1320, 1320, 0.07, 'square', 0.08); tone(1760, 1760, 0.12, 'square', 0.08, 0.06); },
    build:      () => { tone(260, 520, 0.12, 'square', 0.15); tone(520, 780, 0.14, 'square', 0.12, 0.08); },
    upgrade:    () => { [520, 660, 880].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.2, i * 0.07)); },
    sell:       () => { tone(700, 300, 0.2, 'triangle', 0.2); },
    click:      () => { tone(900, 700, 0.05, 'square', 0.1); },
    deny:       () => { tone(200, 140, 0.15, 'square', 0.15); },
    hit:        () => { tone(120, 50, 0.3, 'sawtooth', 0.45); noise(0.25, 0.35, 300, 0.8, 0, 100); },
    wave:       () => { tone(440, 440, 0.12, 'triangle', 0.2); tone(660, 660, 0.2, 'triangle', 0.2, 0.12); },
    siren:      () => { for (let i = 0; i < 4; i++) { tone(500, 900, 0.35, 'sawtooth', 0.18, i * 0.7); tone(900, 500, 0.35, 'sawtooth', 0.18, i * 0.7 + 0.35); } },
    win:        () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.25, i * 0.14)); },
    lose:       () => { [400, 330, 262, 196].forEach((f, i) => tone(f, f * 0.95, 0.3, 'sawtooth', 0.2, i * 0.2)); },
  };
  const gap = { machinegun: 0.05, kill: 0.04, coin: 0.05, frost: 0.08, flame: 0.08, tesla: 0.08, cannon: 0.06, sniper: 0.06, boom: 0.06 };
  function play(name) {
    if (muted || !ac || ac.state !== 'running' || !defs[name]) return;
    const now = ac.currentTime;
    if (last[name] && now - last[name] < (gap[name] || 0.02)) return;
    last[name] = now;
    try { defs[name](); } catch (e) {}
  }
  function vibe(p) { if (!muted && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function setMuted(m) { muted = m; try { localStorage.setItem('td_muted', m ? '1' : '0'); } catch (e) {} }
  return { unlock, play, vibe, get muted() { return muted; }, setMuted };
})();
window.addEventListener('pointerdown', () => SFX.unlock(), { passive: true });
