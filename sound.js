// A generative score: a low drone whose colour follows the depth, plus air that follows speed.
const Sound = (() => {
  let ac, out, on = false, osc = [], lp, air, airGain, bell = 0, rev;
  const build = () => {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    const n = ac.sampleRate * 5, ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    rev = ac.createConvolver(); rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = .55; rev.connect(wet); wet.connect(out);
    lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = .8; lp.connect(out); lp.connect(rev);
    [55, 55.18, 82.5, 110.2, 164.8].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = i < 3 ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.value = [.10, .10, .055, .06, .035][i];
      o.connect(g); g.connect(lp); o.start(); osc.push([o, f]);
    });
    const nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; air = ac.createBiquadFilter(); air.type = 'bandpass'; air.Q.value = .6; air.frequency.value = 400;
    airGain = ac.createGain(); airGain.gain.value = 0; s.connect(air); air.connect(airGain); airGain.connect(out); airGain.connect(rev); s.start();
  };
  const ping = () => {
    const f = [440, 550, 660, 825, 990, 1320][Math.random() * 6 | 0], o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6); o.connect(g); g.connect(rev); o.start(); o.stop(t + 2.7);
  };
  return {
    async toggle() { if (!ac) build(); on = !on; if (on) await ac.resume(); out.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .5); return on; },
    update(d, v, key) {
      if (!on) return; const t = ac.currentTime, sp = Math.min(3, Math.abs(v)), tone = key('tone', d), space = key('stars', d);
      lp.frequency.setTargetAtTime(170 + tone * 900 + sp * 260, t, .4);
      for (const [o, f] of osc) o.frequency.setTargetAtTime(f * Math.pow(2, (tone - .5) * .34), t, 1.2);
      airGain.gain.setTargetAtTime(.012 + sp * .07, t, .18); air.frequency.setTargetAtTime(260 + sp * 700, t, .2);
      if (t > bell) { if (bell) ping(); bell = t + 1.2 + Math.random() * (5 - 3 * Math.min(1, space)); }
    }
  };
})();
