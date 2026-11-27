// All sound, synthesised with WebAudio: no audio files, nothing to fetch.
// The context is created lazily on the first user gesture (browsers block
// audio before one), and every effect is a short oscillator/noise envelope.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem('turkey-run.muted') === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.16;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** A tone that slides from `from` Hz to `to` Hz over `seconds`. */
  function tone(from, to, seconds, type, volume, delay = 0) {
    if (!ensure() || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  /** A burst of filtered noise, for thuds and feather rustles. */
  function noise(seconds, volume, frequency, delay = 0) {
    if (!ensure() || muted) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem('turkey-run.muted', muted ? '1' : '0');
      } catch {
        // Storage off: the mute lasts this visit only.
      }
      if (master) master.gain.value = muted ? 0 : 0.16;
      return muted;
    },
    jump() {
      tone(280, 620, 0.14, 'sine', 0.5);
    },
    land() {
      noise(0.06, 0.18, 500);
    },
    slide() {
      noise(0.16, 0.12, 900);
    },
    corn(golden) {
      tone(golden ? 880 : 660, golden ? 1320 : 990, 0.12, 'triangle', 0.5);
      if (golden) tone(1320, 1760, 0.14, 'triangle', 0.4, 0.07);
    },
    hit() {
      noise(0.22, 0.7, 320);
      tone(160, 60, 0.25, 'sawtooth', 0.4);
    },
    throwKnife() {
      tone(900, 300, 0.18, 'sawtooth', 0.16);
    },
    stage() {
      tone(523, 523, 0.1, 'triangle', 0.4);
      tone(659, 659, 0.1, 'triangle', 0.4, 0.1);
      tone(784, 784, 0.18, 'triangle', 0.4, 0.2);
    },
    win() {
      [523, 659, 784, 1047].forEach((note, i) => tone(note, note, 0.22, 'triangle', 0.5, i * 0.13));
    },
    lose() {
      [392, 330, 262, 196].forEach((note, i) => tone(note, note * 0.94, 0.26, 'triangle', 0.45, i * 0.16));
    },
    click() {
      tone(700, 700, 0.05, 'square', 0.2);
    },
  };
}
