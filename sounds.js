// Short, hand-voiced sounds. Each timbre is synthesised once.
// Pitch, stereo placement and dynamics vary with the encounter. Nothing
// enters the microphone stream or the panner carrying a friend's voice.
const valleySounds = (() => {
  const samples = new Map(),
    next = new Map(),
    inside = new Map();
  let feet = new WeakMap();
  let enabled = true,
    bus,
    level;

  // Rounded attacks and soft tails, even on a phone speaker. The two
  // low-pass noise signals give the steps a little leaf and gravel texture.
  // Even the highest overtone is below 3.5 kHz. A short mono bank at
  // 16 kHz keeps both synthesis work and total storage small on a phone.
  const rate = 16000;
  const wave = (hz, t) => sin(tau * hz * t);
  const fall = (t, speed) => Math.exp(-t * speed);
  // A soft brush of fabric with a little pitch bend as the sole settles.
  // Filter the grain once per sample, keeping the scuff free of sharp hiss.
  function footfall(hz, tone, grain, overtone) {
    let brush = 0;
    return (t, low) => {
      brush += 0.29 * (low - brush);
      const phase = t + 0.012 * (1 - fall(t, 36));
      const cushion = tone * wave(hz, phase) + overtone * wave(2 * hz, phase);
      return cushion * fall(t, 19) + grain * brush * fall(t, 15);
    };
  }
  const voices = {
    // duration, attack, waveform
    moss: [0.19, 0.035, footfall(218, 0.29, 0.95, 0.03)],
    path: [0.19, 0.03, footfall(241, 0.37, 0.77, 0.055)],
    plank: [0.18, 0.027, footfall(272, 0.46, 0.5, 0.09)],
    glide: [0.44, 0.105, (t, low, air) => (air - low) * 0.46 * fall(t, 3.8)],
    cone: [
      0.25,
      0.007,
      (t, low) =>
        (0.68 * wave(204, t) +
          0.34 * wave(416, t) +
          (0.17 * wave(684, t) + 0.35 * low) * fall(t, 26)) *
        fall(t, 18),
    ],
    drop: [0.17, 0.009, (t) => wave(396 + 1230 * t, t) * fall(t, 22)],
    pip: [
      0.16,
      0.018,
      (t) => wave(748 + 520 * t, t + 0.00013 * wave(6, t)) * fall(t, 14),
    ],
    peep: [
      0.23,
      0.022,
      (t) =>
        (wave(678 - 664 * t, t) + 0.14 * wave(1356 - 1328 * t, t)) *
        fall(t, 11),
    ],
    // Two rounded pulses of the same pitched croak, with a tiny throat trill.
    frog: [
      0.36,
      0.016,
      (t) => {
        const phase = t + 0.014 * (1 - fall(t, 26)) + 0.00038 * wave(13, t);
        const pulse = fall(t, 17) + 0.52 * Math.exp(-((t - 0.155) ** 2) * 440);
        return (wave(293.66, phase) + 0.23 * wave(587.32, phase)) * pulse;
      },
    ],
    wool: [
      0.56,
      0.065,
      (t) => {
        const phase = t - 0.012 * wave(1.7, t) + 0.00092 * wave(5, t);
        return (
          (wave(366, phase) + 0.24 * wave(732, phase)) *
          (0.8 + 0.2 * wave(6, t)) *
          fall(t, 5)
        );
      },
    ],
    bell: [
      0.92,
      0.018,
      (t) =>
        (wave(587.33, t) +
          0.32 * wave(1176, t) * fall(t, 3) +
          0.09 * wave(1738, t) * fall(t, 9)) *
        fall(t, 5.5),
    ],
    reed: [
      0.56,
      0.064,
      (t, low) =>
        (wave(440, t + 0.00045 * wave(4, t)) +
          0.3 * wave(442, t) +
          0.09 * wave(880, t) +
          0.07 * low) *
        fall(t, 5.4),
    ],
    steam: [
      1.73,
      0.2,
      (t, low, air) => (0.67 * low + 0.28 * air) * fall(t, 1.52),
    ],
    wash: [
      1.32,
      0.37,
      (t, low, air) =>
        (low + 0.16 * air) * (0.62 + 0.38 * wave(1.1, t)) * fall(t, 1.9),
    ],
  };

  function sample(name) {
    if (samples.has(name)) return samples.get(name);
    const [length, attack, voice] = voices[name];
    const buffer = context.createBuffer(1, Math.ceil(length * rate), rate);
    const data = buffer.getChannelData(0);
    let low = 0,
      air = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      if (voice.length > 1) {
        const noise = Math.random() * 2 - 1;
        air += (noise - air) * 0.51;
        low += (air - low) * 0.22;
      }
      data[i] =
        voice(t, low, air) *
        smooth(t / attack) *
        smooth((length - t) / (length * 0.32));
    }
    samples.set(name, buffer);
    return buffer;
  }

  function reset() {
    bus = null;
    level = 0;
    next.clear();
    inside.clear();
    feet = new WeakMap();
  }
  function mix(initial = false) {
    // Ease down about 8 dB while a call is active, including listen-only.
    let target = 1;
    if (!enabled) target = 0;
    else if (stream) target = 0.4;
    else
      for (const player of guests.values()) {
        if (player.source) {
          target = 0.4;
          break;
        }
      }
    if (!initial && level === target) return;
    level = target;
    if (initial) bus.gain.value = target;
    else
      bus.gain.setTargetAtTime(
        level,
        context.currentTime,
        enabled ? 0.045 : 0.008,
      );
  }
  function enable(on) {
    enabled = on;
    // Prepare the small mono bank on entry or unmute. The first chime
    // should take no more time on a walking frame than the second one.
    if (enabled && context) {
      for (const name of Object.keys(voices)) sample(name);
    }
    if (bus && bus.context === context) mix();
  }
  function ready(kind, gap, userTap = false) {
    if (!enabled || !context) return false;
    if (context.state !== "running" && !userTap) return false;
    if (!bus || bus.context !== context) {
      if (bus) reset();
      bus = context.createGain();
      mix(true);
      bus.connect(context.destination);
    }
    const now = context.currentTime;
    if (now < (next.get(kind) ?? 0)) return false;
    next.set(kind, now + gap);
    return true;
  }
  function play(name, x, z, gain, pitch = 1, delay = 0) {
    const p = me.root.position,
      dx = x - p.x,
      dz = z - p.z;
    const distance = hypot(dx, dz);
    if (distance >= 16) return;
    const source = context.createBufferSource(),
      volume = context.createGain();
    source.buffer = sample(name);
    source.playbackRate.value = pitch;
    volume.gain.value =
      (gain * smooth((16 - distance) / 6)) / (1 + 0.21 * distance);
    source.connect(volume);
    if (context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = clamp(
        (dx * cos(yaw) - dz * sin(yaw)) / max(1, distance),
        -0.86,
        0.86,
      );
      volume.connect(pan).connect(bus);
    } else volume.connect(bus);
    source.start(context.currentTime + delay);
  }
  // Render one upright string set per octave on first use. Re-pitch by at
  // most six semitones, keeping the hammer and decay realistic at both ends.
  // Cache under 4 MB of mono samples, with no files to fetch on a phone.
  function pianoSample(anchor) {
    if (samples.has(anchor)) return samples.get(anchor);
    const hz = 440 * 2 ** ((anchor - 69) / 12),
      sr = 24000;
    const bass = clamp((60 - anchor) / 36, 0, 1),
      treble = clamp((anchor - 60) / 48, 0, 1);
    const duration = 6 + 2 * bass - 4.25 * treble;
    const buffer = context.createBuffer(1, Math.ceil(duration * sr), sr);
    const data = buffer.getChannelData(0);

    // Damped sinusoid by recurrence. The wound bass strings have a
    // stronger second harmonic. Upper registers use slightly detuned
    // pairs and trios with brighter, shorter-lived high partials.
    function mode(freq, amp, decay) {
      if (freq > 8100) return;
      const angle = (tau * freq) / sr,
        loss = fall(1 / sr, decay);
      const a = 2 * loss * cos(angle),
        b = loss * loss;
      let y0 = (-sin(angle) / loss) * amp,
        y1 = 0;
      const n = min(data.length, Math.ceil((7 * sr) / decay));
      for (let j = 0; j < n; j++) {
        const y = a * y1 - b * y0;
        data[j] += y;
        y0 = y1;
        y1 = y;
      }
    }
    const stiffness = 0.00013 + 0.00016 * bass + 0.0023 * treble ** 2;
    const weights = [
      0.71 - 0.39 * bass,
      0.35 + 0.28 * bass,
      0.19 + 0.22 * bass,
      0.14 + 0.17 * bass,
      0.127,
      0.069,
      0.096,
      0.064,
      0.035,
      0.044,
      0.026,
      0.031,
    ];
    for (let i = 0; i < weights.length; i++) {
      const n = i + 1,
        f = hz * n * Math.sqrt(1 + stiffness * (n * n - 1));
      const amp = weights[i];
      const decay = (0.83 - 0.36 * bass + 2.35 * treble ** 2) * (1 + i * 0.82);
      mode(f, amp * (anchor < 36 ? 1 : 0.66), decay);
      if (anchor >= 36)
        mode(f * 1.00116, amp * (anchor < 48 ? 0.34 : 0.24), decay * 0.78);
      if (anchor >= 48 && n <= 6) mode(f * 0.99908, amp * 0.14, decay * 1.15);
      mode(f, amp * 0.4, decay + 17);
    }
    // A soft felt strike, with short soundboard resonances. Fade each
    // sample cleanly at both ends to avoid clicks in long passages.
    mode(104, 0.063, 22);
    mode(194, 0.039, 32);
    let felt = 0,
      peak = 0;
    for (let i = 0; i < data.length; i++) {
      if (i < sr * 0.06) {
        felt += 0.32 * (Math.random() * 2 - 1 - felt);
        data[i] += 0.27 * felt * fall(i / sr, 82);
      }
      data[i] *=
        smooth(i / (sr * 0.004)) * smooth((data.length - i) / (sr * 0.28));
      peak = max(peak, abs(data[i]));
    }
    for (let i = 0; i < data.length; i++) data[i] /= peak;
    samples.set(anchor, buffer);
    return buffer;
  }
  function pianoNote(note, own, velocity = 0.84) {
    if (!ready("piano", 0, own)) return;
    const anchor = 12 * Math.round(note / 12);
    const voice = context.createBufferSource(),
      gain = context.createGain();
    voice.buffer = pianoSample(anchor);
    voice.playbackRate.value = 2 ** ((note - anchor) / 12);
    gain.gain.value =
      (own ? 0.175 : 0.144) * (0.059 + 0.941 * velocity ** 1.25);
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = -0.8;
    tone.frequency.value = min(
      context.sampleRate * 0.46,
      700 + 440 * 2 ** ((note - 69) / 12) * 1.1 + velocity ** 2 * 5600,
    );
    voice.connect(tone).connect(gain);
    if (context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = clamp((note - 60) * 0.006, -0.22, 0.22);
      gain.connect(pan).connect(bus);
    } else gain.connect(bus);
    const clock = context,
      start = clock.currentTime;
    voice.start(start);
    return () => {
      if (clock.state === "closed") return;
      const release = max(clock.currentTime, start + 0.083);
      gain.gain.setTargetAtTime(0, release, 0.048);
      voice.stop(release + 0.35);
    };
  }
  function chime() {
    if (!ready("chime", 0.32, true)) return;
    const { x, z } = me.root.position;
    play("drop", x, z, 0.12);
    play("drop", x, z, 0.1, 1.33, 0.13);
  }
  function step(walker, speed, night) {
    if (walker.water?.swim || walker.water?.air || walker.water?.pad) return;
    const side = walker.plantedFoot;
    if (side === feet.get(walker)) return;
    feet.set(walker, side);
    if (speed < 0.08) return;
    const own = walker === me;
    const { x, z } = walker.soles[side];
    if (!own && hypot(x - me.root.position.x, z - me.root.position.z) > 5)
      return;
    if (!ready(own ? "step" : "friend", own ? 0.1 : 0.18)) return;
    if (walker.skating)
      return play(
        "glide",
        x,
        z,
        (own ? 0.017 : 0.008) * min(1, speed / 2),
        0.96 + side * 0.09,
      );
    const wood =
      (typeof life !== "undefined" && life.room) ||
      onBridge(x, z) ||
      saunaSite.covers(x, z, 0.43);
    const name = wood ? "plank" : trailWidth(x, z) < 1.36 ? "path" : "moss";
    // Running already increases the cadence. Keep the same gentle volume.
    const strength = clamp(speed / walkSpeed, 0.4, 1) * (1 - night * 0.22);
    const pitch = (side ? 0.93 : 1) + 0.06 * Math.random();
    play(name, x, z, (own ? 0.024 : 0.013) * strength, pitch);
  }
  function move(dt, speed, night) {
    if (!enabled || context?.state !== "running") return;
    if (bus && bus.context === context) mix();
    step(me, speed, night);
    for (const g of guests.values())
      if (g.state && g.model.root.visible && !g.state.h?.mode)
        step(g.model, g.state.s, night);
  }
  // The recurring duet keeps its pitch and tempo. Other animals respond
  // to a change in behaviour, with a rest if a walker paces on a boundary.
  function animal(kind, x, z, hz) {
    if (!ready(kind, kind === "frog" ? 0.09 : kind === "splash" ? 0.27 : 2.5))
      return;
    switch (kind) {
      case "frog":
        play("frog", x, z, 0.069, hz / 293.66);
        break;
      case "duck":
        play("peep", x, z, 0.057);
        play("peep", x, z, 0.039, 1.22, 0.19);
        break;
      case "splash":
        play("drop", x, z, 0.041, 0.88 + 0.3 * Math.random());
        break;
      case "squirrel":
        play("pip", x, z, 0.037, 0.97);
        play("pip", x, z, 0.024, 1.12, 0.126);
        break;
      case "cone":
        play("cone", x, z, 0.043, 1.59);
        break;
      case "sheep":
        play("wool", x, z, 0.048);
        break;
      case "rainbow":
        play("bell", x, z, 0.021, 0.75);
        play("bell", x, z, 0.018, 1, 0.29);
        play("bell", x, z, 0.012, 1.25, 0.58);
        break;
      case "butterfly":
        play("bell", x, z, 0.014, 1.5);
        play("bell", x, z, 0.009, 2, 0.19);
        break;
    }
  }

  // One short phrase per visit, with a wider exit radius than entry.
  function visit(
    id,
    distance,
    dt,
    x = me.root.position.x,
    z = me.root.position.z,
  ) {
    const radius =
      id === "sea" ? 7 : id === "comet" ? 6 : id === "herbarium" ? 3.6 : 4.2;
    if (distance > radius + 1.6) {
      inside.delete(id);
      return;
    }
    if (distance > radius || inside.get(id) >= 0.2) return;
    const wait = (inside.get(id) || 0) + dt;
    inside.set(id, wait);
    if (wait < 0.2 || !ready(id, 12)) return;
    switch (id) {
      case "camp":
        play("reed", x, z, 0.052, 2 / 3);
        play("reed", x, z, 0.041, 0.841, 0.35);
        play("reed", x, z, 0.044, 1, 0.76);
        break;
      case "tea":
        play("drop", x, z, 0.056, 0.69);
        play("drop", x, z, 0.04, 0.86, 0.19);
        play("bell", x, z, 0.031, 1.5, 0.51);
        break;
      case "sea":
        play("wash", x, z, 0.19);
        play("bell", x, z, 0.028, 0.5, 0.38);
        play("bell", x, z, 0.022, 0.75, 0.93);
        break;
      case "comet":
        play("bell", x, z, 0.038, 1.5);
        play("bell", x, z, 0.033, 1.26, 0.34);
        play("bell", x, z, 0.052, 0.75, 0.83);
        break;
      case "theatre":
        play("reed", x, z, 0.046, 0.75);
        play("reed", x, z, 0.042, 1, 0.41);
        play("bell", x, z, 0.031, 1, 0.84);
        break;
      case "herbarium":
        play("bell", x, z, 0.018, 1.25);
        play("bell", x, z, 0.015, 1.5, 0.15);
        play("bell", x, z, 0.017, 1, 0.47);
        break;
      case "hat":
        play("drop", x, z, 0.06, 0.87);
        play("bell", x, z, 0.024, 1, 0.18);
        play("bell", x, z, 0.023, 1.5, 0.43);
        break;
    }
  }
  const melody = [0, 4, 7, 11, 9, 7, 4, 2, 0, 2, 4, 7, 4, 2, -3, -5];
  function record() {
    if (!ready("record", 0.39)) return;
    const i = Math.floor((cycle() * 1800) / 0.42) % melody.length;
    const { x, z } = me.root.position;
    play("drop", x, z, 0.075, 0.63 * 2 ** (melody[i] / 12));
    if (i % 4 === 0) play("drop", x, z, 0.048, 0.31, 0.06);
  }
  function puzzle(won, pitch) {
    if (!ready("puzzle", 0.045)) return;
    const { x, z } = me.root.position;
    if (won)
      [1, 1.25, 1.5, 2].forEach((ratio, i) =>
        play("bell", x, z, 0.052, ratio * 0.75, i * 0.135),
      );
    else play("drop", x, z, 0.044, 0.68 + 0.06 * pitch);
  }
  return {
    enable,
    reset,
    chime,
    move,
    animal,
    visit,
    record,
    pianoNote,
    puzzle,
    steam(x, z) {
      if (!ready("steam", 1.5)) return;
      play("drop", x, z, 0.035, 0.79);
      play("steam", x, z, 0.09, 1, 0.12);
    },
  };
})();
