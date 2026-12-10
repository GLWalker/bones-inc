(() => {
  const stage = document.querySelector('#skeleton-stage');
  if (!stage) return;

  const label = document.querySelector('#region-label strong');
  const pin = document.querySelector('#jab-pin');
  const targets = [...document.querySelectorAll('.target')];
  let currentTarget = null;
  let navTimer = null;

  const setLabel = (text) => {
    if (label) label.textContent = text || 'Pick a region';
  };

  const placePin = (event) => {
    const rect = stage.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    pin.style.left = `${x}px`;
    pin.style.top = `${y}px`;

    const centerX = rect.width / 2;
    const angle = x < centerX ? 18 : 162;
    pin.style.setProperty('--angle', `${angle}deg`);
    stage.classList.add('pin-active');
  };

  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    placePin(event);
  });

  stage.addEventListener('pointerleave', () => {
    if (!stage.classList.contains('jab')) {
      stage.classList.remove('pin-active');
    }
  });

  targets.forEach((target) => {
    target.addEventListener('pointerenter', () => {
      currentTarget = target;
      setLabel(target.dataset.region);
    });

    target.addEventListener('pointerleave', () => {
      currentTarget = null;
      setLabel('Pick a region');
    });

    target.addEventListener('focus', () => setLabel(target.dataset.region));
    target.addEventListener('blur', () => setLabel('Pick a region'));

  });

  document.addEventListener('click', (event) => {
    const target = event.target.closest('.target, .region-grid a');
    if (!target || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const href = target.getAttribute('href');
    if (!href) return;
    const animated = target.matches('.target') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const audible = window.BonesAudio?.door(href);
    if (!animated && !audible) {
      clearTimeout(navTimer);
      return;
    }
    event.preventDefault();
    if (animated) {
      const svg = target.closest('svg');
      const box = svg.getBoundingClientRect();
      const clientX = event.clientX || (box.left + box.width / 2);
      const clientY = event.clientY || (box.top + box.height / 2);

      placePin({ clientX, clientY });
      stage.classList.remove('jab');
      void stage.offsetWidth;
      stage.classList.add('jab');
      setLabel(`JABBED: ${target.dataset.region}`);
    }
    clearTimeout(navTimer);
    navTimer = setTimeout(() => {
      window.location.href = href;
    }, audible ? 480 : 360);
  });
})();
