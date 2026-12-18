// The audio clock runs independently of the physics step. All sources are local.
export function createSound() {
  let ctx, master, ride, effects, noise, rumble, wind, grit, wash, deck;
  let muted = false,
    running = false,
    nextBeat = 0,
    step = 0,
    nextMix = 0;
  const clamp = (x) => Math.min(1, Math.max(0, x));

  function gain(destination, amount) {
    const node = ctx.createGain();
    node.gain.value = amount;
    node.connect(destination);
    return node;
  }

  function panTo(destination, value) {
    if (!ctx.createStereoPanner) return destination;
    const node = ctx.createStereoPanner();
    node.pan.value = Math.max(-1, Math.min(1, value));
    node.connect(destination);
    return node;
  }

  // Random offsets prevent the wind, board, and rock sounds from phasing.
  function filteredNoise(type, hz, q) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    src.connect(filter);
    return { src, filter };
  }

  function layer(type, hz, q, pan) {
    const { src, filter } = filteredNoise(type, hz, q);
    const spatial = panTo(ride, pan);
    const level = gain(spatial, 0);
    filter.connect(level);
    src.start(0, Math.random() * noise.duration);
    return { level: level.gain, freq: filter.frequency, pan: spatial.pan };
  }

  function start() {
    if (muted) return;
    if (!ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      try {
        ctx = new Context();
      } catch {
        return;
      }
      master = gain(ctx.destination, 0.73);
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -13;
      limiter.knee.value = 8;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      limiter.connect(master);
      // Gameplay ambience and music duck together. Finish cues have a separate bus.
      ride = gain(limiter, 0);
      effects = gain(limiter, 1);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 4.7), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; ++i) samples[i] = Math.random() * 2 - 1;
      rumble = layer('lowpass', 118, 1, 0);
      wind = layer('bandpass', 460, 0.75, -0.37);
      wash = layer('bandpass', 900, 0.62, 0.37);
      grit = layer('bandpass', 2100, 0.75, 0);
      deck = layer('bandpass', 185, 1.65, 0);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function setMuted(value) {
    muted = !!value;
    if (!muted) start();
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.73, ctx.currentTime, 0.006);
  }

  function envelope(out, at, duration, level, attack, pan, endPan = pan) {
    const spatial = panTo(out, pan);
    if (spatial.pan && endPan !== pan) {
      spatial.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), at);
      spatial.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, endPan)), at + duration);
    }
    const amp = gain(spatial, 0);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    return amp;
  }

  function note(bus, at, pan, wave, from, to, duration, level, attack = 0.005) {
    const src = ctx.createOscillator();
    src.type = wave;
    src.frequency.setValueAtTime(from, at);
    src.frequency.exponentialRampToValueAtTime(to, at + duration * 0.68);
    src.connect(envelope(bus, at, duration, level, attack, pan));
    src.start(at);
    src.stop(at + duration);
  }

  function rush(bus, at, pan, from, to, duration, level, attack = 0.009, endPan = pan) {
    const { src, filter } = filteredNoise('bandpass', from, 0.85);
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    filter.connect(envelope(bus, at, duration, level, attack, pan, endPan));
    src.start(at, Math.random() * noise.duration);
    src.stop(at + duration);
  }

  // Eight bars in D minor. Short offbeat accents open up as the eruption approaches.
  const roots = [73.42, 73.42, 87.31, 65.41, 58.27, 58.27, 65.41, 55];
  const pattern = [1, 0, 2, 1, 0, 1.5, 1, 2];
  function beat(at, tick, pressure) {
    const i = tick % 8;
    const f = roots[(tick >> 3) % roots.length] * pattern[i];
    if (f) note(ride, at, 0, 'triangle', f * 1.04, f, 0.32, i === 0 ? 0.14 : 0.085);
    if (i % 4 === 0 || (i === 3 && pressure > 0.5)) {
      note(ride, at, 0, 'sine', 132, 41, 0.27, 0.26);
    }
    if (i === 2 || i === 6) rush(ride, at, 0.08, 1900, 480, 0.19, 0.16);
    if (i % 2) rush(ride, at, i < 4 ? -0.36 : 0.36, 7900, 4900, 0.082, 0.028 + pressure * 0.047);
    if (i === 5 && tick % 16 === 5) {
      note(ride, at, -0.3, 'sine', 440, 440, 1.12, 0.038, 0.026);
      note(ride, at + 0.18, 0.4, 'sine', 659, 659, 0.7, 0.018);
    }
  }

  function update({
    speed = 0,
    air = 0,
    wings = 0,
    boost = 0,
    lean = 0,
    vx = 0,
    brake = 0,
    compress = 0,
    progress = 0,
    active,
    remaining = 60,
    wave = -100,
    s = 0,
  }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const live = !!active && !muted;
    if (running !== live) {
      running = live;
      ride.gain.setTargetAtTime(live ? 1 : 0, t, 0.028);
      nextBeat = nextMix = t;
      if (!live) step = 0;
    }
    if (!live) return;
    const heat = clamp(1 - (s - wave) / 40);
    const pressure = Math.max(clamp(progress), clamp(1 - remaining / 20), heat);
    if (nextBeat < t - 0.05) nextBeat = t;
    while (nextBeat < t + 0.145) {
      beat(nextBeat, step++, pressure);
      nextBeat += 30 / (119 + 21 * pressure);
    }
    if (t < nextMix) return;
    nextMix = t + 1 / 30;
    const v = clamp(speed / 48);
    // Separate rail bite from sideways slip. The deeper deck resonance moves
    // underfoot as weight transfers, while airborne wind opens up in stereo.
    const side = Math.max(-1, Math.min(1, vx / 14));
    const edge = clamp(0.65 * Math.abs(lean) + 0.35 * Math.abs(side));
    const slide = clamp(Math.abs(lean - side) * 0.7 + brake);
    const lift = clamp(air / 1.7 + wings);
    const contact = 1 - clamp(air / 0.09 + wings);
    const load = contact * clamp(compress);
    const chatter = 0.89 + 0.11 * Math.sin(48 * t + 2.5 * Math.sin(21 * t));
    const gust = 0.84 + 0.1 * Math.sin(t * 2.8) + 0.06 * Math.sin(t * 7.3);
    const smooth = (param, value, tau = 0.066) => param?.setTargetAtTime(value, t, tau);
    smooth(rumble.level, 0.48 + pressure * 0.49 + heat * 0.38 + load * 0.31, 0.04);
    smooth(wind.level, (0.08 + 0.28 * v + 0.14 * lift + 0.22 * wings) * gust);
    smooth(wind.freq, 270 + v * 520 * gust + lift * 310);
    smooth(wind.pan, -0.37 - 0.32 * lift);
    smooth(wash.level, 0.13 * v + 0.14 * clamp(boost) + 0.09 * lift);
    smooth(wash.freq, 620 + 800 * v + 800 * clamp(boost) + 490 * lift);
    smooth(wash.pan, 0.37 + 0.32 * lift);
    smooth(grit.level, contact * (v * (0.065 + edge * 0.21) + slide * 0.15) * chatter, 0.025);
    smooth(grit.freq, 680 + v * 1550 + edge * 660 + 1140 * slide);
    smooth(grit.pan, side * 0.65);
    smooth(deck.level, (contact * (0.13 * v + 0.31 * edge + 0.46 * slide) + load * 0.58) * chatter, 0.023);
    smooth(deck.freq, 105 + v * 158 + edge * 72 + slide * 110 - load * 45, 0.04);
    smooth(deck.pan, side * 0.31);
  }

  function play(name, pan = 0, streak = 1) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const tone = (wave, a, b, d, level, wait = 0) => note(effects, t + wait, pan, wave, a, b, d, level);
    const burst = (a, b, d, level, attack) => rush(effects, t, pan, a, b, d, level, attack);
    const bells = (pitches, spacing) =>
      pitches.forEach((f, i) => {
        tone('sine', f, f, 0.59, 0.18, i * spacing);
        tone('sine', 2 * f, 2 * f, 0.26, 0.049, i * spacing);
      });
    switch (name) {
      case 'spread':
        rush(effects, t, -0.85, 260, 2800, 1.05, 0.63, 0.1, 0.85);
        tone('triangle', 64, 315, 0.65, 0.15);
        break;
      case 'hoop': {
        const pitch = [440, 523, 659, 784, 1046][streak - 1] || 440;
        bells([pitch, pitch * 1.5], 0.065);
        burst(1700, 420, 0.29, 0.3);
        break;
      }
      case 'mine':
        tone('triangle', 127, 46, 0.45, 0.26);
        burst(4160, 110, 0.48, 0.56);
        break;
      case 'flare':
        bells([587, 880, 1175], 0.075);
        burst(1400, 170, 0.45, 0.64);
        break;
      case 'jump':
        burst(420, 4000, 0.36, 0.47, 0.057);
        tone('sine', 160, 410, 0.24, 0.095);
        break;
      case 'land':
        burst(1400, 170, 0.31, 0.63);
        tone('triangle', 117, 42, 0.31, 0.24);
        break;
      case 'spin':
        // Two passes, mirrored for left and right spins.
        rush(effects, t, -0.65 * pan, 370, 2840, 0.32, 0.29, 0.135, 0.76 * pan);
        rush(effects, t + 0.17, 0.76 * pan, 1980, 330, 0.31, 0.24, 0.072, -0.35 * pan);
        break;
      case 'flip':
        burst(210, 1540, 0.43, 0.46, 0.18);
        rush(effects, t + 0.21, 0, 2960, 190, 0.4, 0.31, 0.08);
        tone('sine', 96, 330, 0.33, 0.087);
        break;
      case 'perfect':
        // A rising D minor flourish above the existing landing transient.
        tone('sine', 587, 587, 0.42, 0.12, 0.036);
        tone('sine', 880, 880, 0.44, 0.1, 0.096);
        tone('triangle', 1175, 1175, 0.48, 0.073, 0.156);
        rush(effects, t + 0.09, -0.24, 1700, 8200, 0.4, 0.075, 0.068, 0.36);
        break;
      case 'trick':
        tone('triangle', 440, 440, 0.19, 0.086, 0.03);
        tone('sine', 659, 659, 0.31, 0.112, 0.102);
        break;
      case 'bail':
        burst(2950, 240, 0.55, 0.55);
        tone('triangle', 174, 56, 0.32, 0.13);
        rush(effects, t + 0.12, -0.33, 1180, 365, 0.41, 0.32, 0.016, 0.41);
        tone('sine', 86, 34, 0.32, 0.15, 0.12);
        break;
      case 'near':
        rush(effects, t, pan * 0.4, 2300, 212, 0.38, 0.47, 0.049, pan);
        tone('sine', 610, 245, 0.17, 0.053);
        break;
      case 'edge':
        burst(3900, 970, 0.18, 0.34);
        tone('triangle', 229, 96, 0.15, 0.12);
        break;
      case 'rough':
      case 'strike':
      case 'hit':
        burst(3100, 130, 0.62, 0.95);
        tone('sawtooth', 154, 31, 0.46, 0.17);
        tone('triangle', 82, 33, 0.64, 0.32, 0.075);
        break;
      case 'crystal':
        bells([880, 1318, 1760], 0.048);
        break;
      case 'boost':
        burst(280, 3800, 1.23, 0.55, 0.23);
        tone('triangle', 92, 586, 0.75, 0.17);
        tone('sine', 215, 880, 0.6, 0.06, 0.14);
        break;
      case 'gate':
        bells([440, 587, 880], 0.096);
        break;
      case 'collapse':
      case 'fracture':
        burst(1300, 76, 1.47, 0.85, 0.02);
        for (let i = 0; i < 5; i++) tone('triangle', 165 - i * 13, 36, 0.35, 0.18, i * 0.095);
        break;
      case 'eruption':
        burst(540, 69, 3.2, 1.38, 0.12);
        tone('triangle', 82, 27, 2.6, 0.33);
        tone('sine', 57, 34, 1.84, 0.24, 0.29);
        break;
      case 'warn':
        tone('triangle', 790, 710, 0.2, 0.17);
        tone('triangle', 790, 710, 0.2, 0.17, 0.14);
        break;
      case 'win':
        bells([293.66, 369.99, 440, 587.33, 880, 1174.66], 0.106);
        tone('triangle', 146.83, 146.83, 2.2, 0.18, 0.318);
        break;
      case 'lose':
        burst(550, 93, 2.2, 0.96, 0.065);
        tone('triangle', 220, 55, 1.7, 0.2);
        tone('sine', 146.83, 37, 1.87, 0.26, 0.21);
        break;
      case 'click':
        tone('sine', 785, 580, 0.085, 0.16);
        break;
    }
  }

  return { start, setMuted, update, play };
}
