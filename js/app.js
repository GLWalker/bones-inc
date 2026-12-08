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

    target.addEventListener('click', (event) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      event.preventDefault();
      const href = target.getAttribute('href');
      const svg = target.closest('svg');
      const box = svg.getBoundingClientRect();
      const clientX = event.clientX || (box.left + box.width / 2);
      const clientY = event.clientY || (box.top + box.height / 2);

      placePin({ clientX, clientY });
      stage.classList.remove('jab');
      void stage.offsetWidth;
      stage.classList.add('jab');
      setLabel(`JABBED: ${target.dataset.region}`);

      clearTimeout(navTimer);
      navTimer = setTimeout(() => {
        window.location.href = href;
      }, 360);
    });
  });
})();
