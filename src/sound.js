// The audio clock runs independently of the physics step. All sources are local.
export function createSound() {
  let ctx, master, ride, effects, noise, rumble, wind, grit, wash, deck, rotor, scrape, breath, throat;
  let muted = false,
    running = false,
    nextBeat = 0,
    step = 0,
    nextMix = 0,
    lastMix = 0,
    breathPhase = 0,
    strain = 0;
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
      rotor = layer('lowpass', 165, 2, 0.34);
      deck = layer('bandpass', 185, 1.65, 0);
      scrape = layer('bandpass', 820, 3.2, 0);
      breath = layer('bandpass', 1650, 2.9, 0);
      throat = layer('bandpass', 485, 3.5, 0);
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
  // Interlock the FLOW lead with the existing bass, even if a run enters
  // focus halfway through a bar. A quieter sixteenth answers across the mix.
  const lead = [4, 6, 8, 6, 4, 8, 6, 3];
  function beat(at, tick, pressure, focus, period) {
    const i = tick % 8;
    const root = roots[(tick >> 3) % roots.length];
    const f = root * pattern[i];
    if (focus > 0.04) {
      const pitch = root * lead[i];
      const side = i % 2 ? 0.42 : -0.42;
      note(ride, at, side, 'triangle', pitch * 1.015, pitch, period * 1.85, focus * 0.113, 0.015);
      note(ride, at + period * 0.5, -side, 'sine', pitch * 1.5, pitch * 1.5, period, focus * 0.053);
      if (i % 2 === 0) note(ride, at, 0, 'sine', root * 2, root, period * 1.5, focus * 0.15);
    }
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
    flowPower = 0,
    adrenaline = 0,
    slip = 0,
    drift = 0,
    hit = 0,
    training = false,
    free = false,
    balance = 0,
    gliding = false,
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
      nextBeat = nextMix = lastMix = t;
      breathPhase = strain = 0;
      if (!live) step = 0;
    }
    if (!live) return;
    const chase = !training && !free;
    const heat = chase ? clamp(1 - (s - wave) / 40) : 0;
    const pressure = chase ? Math.max(clamp(progress), clamp(1 - remaining / 20), heat) : 0;
    const focus = clamp(flowPower);
    const period = 30 / (119 + 21 * pressure + 6 * clamp(adrenaline / 100) + 18 * focus);
    if (nextBeat < t - 0.05) nextBeat = t;
    while (nextBeat < t + 0.145) {
      beat(nextBeat, step++, pressure, focus, period);
      nextBeat += period;
    }
    if (t < nextMix) return;
    nextMix = t + 1 / 30;
    const v = clamp(speed / 48);
    // Separate rail bite from sideways slip. The deeper deck resonance moves
    // underfoot as weight transfers, while airborne wind opens up in stereo.
    const side = Math.max(-1, Math.min(1, vx / 14));
    const edge = clamp(0.65 * Math.abs(lean) + 0.35 * Math.abs(side));
    const slide = clamp(Math.abs(lean - side) * 0.7 + brake + 0.85 * slip);
    const lift = clamp(Math.max(0, air) / 1.7 + wings);
    const contact = gliding ? 0 : 1 - clamp(air / 0.09 + wings);
    const load = contact * clamp(compress);
    const chatter = 0.89 + 0.11 * Math.sin(48 * t + 2.5 * Math.sin(21 * t));
    const gust = 0.84 + 0.1 * Math.sin(t * 2.8) + 0.06 * Math.sin(t * 7.3);
    const smooth = (param, value, tau = 0.066) => param?.setTargetAtTime(value, t, tau);
    const blades = free ? 0 : Math.max(clamp((68 - (s + 640)) / 22), clamp((s - 2490) / 86));
    smooth(rotor.level, blades * (0.38 + 0.35 * Math.sin(66 * t)), 0.012);
    smooth(rumble.level, 0.48 + pressure * 0.49 + heat * 0.38 + load * 0.31, 0.04);
    smooth(wind.level, (0.08 + 0.28 * v + 0.14 * lift + 0.22 * wings + 0.18 * focus) * gust);
    smooth(wind.freq, 270 + v * 520 * gust + lift * 310 + focus * 460);
    smooth(wind.pan, -0.37 - 0.32 * lift);
    smooth(wash.level, 0.13 * v + 0.14 * clamp(boost) + 0.09 * lift + 0.09 * focus);
    smooth(wash.freq, 620 + 800 * v + 800 * clamp(boost) + 490 * lift + 890 * focus);
    smooth(wash.pan, 0.37 + 0.32 * lift);
    smooth(grit.level, contact * (v * (0.065 + edge * 0.21) + slide * 0.15) * chatter, 0.025);
    smooth(grit.freq, 680 + v * 1550 + edge * 660 + 1140 * slide + 1050 * clamp(balance));
    smooth(grit.pan, side * 0.65);
    smooth(deck.level, (contact * (0.13 * v + 0.31 * edge + 0.46 * slide) + load * 0.58) * chatter, 0.023);
    smooth(deck.freq, 105 + v * 158 + edge * 72 + slide * 110 - load * 45, 0.04);
    smooth(deck.pan, side * 0.31);

    // Low rail resonance and a sharper rasp alternate as the edge chatters
    // under load. Keep the high band out of the air and off a settled board.
    const skid = clamp(drift) * contact;
    const rasp = 0.68 + 0.21 * Math.sin(61 * t) + 0.11 * Math.sin(37 * t + side);
    smooth(scrape.level, skid * (0.25 + 0.31 * v) * rasp, 0.024);
    smooth(scrape.freq, 515 + 475 * v + 365 * skid + 265 * (1 - rasp), 0.021);
    smooth(scrape.pan, side * 0.69);

    // Two close, centred resonances give the rider a short inhalation
    // and a longer, lower exhalation. Integrate cadence to avoid jumping
    // to another part of a breath as the gap or speed changes.
    const dt = Math.min(0.18, t - lastMix);
    lastMix = t;
    const exertion = clamp(0.31 * v + 0.2 * lift + 0.24 * skid + 0.14 * focus);
    const stress = clamp(exertion + Math.max(heat, clamp(balance), clamp(hit), 0.45 * pressure));
    strain += (stress - strain) * (1 - Math.exp(-dt * (stress > strain ? 4.5 : 0.8)));
    breathPhase = (breathPhase + dt * (0.26 + 0.45 * strain)) % 1;
    const inhale = Math.sin(Math.PI * clamp(breathPhase / 0.34)) ** 2;
    const exhale = Math.sin(Math.PI * clamp((breathPhase - 0.38) / 0.53)) ** 2;
    const airFlow = (0.02 + 0.21 * strain) * (inhale + 0.84 * exhale);
    smooth(breath.level, airFlow, 0.04);
    smooth(breath.freq, 1330 + 630 * inhale + 200 * strain);
    smooth(throat.level, airFlow * (1.1 + 0.8 * exhale), 0.044);
    smooth(throat.freq, 385 + 140 * inhale + 96 * exhale + 90 * strain);
  }

  function play(name, pan = 0, streak = 1) {
    if (!ctx || muted) return;
    if (!Number.isFinite(pan)) pan = 0;
    const t = ctx.currentTime;
    const tone = (wave, a, b, d, level, wait = 0) => note(effects, t + wait, pan, wave, a, b, d, level);
    const burst = (a, b, d, level, attack) => rush(effects, t, pan, a, b, d, level, attack);
    const bells = (pitches, spacing) =>
      pitches.forEach((f, i) => {
        tone('sine', f, f, 0.59, 0.18, i * spacing);
        tone('sine', 2 * f, 2 * f, 0.26, 0.049, i * spacing);
      });
    switch (name) {
      case 'grind':
        rush(ride, t, pan, 4100, 1900, 0.56, 0.27, 0.03);
        tone('triangle', 960, 1330, 0.24, 0.064);
        break;
      case 'shaft':
      case 'shutter':
      case 'crack':
        // A directional split followed by two fragments rattling free.
        rush(ride, t, pan, 3600, 390, 0.28, 0.65, 0.003);
        note(ride, t, pan, 'triangle', 236, 58, 0.53, 0.23);
        rush(ride, t + 0.09, pan, 1630, 210, 0.31, 0.52, 0.004);
        rush(ride, t + 0.24, pan, 2450, 130, 0.61, 0.31, 0.005);
        rush(ride, t, pan, 270, 75, 1.35, 0.94, 0.16);
        break;
      case 'quake':
        // The pressure front hits the helmet first, then rolls out to
        // either side. A second low impact carries on smaller speakers.
        rush(ride, t, 0, 3900, 95, 0.41, 0.89, 0.004);
        note(ride, t, 0, 'sine', 172, 34, 0.84, 0.48);
        note(ride, t + 0.066, 0, 'triangle', 108, 48, 1.13, 0.35);
        for (const dir of [-1, 1]) {
          rush(ride, t + 0.05, 0, 910, 96, 1.46, 0.64, 0.084, dir);
          rush(ride, t + 0.19, dir, 173, 63, 2.14, 0.91, 0.26, 0);
        }
        break;
      case 'spill':
        note(ride, t, 0, 'triangle', 154, 52, 0.42, 0.29);
        rush(ride, t, pan, 2400, 480, 0.6, 0.7, 0.019, -pan);
        rush(ride, t + 0.13, -pan, 650, 140, 0.95, 0.61, 0.072, pan);
        break;
      case 'recover':
        rush(ride, t, pan, 450, 1830, 0.38, 0.36, 0.072, 0);
        note(ride, t + 0.08, 0, 'triangle', 220, 440, 0.32, 0.13);
        break;
      case 'wall':
      case 'line':
        for (const [i, pitch] of [440, 659, 880].entries()) {
          note(ride, t + i * 0.059, pan, 'sine', pitch, pitch, 0.51, 0.13);
        }
        rush(ride, t, -0.5, 510, 2700, 0.52, 0.31, 0.097, 0.5);
        break;
      case 'grab':
      case 'drift':
        note(ride, t, pan, 'triangle', 294, 440, 0.23, 0.128);
        note(ride, t + 0.074, pan, 'sine', 587, 587, 0.31, 0.12);
        break;
      case 'flow':
        // A short intake followed by a low hit and a stereo opening sweep.
        rush(ride, t, 0, 170, 4100, 0.28, 0.56, 0.205);
        note(ride, t + 0.18, 0, 'sine', 155, 37, 0.63, 0.39);
        for (const dir of [-1, 1]) {
          rush(ride, t + 0.18, 0, 3700, 310, 0.96, 0.34, 0.02, dir);
          note(ride, t + 0.18, dir * 0.65, 'triangle', 146.83, 293.66 + dir * 1.5, 0.7, 0.11, 0.12);
        }
        break;
      case 'flowEnd':
        rush(ride, t, -0.4, 2200, 160, 0.43, 0.31, 0.032, 0.4);
        note(ride, t, 0, 'triangle', 293.66, 73.42, 0.48, 0.108);
        break;
      case 'rumble':
        rush(ride, t, pan, 100, 430, 1.6, 0.75, 0.36);
        for (let i = 0; i < 5; i++) {
          const at = t + 0.23 * i - 0.015 * i * i;
          note(ride, at, pan, 'triangle', 98 + 6 * i, 42, 0.33, 0.18);
          rush(ride, at, pan, 1300, 228, 0.26, 0.28);
        }
        break;
      case 'geyser':
        rush(ride, t, pan, 720, 6800, 1.15, 0.36, 0.57);
        rush(ride, t + 0.39, pan, 190, 1850, 1.13, 0.69, 0.075);
        note(ride, t + 0.39, pan, 'sine', 112, 38, 0.72, 0.26);
        break;
      case 'danger':
        for (const delay of [0, 0.14]) {
          note(ride, t + delay, pan, 'sine', 126, 48, 0.28, 0.37);
          note(ride, t + delay, pan, 'triangle', 618, 440, 0.12, 0.104);
        }
        break;
      case 'skim':
        rush(ride, t, -0.6, 220, 3600, 0.37, 0.47, 0.1, 0.65);
        note(ride, t + 0.1, pan, 'sine', 330, 880, 0.28, 0.115);
        break;
      case 'crash':
        burst(4900, 83, 1.07, 0.92);
        tone('sine', 162, 34, 0.73, 0.46);
        rush(effects, t + 0.09, -0.64, 1240, 126, 0.75, 0.57, 0.026, 0.69);
        tone('triangle', 176, 46, 0.62, 0.18, 0.16);
        break;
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
      case 'shaftExit':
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
      case 'precision':
        bells([659, 880, 1108, 1319], 0.07);
        break;
      case 'radio':
        burst(2100, 840, 0.26, 0.24);
        tone('sine', 1260, 1260, 0.095, 0.105, 0.04);
        tone('sine', 830, 830, 0.1, 0.09, 0.16);
        break;
      case 'flag':
        bells([659, 988, 1318], 0.065);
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
