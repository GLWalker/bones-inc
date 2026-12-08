(() => {
  const plateId = document.body.dataset.plate;
  const plate = window.BONES_UPPER_EXTREMITY.plates.find(({ id }) => id === plateId);
  const geometry = window.BONES_UPPER_EXTREMITY_TARGETS[plateId];
  const items = [...plate.bones, ...plate.landmarks];
  const pool = items.filter(({ id }) => Object.hasOwn(geometry, id));
  const canvas = document.querySelector('.plate-canvas');
  const svg = canvas.querySelector('svg');
  const pin = canvas.querySelector('.jab-pin');
  const list = document.querySelector('#target-list');
  const study = document.querySelector('#study-answer');
  const panel = document.querySelector('#quiz-panel');
  const prompt = document.querySelector('#quiz-prompt');
  const answer = document.querySelector('#quiz-answer');
  const next = document.querySelector('#next-target');
  const modes = [...document.querySelectorAll('.mode')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = null;
  let index = Math.floor(Math.random() * pool.length);
  let solved = false;
  let pinTimer;
  let pendingPin;
  let rejectionTimer;
  const embedded = document.createElementNS(svg.namespaceURI, 'g');
  embedded.classList.add('embedded-pins');
  embedded.setAttribute('aria-hidden', 'true');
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

  canvas.closest('.study-grid').before(panel);
  document.querySelector('#target-count').textContent = `${pool.length} / ${items.length} MAPPED`;

  function reveal(output, item, result = '') {
    const title = document.createElement('strong');
    title.textContent = `${result ? result + ' · ' : ''}☠ ${item.name}`;
    output.replaceChildren(title, `${item.bone} · ${item.descriptor}`);
  }

  function pinPose(x, y, variation = 0) {
    const angle = (x < svg.viewBox.baseVal.width / 2 ? 162 : 18) + variation;
    return `translate(${x} ${y}) rotate(${angle})`;
  }

  function finishJab() {
    clearTimeout(pinTimer);
    if (!pendingPin) return;
    embedded.append(pendingPin);
    pendingPin = null;
    canvas.classList.remove('pin-active', 'jab');
  }

  function jab(x, y) {
    finishJab();
    const offsets = [0, -9, 9, -17, 17, -5, 5, -13, 13, -21, 21];
    const pose = pinPose(x, y, offsets[embedded.childElementCount % offsets.length]);
    active.setAttribute('transform', pose);
    pendingPin = active.cloneNode(true);
    pendingPin.classList.replace('active-pin', 'embedded-pin');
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
    embedded.replaceChildren();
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
    if (event.target === svg && current && !solved) answer.textContent = 'MISSED · TRY AGAIN';
  });

  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'target-row';
    reveal(row, item);
    if (!Object.hasOwn(geometry, item.id)) row.append(' · Study list only');
    list.append(row);
  }

  for (const item of pool) {
    const target = document.createElementNS(svg.namespaceURI, 'g');
    target.classList.add('anatomy-target');
    target.dataset.anatomyId = item.id;
    target.setAttribute('role', 'button');
    target.setAttribute('tabindex', '0');
    const label = `${item.name}, ${item.bone}`;
    target.setAttribute('aria-label', label);
    const [cx, cy, rx, ry] = geometry[item.id];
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
    const preview = () => { if (!current) reveal(study, item); };
    const activate = () => {
      if (!current) {
        preview();
        jab(cx, cy);
      } else if (!solved) {
        solved = current === item;
        clearTimeout(rejectionTimer);
        svg.querySelector('.incorrect')?.classList.remove('incorrect');
        jab(cx, cy);
        if (solved) {
          target.classList.add('correct');
          reveal(answer, item, 'CORRECT');
          next.disabled = false;
        } else {
          target.classList.add('incorrect');
          rejectionTimer = setTimeout(() => target.classList.remove('incorrect'), 220);
          answer.textContent = 'INCORRECT · TRY AGAIN';
        }
      }
    };
    target.addEventListener('pointerenter', preview);
    target.addEventListener('focus', preview);
    target.addEventListener('click', activate);
    target.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) activate();
    });
    svg.append(target);
  }
  svg.append(embedded, active);

  function nextQuestion() {
    svg.querySelector('.correct')?.classList.remove('correct');
    current = pool[index];
    index = (index + 1) % pool.length;
    solved = false;
    next.disabled = true;
    prompt.textContent = `FIND: ${current.name} · ${current.bone}`;
    answer.textContent = '';
    prompt.setAttribute('tabindex', '-1');
    prompt.focus();
  }

  for (const mode of modes) {
    mode.addEventListener('click', () => {
      const quiz = mode.dataset.mode === 'quiz';
      if (quiz === Boolean(current)) return;
      for (const button of modes) {
        button.classList.toggle('active', button === mode);
        button.setAttribute('aria-pressed', String(button === mode));
      }
      panel.hidden = !quiz;
      study.hidden = quiz;
      list.closest('aside').hidden = quiz;
      svg.querySelectorAll('.anatomy-target').forEach((target, i) => {
        target.setAttribute('aria-label', quiz ? `Jab target ${i + 1}` : `${pool[i].name}, ${pool[i].bone}`);
      });
      if (quiz) nextQuestion();
      else {
        current = null;
        svg.querySelector('.correct')?.classList.remove('correct');
        svg.querySelector('.incorrect')?.classList.remove('incorrect');
      }
    });
    mode.setAttribute('aria-pressed', String(mode.dataset.mode === 'study'));
  }
  next.addEventListener('click', nextQuestion);
  window.render_game_to_text = () => JSON.stringify({
    mode: current ? 'quiz' : 'study',
    prompt: current ? prompt.textContent : '',
    feedback: (current ? answer : study).textContent,
    solved,
    embeddedPins: embedded.childElementCount,
  });
})();
