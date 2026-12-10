(() => {
  const plateId = document.body.dataset.plate;
  const plate = window.BONES_UPPER_EXTREMITY.plates.find(({ id }) => id === plateId);
  const geometry = window.BONES_UPPER_EXTREMITY_TARGETS[plateId];
  const items = plateId === 'radius-ulna'
    ? plate.bones.flatMap(bone => [bone, ...plate.landmarks.filter(item => item.bone.toLowerCase() === bone.id)])
    : [...plate.bones, ...plate.landmarks];
  const pool = items.filter(({ id }) => Object.hasOwn(geometry, id));
  const regions = pool.flatMap(item => {
    const hitAreas = geometry[item.id];
    return (Array.isArray(hitAreas[0]) ? hitAreas : [hitAreas]).map(ellipse => ({ item, ellipse }));
  });
  const canvas = document.querySelector('.plate-canvas');
  const svg = canvas.querySelector('svg');
  const pin = canvas.querySelector('.jab-pin');
  const list = document.querySelector('#target-list');
  const targetCount = document.querySelector('#target-count');
  const study = document.querySelector('#study-answer');
  const panel = document.querySelector('#quiz-panel');
  const prompt = document.querySelector('#quiz-prompt');
  const answer = document.querySelector('#quiz-answer');
  const next = document.querySelector('#next-target');
  const chanceControl = document.querySelector('#quiz-chances');
  const chanceNote = document.querySelector('#quiz-chance-note');
  const attempts = document.querySelector('#quiz-attempts');
  const progress = document.querySelector('#quiz-progress');
  const turnCount = document.querySelector('#quiz-turns');
  const score = document.querySelector('#quiz-score');
  const modes = [...document.querySelectorAll('.mode')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = null;
  let order = [];
  let completed = 0;
  let turns = 0;
  let chanceLimit = 3;
  let remaining = 3;
  let finished = false;
  let solved = false;
  let pinTimer;
  let advanceTimer;
  let pendingPin;
  let rejectionTimer;
  let pendingFeedback;
  let feedback;
  let fadeTimer;
  let removeTimer;
  const rows = new Map();
  const thresholds = { drip: 5, splatter: 10, wash: 20, reversePins: 50, bloodRun: 75, countdown: 90, bats: 100 };
  const lastThreshold = new Map();
  const pinCounts = new Map();
  const studyPanel = list.closest('aside');
  const listHeader = studyPanel.querySelector('.target-panel-head');
  const embedded = document.createElementNS(svg.namespaceURI, 'g');
  embedded.classList.add('embedded-pins');
  embedded.setAttribute('aria-hidden', 'true');
  const effects = document.createElementNS(svg.namespaceURI, 'g');
  effects.classList.add('jab-effects');
  effects.setAttribute('aria-hidden', 'true');
  const countdown = document.createElementNS(svg.namespaceURI, 'text');
  countdown.classList.add('jab-countdown');
  countdown.setAttribute('aria-hidden', 'true');
  const active = document.createElementNS(svg.namespaceURI, 'foreignObject');
  for (const [key, value] of Object.entries({ x: -132, y: -11, width: 132, height: 24 })) {
    active.setAttribute(key, value);
  }
  active.classList.add('active-pin');
  active.setAttribute('aria-hidden', 'true');
  active.append(pin);
  const clearPins = document.createElement('button');
  clearPins.type = 'button';
  clearPins.className = 'pull-pins';
  clearPins.textContent = 'PULL THE PINS';
  canvas.after(clearPins);

  function syncPinnedStudyState() {
    pinCounts.clear();
    for (const pin of embedded.children) {
      const id = pin.dataset.anatomyId;
      pinCounts.set(id, (pinCounts.get(id) ?? 0) + 1);
    }
    for (const [id, row] of rows) {
      const pinned = pinCounts.has(id);
      row.classList.toggle('is-pinned', pinned);
      row.querySelector('.pinned-label').hidden = !pinned;
    }
    targetCount.textContent = `${pinCounts.size} / ${pool.length} PINNED`;
  }

  function reveal(output, item, result = '') {
    const title = document.createElement('strong');
    title.textContent = `${result ? result + ' · ' : ''}☠ ${item.name}`;
    output.replaceChildren(title, `${item.bone} · ${item.descriptor}`);
  }

  function clearJabFeedback() {
    clearTimeout(fadeTimer);
    clearTimeout(removeTimer);
    feedback?.tag.remove();
    feedback?.row?.classList.remove('jab-highlight');
    feedback = null;
    study.textContent = '';
  }

  function positionJabTooltip() {
    if (!feedback) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const { x, y, tag } = feedback;
    const point = new DOMPoint(x, y).matrixTransform(matrix);
    const plateBounds = canvas.getBoundingClientRect();
    const viewport = window.visualViewport;
    const left = Math.max(plateBounds.left, viewport?.offsetLeft ?? 0) + 5;
    const top = Math.max(plateBounds.top, viewport?.offsetTop ?? 0) + 5;
    const right = Math.min(plateBounds.right, (viewport?.offsetLeft ?? 0) + (viewport?.width ?? document.documentElement.clientWidth)) - 5;
    const bottom = Math.min(plateBounds.bottom, (viewport?.offsetTop ?? 0) + (viewport?.height ?? document.documentElement.clientHeight)) - 5;
    if (right <= left || bottom <= top || point.x < left - 5 || point.x > right + 5 ||
        point.y < top - 5 || point.y > bottom + 5) {
      tag.style.visibility = 'hidden';
      return;
    }
    tag.style.maxWidth = `min(240px, 54%, ${right - left}px)`;
    const width = tag.offsetWidth;
    const height = tag.offsetHeight;
    const gap = 10;
    const positions = [
      [point.x + gap, point.y - gap - height],
      [point.x - gap - width, point.y - gap - height],
      [point.x + gap, point.y + gap],
      [point.x - gap - width, point.y + gap],
    ];
    const overflow = ([px, py]) => Math.max(0, left - px) + Math.max(0, px + width - right) +
      Math.max(0, top - py) + Math.max(0, py + height - bottom);
    const clamp = ([px, py]) => [Math.max(left, Math.min(right - width, px)), Math.max(top, Math.min(bottom - height, py))];
    const numberBounds = countdown.isConnected ? countdown.getBoundingClientRect() : null;
    function placementCost(position) {
      if (!numberBounds) return overflow(position);
      const [px, py] = clamp(position);
      const overlap = px < numberBounds.right + 4 && px + width > numberBounds.left - 4 &&
        py < numberBounds.bottom + 4 && py + height > numberBounds.top - 4;
      return overflow(position) + (overlap ? 10000 : 0);
    }
    const best = positions.reduce((best, candidate) => placementCost(candidate) < placementCost(best) ? candidate : best);
    const [px, py] = clamp(best);
    tag.style.left = `${px - plateBounds.left}px`;
    tag.style.top = `${py - plateBounds.top}px`;
    tag.style.visibility = height <= bottom - top ? '' : 'hidden';
  }

  function showJabTooltip(x, y, { title, subtitle }, row) {
    clearJabFeedback();
    const tag = document.createElement('div');
    tag.className = 'jab-tooltip';
    tag.setAttribute('aria-hidden', 'true');
    const heading = document.createElement('strong');
    heading.textContent = `☠ ${title}`;
    tag.append(heading, subtitle);
    canvas.append(tag);
    feedback = { x, y, tag, row };
    positionJabTooltip();

    if (row) {
      row.classList.add('jab-highlight');
      const bounds = row.getBoundingClientRect();
      const top = listHeader.getBoundingClientRect().bottom;
      const viewport = window.visualViewport;
      const viewportBottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? document.documentElement.clientHeight);
      const bottom = Math.min(viewportBottom, studyPanel.getBoundingClientRect().top + studyPanel.clientHeight);
      if (bottom - top >= bounds.height) {
        const delta = bounds.top < top ? bounds.top - top : Math.max(0, bounds.bottom - bottom);
        if (delta) studyPanel.scrollBy({ top: delta, behavior: reduced.matches ? 'instant' : 'smooth' });
      }
    }
    study.textContent = `${title}. ${subtitle}.`;
    fadeTimer = setTimeout(() => {
      if (reduced.matches) clearJabFeedback();
      else {
        tag.classList.add('is-fading');
        removeTimer = setTimeout(clearJabFeedback, 500);
      }
    }, 2600);
  }

  new ResizeObserver(positionJabTooltip).observe(canvas);
  window.addEventListener('resize', positionJabTooltip);
  window.addEventListener('scroll', positionJabTooltip, { passive: true });
  window.visualViewport?.addEventListener('resize', positionJabTooltip);
  window.visualViewport?.addEventListener('scroll', positionJabTooltip);

  function pinPose(x, y, variation = 0, alternate = false) {
    const normal = x < svg.viewBox.baseVal.width / 2 ? 162 : 18;
    const angle = (alternate ? 180 - normal : normal) + variation;
    return `translate(${x} ${y}) rotate(${angle})`;
  }

  function finishJab() {
    clearTimeout(pinTimer);
    if (!pendingPin) return;
    embedded.append(pendingPin);
    window.BonesAudio?.play('impact', pendingPin.dataset.jabResult, reduced.matches);
    const id = pendingPin.dataset.anatomyId;
    const count = (pinCounts.get(id) ?? 0) + 1;
    if (count === 1) syncPinnedStudyState();
    else pinCounts.set(id, count);
    const { e: x, f: y } = pendingPin.transform.baseVal.getItem(0).matrix;
    updateCountdown(id, count, x, y);
    punctureEffect(id, count, x, y);
    pendingPin = null;
    canvas.classList.remove('pin-active', 'jab');
    const onEmbedded = pendingFeedback;
    pendingFeedback = null;
    onEmbedded?.();
  }

  function updateCountdown(id, count, x, y) {
    countdown.getAnimations().forEach(animation => animation.cancel());
    if (count < thresholds.countdown || count >= thresholds.bats || lastThreshold.get(id) === thresholds.bats) {
      countdown.remove();
      return;
    }
    const remaining = thresholds.bats - count;
    const { width, height } = svg.viewBox.baseVal;
    const side = x < width / 2 ? 1 : -1;
    countdown.setAttribute('x', x + side * 44);
    countdown.setAttribute('y', Math.max(65, Math.min(y - 14, height - 25)));
    countdown.setAttribute('data-remaining', remaining);
    countdown.textContent = remaining;
    if (!countdown.isConnected) svg.append(countdown);
    if (!reduced.matches) countdown.animate(
      [{ opacity: .5, transform: 'scale(1.22)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 180, easing: 'ease-out' },
    );
    window.BonesAudio?.play('countdown', remaining);
  }

  function punctureEffect(id, count, x, y) {
    if (![thresholds.drip, thresholds.splatter, thresholds.wash, thresholds.bloodRun, thresholds.bats].includes(count) ||
        count <= (lastThreshold.get(id) ?? 0)) return;
    lastThreshold.set(id, count);
    effects.querySelector(`[data-anatomy-id="${id}"]`)?.remove();
    if (count === thresholds.bats) {
      celebrate('hundred-jabs');
      return;
    }
    const effect = document.createElementNS(svg.namespaceURI, 'g');
    effect.dataset.anatomyId = id;
    const { width, height } = svg.viewBox.baseVal;
    const addDrop = (cx, cy, rx, ry, angle) => {
      const drop = document.createElementNS(svg.namespaceURI, 'ellipse');
      for (const [key, value] of Object.entries({ cx, cy, rx, ry, transform: `rotate(${angle} ${cx} ${cy})` })) {
        drop.setAttribute(key, value);
      }
      effect.append(drop);
    };
    let duration;
    if (count === thresholds.drip) {
      window.BonesAudio?.play('drip');
      effect.classList.add('jab-drop');
      duration = 1800;
      addDrop(x, y + 13, 6, 10, 0);
    } else if (count === thresholds.splatter) {
      window.BonesAudio?.play('splatter');
      effect.classList.add('jab-splatter');
      duration = 2800;
      for (let i = 0; i < 44; i++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random();
        const cx = x + Math.cos(angle) * distance * width;
        const cy = y + Math.sin(angle) * distance * height;
        const size = 5 + Math.random() * 26 * (1 - distance);
        addDrop(cx, cy, size, size * (.35 + Math.random()), angle * 180 / Math.PI);
      }
    } else if (count === thresholds.wash) {
      window.BonesAudio?.play('wash');
      effect.classList.add('jab-wash');
      duration = 4800;
      const gradient = document.createElementNS(svg.namespaceURI, 'radialGradient');
      gradient.id = `wash-${id}`;
      gradient.setAttribute('cx', `${100 * x / width}%`);
      gradient.setAttribute('cy', `${100 * y / height}%`);
      for (const [offset, color, opacity] of [['0%', '#8d101b', '.66'], ['100%', '#42080e', '.28']]) {
        const stop = document.createElementNS(svg.namespaceURI, 'stop');
        stop.setAttribute('offset', offset);
        stop.setAttribute('stop-color', color);
        stop.setAttribute('stop-opacity', opacity);
        gradient.append(stop);
      }
      const wash = document.createElementNS(svg.namespaceURI, 'rect');
      wash.setAttribute('width', width);
      wash.setAttribute('height', height);
      wash.setAttribute('fill', `url(#${gradient.id})`);
      effect.append(gradient, wash);
    } else {
      effect.classList.add('jab-blood-run');
      duration = 5800;
      for (let i = 0; i < 9; i++) {
        const start = width * (i + .55) / 9;
        const size = 19 + Math.random() * 21;
        const length = height * (.24 + Math.random() * .55);
        const stream = document.createElementNS(svg.namespaceURI, 'g');
        stream.classList.add('jab-blood-stream');
        stream.style.setProperty('--run-delay', `${i * .085}s`);
        const ink = document.createElementNS(svg.namespaceURI, 'path');
        ink.setAttribute('d', 'M-1.45 0 H1.6 C1.45 .20 .55 .12 .38 .40 ' +
          'C.20 .64 .61 .77 .42 .91 C.30 1.02 -.27 1.03 -.39 .92 ' +
          'C-.54 .80 -.18 .68 -.44 .42 C-.66 .19 -1.33 .25 -1.45 0 Z');
        ink.setAttribute('transform', `translate(${start} 0) scale(${size} ${length})`);
        const trailing = document.createElementNS(svg.namespaceURI, 'ellipse');
        trailing.setAttribute('cx', start + size * .13);
        trailing.setAttribute('cy', length * 1.08);
        trailing.setAttribute('rx', size * .15);
        trailing.setAttribute('ry', size * .33);
        stream.append(ink, trailing);
        effect.append(stream);
      }
    }
    effects.append(effect);
    setTimeout(() => effect.remove(), duration);
  }

  function jab(id, x, y, onEmbedded, result = 'study') {
    pendingFeedback = null;
    finishJab();
    clearJabFeedback();
    pendingFeedback = onEmbedded;
    const offsets = [0, -9, 9, -17, 17, -5, 5, -13, 13, -21, 21];
    const alternate = (pinCounts.get(id) ?? 0) >= thresholds.reversePins;
    const pose = pinPose(x, y, offsets[embedded.childElementCount % offsets.length], alternate);
    active.setAttribute('transform', pose);
    pendingPin = active.cloneNode(true);
    pendingPin.classList.replace('active-pin', 'embedded-pin');
    pendingPin.dataset.anatomyId = id;
    pendingPin.dataset.jabResult = result;
    window.BonesAudio?.play('strike', result, reduced.matches);
    if (current) pendingPin.dataset.quizPin = '';
    if (reduced.matches) {
      finishJab();
      return;
    }
    void pin.getBoundingClientRect();
    canvas.classList.add('pin-active', 'jab');
    pinTimer = setTimeout(finishJab, 320);
  }

  function resetPins() {
    clearTimeout(pinTimer);
    pendingPin = null;
    pendingFeedback = null;
    clearJabFeedback();
    embedded.replaceChildren();
    effects.replaceChildren();
    countdown.remove();
    lastThreshold.clear();
    document.querySelectorAll('[data-bat-reason="hundred-jabs"]').forEach(swarm => swarm.remove());
    syncPinnedStudyState();
    clearTimeout(rejectionTimer);
    svg.querySelector('.incorrect')?.classList.remove('incorrect');
    canvas.classList.remove('pin-active', 'jab');
  }
  clearPins.addEventListener('click', resetPins);
  window.addEventListener('pagehide', resetPins);

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch' && !reduced.matches && !canvas.classList.contains('jab')) {
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      active.setAttribute('transform', pinPose(point.x, point.y));
      canvas.classList.add('pin-active');
    }
  });
  canvas.addEventListener('pointerleave', () => {
    if (!canvas.classList.contains('jab')) canvas.classList.remove('pin-active');
  });
  svg.addEventListener('click', (event) => {
    if (event.target === svg && current && !solved) answer.textContent = 'JAB A TARGET MARKER.';
  });

  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'target-row';
    row.dataset.studyId = item.id;
    rows.set(item.id, row);
    reveal(row, item);
    const pinnedLabel = document.createElement('small');
    pinnedLabel.className = 'pinned-label';
    pinnedLabel.textContent = 'PINNED';
    pinnedLabel.hidden = true;
    row.firstElementChild.append(pinnedLabel);
    if (!Object.hasOwn(geometry, item.id)) row.append(' · Study list only');
    list.append(row);
  }
  syncPinnedStudyState();

  for (const { item, ellipse } of regions) {
    const target = document.createElementNS(svg.namespaceURI, 'g');
    target.classList.add('anatomy-target');
    target.dataset.anatomyId = item.id;
    target.setAttribute('role', 'button');
    target.setAttribute('tabindex', '0');
    const label = `${item.name}, ${item.bone}`;
    target.setAttribute('aria-label', label);
    const [cx, cy, rx, ry] = ellipse;
    const hit = document.createElementNS(svg.namespaceURI, 'ellipse');
    hit.classList.add('target-hit-area');
    for (const [key, value] of Object.entries({ cx, cy, rx, ry })) hit.setAttribute(key, value);
    target.append(hit);
    for (const [part, radius] of [['ring', 12], ['dot', 5]]) {
      const circle = document.createElementNS(svg.namespaceURI, 'circle');
      circle.classList.add(`target-marker-${part}`);
      circle.setAttribute('aria-hidden', 'true');
      for (const [key, value] of Object.entries({ cx, cy, r: radius })) circle.setAttribute(key, value);
      target.append(circle);
    }
    const activate = () => {
      if (!current) {
        jab(item.id, cx, cy, () => showJabTooltip(cx, cy, {
          title: item.name,
          subtitle: `${item.bone} · ${item.descriptor}`,
        }, rows.get(item.id)));
      } else if (!solved) {
        turns++;
        const correct = current.id === item.id;
        if (!correct) remaining--;
        solved = correct || remaining === 0;
        clearTimeout(rejectionTimer);
        svg.querySelector('.incorrect')?.classList.remove('incorrect');
        jab(item.id, cx, cy, null, correct ? 'correct' : 'miss');
        if (correct) {
          target.classList.add('correct');
          reveal(answer, item, 'CORRECT');
        } else {
          target.classList.add('incorrect');
          rejectionTimer = setTimeout(() => target.classList.remove('incorrect'), 220);
          if (solved) reveal(answer, current, 'OUT OF CHANCES');
          else answer.textContent = Number.isFinite(remaining)
            ? `MISS. ${remaining} ${remaining === 1 ? 'CHANCE' : 'CHANCES'} LEFT.`
            : 'MISS. TRY AGAIN.';
        }
        if (solved) {
          completed++;
          if (completed === order.length) finishQuiz();
          else if (correct) advanceTimer = setTimeout(nextQuestion, 900);
          else next.disabled = false;
        }
        updateQuizStats();
      }
    };
    target.addEventListener('click', activate);
    target.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) activate();
    });
    svg.append(target);
  }
  svg.append(embedded, effects, active);

  function selectedChances() {
    const { value } = chanceControl.querySelector(':checked');
    return value === 'unlimited' ? Infinity : Number(value);
  }

  function updateQuizStats() {
    progress.textContent = `${completed} / ${order.length}`;
    turnCount.textContent = turns;
    attempts.textContent = Number.isFinite(remaining) ? remaining : '∞';
    score.textContent = turns ? Math.min(100, Math.round(100 * completed / turns)) : '—';
    chanceNote.hidden = finished || selectedChances() === chanceLimit;
  }

  function celebrate(reason) {
    window.BonesAudio?.play('riff');
    const swarm = document.createElement('div');
    swarm.className = 'bat-swarm';
    swarm.dataset.batReason = reason;
    swarm.setAttribute('aria-hidden', 'true');
    const overload = reason === 'hundred-jabs';
    if (overload || reduced.matches) {
      const badge = document.createElement('div');
      badge.className = 'bat-badge';
      const motif = document.createElement('span');
      badge.append(motif, overload ? 'VOODOO OVERLOAD · 100 JABS' : 'PERFECT 100');
      swarm.append(badge);
      setTimeout(() => badge.remove(), 3000);
    }
    document.body.append(swarm);
    if (reduced.matches) {
      swarm.classList.add('bat-swarm-static');
      setTimeout(() => swarm.remove(), 3000);
      return;
    }
    function wave(count) {
      if (!swarm.isConnected || reduced.matches) return;
      for (let i = 0; i < count; i++) {
        const bat = document.createElement('span');
        bat.className = 'flying-bat';
        bat.style.left = `${Math.random() * 100}%`;
        bat.style.setProperty('--drift', `${Math.random() * 70 - 35}vw`);
        bat.style.setProperty('--spin', `${Math.random() * 260 - 130}deg`);
        bat.style.setProperty('--size', .6 + Math.random());
        bat.style.animationDelay = `${Math.random() * .5}s`;
        bat.style.animationDuration = `${2 + Math.random() * .7}s`;
        bat.addEventListener('animationend', () => bat.remove(), { once: true });
        swarm.append(bat);
      }
    }
    wave(25);
    setTimeout(() => wave(25), 1900);
    setTimeout(() => wave(20), 3800);
    setTimeout(() => swarm.remove(), 7000);
  }

  function finishQuiz() {
    finished = true;
    next.disabled = false;
    prompt.textContent = turns === order.length ? 'PERFECT 100' : 'VOODOO COMPLETE';
    next.textContent = 'RUN IT AGAIN';
    document.querySelector('#quiz-attempts-row').hidden = true;
    if (turns === order.length) celebrate('perfect-score');
  }

  function nextQuestion() {
    clearTimeout(advanceTimer);
    svg.querySelector('.correct')?.classList.remove('correct');
    current = order[completed];
    remaining = chanceLimit = selectedChances();
    solved = false;
    next.disabled = true;
    prompt.textContent = `FIND: ${current.name}`;
    answer.textContent = 'JAB THE TARGET.';
    updateQuizStats();
  }

  function startQuiz() {
    order = [...pool];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    completed = turns = 0;
    finished = false;
    document.querySelector('#quiz-attempts-row').hidden = false;
    next.textContent = 'NEXT TARGET →';
    nextQuestion();
  }

  for (const mode of modes) {
    mode.addEventListener('click', () => {
      const quiz = mode.dataset.mode === 'quiz';
      if (quiz === Boolean(current)) return;
      clearTimeout(advanceTimer);
      for (const button of modes) {
        button.classList.toggle('active', button === mode);
        button.setAttribute('aria-pressed', String(button === mode));
      }
      pendingFeedback = null;
      clearJabFeedback();
      panel.hidden = !quiz;
      study.hidden = quiz;
      list.closest('aside').hidden = quiz;
      svg.querySelectorAll('.anatomy-target').forEach((target, i) => {
        const { item } = regions[i];
        target.setAttribute('aria-label', quiz ? `Jab target ${i + 1}` : `${item.name}, ${item.bone}`);
      });
      if (quiz) startQuiz();
      else {
        current = null;
        svg.querySelector('.correct')?.classList.remove('correct');
        svg.querySelector('.incorrect')?.classList.remove('incorrect');
      }
    });
    mode.setAttribute('aria-pressed', String(mode.dataset.mode === 'study'));
  }
  chanceControl.addEventListener('change', updateQuizStats);
  next.addEventListener('click', () => {
    if (!finished) {
      nextQuestion();
      return;
    }
    finishJab();
    embedded.querySelectorAll('[data-quiz-pin]').forEach(pin => pin.remove());
    effects.replaceChildren();
    countdown.remove();
    syncPinnedStudyState();
    document.querySelectorAll('[data-bat-reason="perfect-score"]').forEach(swarm => swarm.remove());
    startQuiz();
  });
  window.render_game_to_text = () => JSON.stringify({
    mode: current ? 'quiz' : 'study',
    prompt: current ? prompt.textContent : '',
    feedback: (current ? answer : study).textContent,
    solved,
    completed,
    turns,
    attempts: attempts.textContent,
    score: score.textContent,
    embeddedPins: embedded.childElementCount,
  });
})();
