// File clips when Amma has recorded them. Otherwise quiet tones made here.
// One file plays at a time.

export function createSound() {
  let ctx = null;
  let audio = null;
  let clipToken = 0;
  let settleFile = null;
  const cancels = new Set();

  function context() {
    if (!ctx) ctx = new AudioContext();
    return ctx;
  }

  function unlock() {
    const current = context();
    if (current.state === 'suspended') current.resume();
    return current;
  }

  function stopAll() {
    clipToken += 1;
    if (settleFile) settleFile(false);
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      try { audio.load(); } catch { /* ignore */ }
    }
    for (const cancel of [...cancels]) cancel();
    cancels.clear();
  }

  function envGain(current, when, peak, attack, release) {
    const gain = current.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(peak, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + release);
    return gain;
  }

  function tone(current, { freq, to, type = 'sine', peak = 0.08, attack = 0.02, release = 0.4, when }) {
    const start = when ?? current.currentTime;
    const osc = current.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), start + release);
    const gain = envGain(current, start, peak, attack, release);
    osc.connect(gain).connect(current.destination);
    osc.start(start);
    osc.stop(start + release + 0.02);
    return osc;
  }

  function playFile(url) {
    if (settleFile) settleFile(false);
    clipToken += 1;
    const token = clipToken;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'none';
      audio.loop = false;
      audio.playsInline = true;
      audio.setAttribute('playsinline', '');
    } else {
      audio.pause();
    }
    const absolute = new URL(url, document.baseURI).href;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        if (settleFile === finish) settleFile = null;
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onError);
        resolve(token === clipToken && ok);
      };
      settleFile = finish;
      const onEnded = () => finish(true);
      const onError = () => {
        const code = audio.error && audio.error.code;
        if (code === 1) return;
        finish(false);
      };
      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);
      audio.src = absolute;
      const started = audio.play();
      if (started && typeof started.then === 'function') {
        started.catch(() => {
          if (audio.error) finish(false);
          else finish(false);
        });
      }
    });
  }

  function wait(ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        cancels.delete(cancel);
        resolve(true);
      }, ms);
      const cancel = () => {
        clearTimeout(timer);
        resolve(false);
      };
      cancels.add(cancel);
    });
  }

  function plop(step = 0) {
    const current = unlock();
    const when = current.currentTime;
    const startFreq = 680 - step * 50;
    tone(current, { freq: startFreq, to: 150, peak: 0.16, attack: 0.012, release: 0.16, when });
    const length = Math.floor(current.sampleRate * 0.06);
    const buffer = current.createBuffer(1, length, current.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const noise = current.createBufferSource();
    noise.buffer = buffer;
    const filter = current.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    const gain = envGain(current, when, 0.07, 0.005, 0.07);
    noise.connect(filter).connect(gain).connect(current.destination);
    noise.start(when);
    noise.stop(when + 0.08);
  }

  function knock() {
    const current = unlock();
    tone(current, { freq: 210, to: 90, peak: 0.1, attack: 0.008, release: 0.12 });
  }

  function ambient() {
    const current = unlock();
    const when = current.currentTime;
    tone(current, { freq: 196, peak: 0.03, attack: 0.4, release: 1.7, when });
    tone(current, { freq: 294, peak: 0.02, attack: 0.5, release: 1.6, when: when + 0.1 });
    return wait(1700);
  }

  function chime() {
    const current = unlock();
    const when = current.currentTime;
    [523, 659, 784].forEach((freq, index) => {
      tone(current, {
        freq,
        peak: 0.06,
        attack: 0.02,
        release: 0.55,
        when: when + index * 0.14,
      });
    });
    return wait(900);
  }

  function glass() {
    const current = unlock();
    tone(current, { freq: 880, peak: 0.045, attack: 0.01, release: 0.9 });
    return wait(900);
  }

  return { unlock, stopAll, playFile, plop, knock, ambient, chime, glass };
}
