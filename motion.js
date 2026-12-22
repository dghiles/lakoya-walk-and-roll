(() => {
  const slider = document.querySelector('#laps');
  const result = document.querySelector('#distance');
  function updateDistance() {
    const n = Number(slider.value);
    // Twenty laps make a marathon. Round only the displayed estimate.
    const miles = (Math.round(131 * n / 10) / 10).toFixed(1);
    result.textContent = n + (n === 1 ? ' lap' : ' laps') + ' · about ' + miles + ' miles';
    slider.setAttribute('aria-valuetext', result.textContent);
    slider.style.setProperty('--progress', (n - 1) / 19 * 100 + '%');
  }
  slider.addEventListener('input', updateDistance);
  window.addEventListener('pageshow', updateDistance);
  updateDistance();
  slider.parentElement.hidden = false;

  // Align the glows with the painted bulbs in the original 973 × 370 scene.
  const scene = document.querySelector('.scene');
  const bulbs = [[15,145],[51,122],[87,136],[96,156],[73,196],[41,226],[65,251],[35,286],
    [912,114],[943,138],[965,145],[883,156],[895,176],[925,197],[939,226],[915,251],[944,286]];
  bulbs.forEach(([x, y], i) => {
    const light = document.createElement('i');
    light.style.left = x / 973 * 100 + '%';
    light.style.top = y / 370 * 100 + '%';
    light.style.animationDelay = (i * 0.47 % 2) + 's';
    scene.append(light);
  });

  const confetti = document.querySelector('.confetti');
  for (let i = 0; i < 30; i++) {
    const piece = document.createElement('i');
    piece.style.left = (i + 0.5) / 30 * 100 + '%';
    piece.style.animationDelay = (i * 73 % 440) + 'ms';
    piece.style.setProperty('--drift', (i * 37 % 90 - 45) + 'px');
    confetti.append(piece);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        entry.target.classList.add('arrive');
      });
    });
    // Hide sections until their fade starts, so they don't show for a frame first.
    document.querySelectorAll('.card, .questions').forEach(section => {
      section.classList.add('reveal');
      observer.observe(section);
    });
    observer.observe(scene);
  }
})();
