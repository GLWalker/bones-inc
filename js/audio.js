(() => {
  const page = document.currentScript.dataset.audioPage;
  const Audio = window.AudioContext || window.webkitAudioContext;
  const preferenceKey = 'bones-inc:sound';
  const arrivalKey = 'bones-inc:hub-arrival';
  const header = document.querySelector('.site-header');
  if (!Audio || !header) return;

  let enabled = true;
  let hubPending = false;
  let context;
  let master;
  let noise;
  const voices = new Map();
  try {
    enabled = localStorage.getItem(preferenceKey) !== 'off';
    if (page === 'hub') {
      hubPending = sessionStorage.getItem(arrivalKey) === location.pathname;
      sessionStorage.removeItem(arrivalKey);
    }
  } catch {}

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'sound-toggle';
  toggle.setAttribute('aria-label', 'Sound');
  const controls = document.createElement('div');
  controls.className = 'sound-controls';
  const tagline = header.querySelector('.tagline');
  tagline.before(controls);
  controls.append(tagline, toggle);

  function renderToggle() {
    toggle.textContent = `SOUND: ${enabled ? 'ON' : 'OFF'}`;
    toggle.setAttribute('aria-pressed', String(enabled));
  }

  function stopVoice(voice, fade = .025) {
    const now = context.currentTime;
    voice.bus.gain.cancelScheduledValues(now);
    if (fade) voice.bus.gain.setTargetAtTime(0, now, fade / 5);
    else voice.bus.gain.setValueAtTime(0, now);
    for (const source of voice.sources) source.stop(now + fade);
  }

  function stopAll() {
    for (const group of voices.values()) {
      for (const voice of group) stopVoice(voice, 0);
    }
    voices.clear();
  }

  function startHub() {
    if (!hubPending || !enabled || context?.state !== 'running') return;
    hubPending = false;
    play('hub');
  }

  function unlock() {
    if (!enabled) return;
    if (!context) {
      try { context = new Audio(); } catch { return; }
      master = context.createGain();
      master.gain.value = .58;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -15;
      limiter.ratio.value = 7;
      master.connect(limiter).connect(context.destination);
    }
    if (context.state === 'running') {
      startHub();
    } else {
      const opening = context;
      opening.resume().then(() => {
        if (context === opening) startHub();
      }).catch(() => {});
    }
  }

  function play(cue, result, compact = false) {
    if (!enabled || !context || context.state === 'closed') return false;
    const group = ['strike', 'impact'].includes(cue) ? 'jab' : cue;
    const active = (voices.get(group) ?? []).filter(voice => voice.end > context.currentTime);
    if (cue === 'riff' && active.length) return false;
    if (active.length >= (group === 'jab' ? 4 : 1)) stopVoice(active.shift(), 0);
    const bus = context.createGain();
    bus.connect(master);
    const sources = [];
    const now = context.currentTime;
    const pitch = .96 + Math.random() * .08;
    const level = .95 + Math.random() * .10;
    let end = now;

    function voice(source, at, duration, volume, attack = .006, output = bus) {
      const envelope = context.createGain();
      const start = now + at;
      const stop = start + duration;
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.linearRampToValueAtTime(volume * level, start + attack);
      envelope.gain.exponentialRampToValueAtTime(.0001, stop);
      source.connect(envelope).connect(output);
      source.start(start);
      source.stop(stop);
      sources.push(source);
      end = Math.max(end, stop);
      source.onended = () => {
        source.disconnect();
        envelope.disconnect();
        source.onended = null;
        if (sources.every(node => node.onended === null)) bus.disconnect();
      };
    }

    function tone(type, frequency, at, duration, volume, attack, output, detune = 0) {
      const source = context.createOscillator();
      source.type = type;
      source.frequency.value = frequency * pitch;
      source.detune.value = detune;
      voice(source, at, duration, volume, attack, output);
    }

    function grit(type, frequency, at, duration, volume, attack, peak, endFrequency = frequency) {
      if (!noise) {
        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = duration > 2;
      source.playbackRate.value = pitch;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.Q.value = peak;
      filter.frequency.setValueAtTime(frequency * pitch, now + at);
      filter.frequency.exponentialRampToValueAtTime(endFrequency * pitch, now + at + duration);
      filter.connect(bus);
      voice(source, at, duration, volume, attack, filter);
    }

    if (cue === 'strike') {
      grit('bandpass', 600, compact ? 0 : .2, compact ? .065 : .115, .24, compact ? .03 : .055, .85, 3500);
    } else if (cue === 'impact') {
      const at = compact ? .055 : 0;
      grit('bandpass', 2700, at, .085, .57, .003, 1.4, 1300);
      tone('sine', 81, at, .115, .62);
      tone('triangle', 911, at, .072, .21);
      if (result === 'correct') {
        tone('triangle', 130, at + .066, .19, .24);
        tone('sine', 309, at + .072, .16, .13);
      } else if (result === 'miss') {
        tone('triangle', 104, at + .051, .093, .23);
      }
    } else if (cue === 'drip') {
      grit('bandpass', 550, .018, .14, .21, .015, 3, 125);
      tone('sine', 78, .021, .13, .18);
    } else if (cue === 'splatter') {
      for (let i = 0; i < 5; i++) {
        grit('lowpass', 1350 - i * 155, i * .048, .20, .33 / (1 + i * .25), .015, .8, 230);
      }
      tone('sine', 53, 0, .31, .31);
    } else if (cue === 'wash') {
      tone('sawtooth', 48, 0, 1.9, .09, .49);
      tone('triangle', 51, 0, 1.8, .18, .5);
      grit('lowpass', 190, 0, 1.92, .48, .64, .7, 95);
    } else if (cue === 'countdown') {
      const final = result === 1;
      const frequency = final ? 44 : result <= 5 ? 57 : 75;
      tone('triangle', frequency, 0, final ? .24 : .15, final ? .22 : .15);
      tone('sine', frequency * 2.63, .008, .105, .065);
      if (final) tone('triangle', frequency * 1.414, .025, .19, .13);
    } else if (cue === 'door') {
      grit('bandpass', 170, 0, .235, .68, .05, 5, 780);
      tone('triangle', 113, .013, .223, .18, .062);
      grit('lowpass', 2600, .235, .24, .62, .003, 1, 160);
      tone('sine', 59, .235, .22, .82);
      tone('triangle', 97, .248, .18, .28);
    } else if (cue === 'hub') {
      grit('lowpass', 112, 0, 12.95, .28, 1.25, 1, 62);
      grit('lowpass', 165, 7.35, 5.6, .35, .58, .7, 54);
      for (const [at, strike] of [[1.5, 112], [4.9, 112], [8.9, 112]]) {
        grit('bandpass', 980, at, .16, .09, .008, 1.8, 410);
        // Heavy bell: a long hum under a minor-third partial and short metal overtones.
        for (const [ratio, gain, decay] of [
          [.5, .20, 5.2], [1, .24, 4.6], [1.19, .12, 3.7],
          [1.5, .07, 2.9], [2, .09, 2.3], [2.41, .045, 1.3], [3.04, .028, .72],
        ]) {
          tone('sine', strike * ratio, at, Math.min(decay, 12.95 - at), gain, .012);
        }
      }
    } else if (cue === 'riff') {
      // Original low pedal with clipped pick attacks and ringing chord accents.
      const drive = context.createWaveShaper();
      drive.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(4 * (i / 511.5 - 1)));
      drive.oversample = '2x';
      const cabinet = context.createBiquadFilter();
      cabinet.type = 'lowpass';
      cabinet.frequency.value = 1820;
      cabinet.Q.value = .65;
      drive.connect(cabinet).connect(bus);
      for (const [at, midi, duration, muted = false] of [
        [0, 39, .69], [.72, 39, .16, true], [1, 39, .18, true],
        [1.26, 42, .35], [1.74, 39, .16, true], [2.02, 39, .19, true],
        [2.28, 36, .69], [3.04, 39, .18, true], [3.27, 39, .18, true],
        [3.62, 38, .48], [4.18, 39, .18, true], [4.46, 39, .16, true],
        [4.72, 42, .31], [5.17, 39, 1.75],
      ]) {
        const root = 440 * 2 ** ((midi - 69) / 12);
        tone('sawtooth', root, at, duration, .22, .016, drive, -6);
        tone('sawtooth', root, at + .008, duration - .008, .20, .02, drive, 7);
        if (!muted) tone('triangle', root * 2 ** (7 / 12), at + .012, duration - .012, .24, .014, drive);
        tone('sine', root / 2, at, duration, muted ? .10 : .15, .014);
        grit('bandpass', 1200, at, .048, muted ? .21 : .13, .003, .8, 510);
      }
    }
    if (!sources.length) {
      bus.disconnect();
      return false;
    }
    active.push({ bus, sources, end });
    voices.set(group, active);
    return true;
  }

  function activate(event) {
    if (!event.isTrusted || event.target.closest?.('.sound-toggle')) return;
    if (page === 'hub' && event.target.closest?.('a[href]')) {
      if (event.type === 'click' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
        hubPending = false;
        for (const voice of voices.get('hub') ?? []) stopVoice(voice, .075);
      }
      return;
    }
    if (navigator.userActivation?.isActive !== false) unlock();
  }

  for (const event of ['pointerdown', 'keydown', 'click']) document.addEventListener(event, activate, true);
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch {}
    renderToggle();
    if (enabled) unlock();
    else if (context) stopAll();
  });
  window.addEventListener('pagehide', () => {
    hubPending = false;
    if (!context) return;
    context.close().catch(() => {});
    context = master = noise = null;
    voices.clear();
  });
  window.addEventListener('pageshow', () => {
    try {
      enabled = localStorage.getItem(preferenceKey) !== 'off';
      if (!enabled && context) stopAll();
      renderToggle();
    } catch {}
  });
  window.BonesAudio = {
    play,
    door(href) {
      if (page !== 'home' || !enabled) return false;
      const path = new URL(href, location.href).pathname;
      if (path.endsWith('/anatomy/upper-extremity.html')) {
        try { sessionStorage.setItem(arrivalKey, path); } catch {}
      }
      return play('door');
    },
  };
  renderToggle();
  if (hubPending && navigator.userActivation?.hasBeenActive) unlock();
})();
