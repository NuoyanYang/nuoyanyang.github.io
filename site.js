const root = document.documentElement;
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const themeToggle = document.querySelector('.theme-toggle');

function isDark() {
  return root.dataset.theme ? root.dataset.theme === 'dark' : systemTheme.matches;
}

function updateThemeButton() {
  themeToggle.setAttribute('aria-pressed', String(isDark()));
}

themeToggle.addEventListener('click', () => {
  const theme = isDark() ? 'light' : 'dark';
  root.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch { /* The choice still applies to this page. */ }
  updateThemeButton();
});
systemTheme.addEventListener('change', updateThemeButton);
updateThemeButton();
themeToggle.hidden = false;

const cats = document.querySelectorAll('.cat');
const scene = document.querySelector('.scene');
const caption = document.querySelector('#cat-status');
const yarn = document.querySelector('.yarn');
const controls = document.querySelector('.actions');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const [tuxedo, ginger] = cats;
const names = new Map([[tuxedo, 'Mi'], [ginger, 'mi']]);
let catcher = ginger;
let drag;
let activityTimer;

function clearActivity() {
  clearTimeout(activityTimer);
  drag = null;
  yarn.hidden = true;
  yarn.classList.remove('dragging');
  for (const cat of cats) {
    cat.classList.remove('catching', 'eating', 'is-petted');
  }
}

function passYarn(receiver = catcher === tuxedo ? ginger : tuxedo) {
  catcher = receiver;
  const other = receiver === tuxedo ? ginger : tuxedo;
  other.classList.remove('catching');
  yarn.style.setProperty('--position', receiver === tuxedo ? '32%' : '64%');
  receiver.classList.add('catching');
  caption.textContent = names.get(receiver) + ' caught it! Drag or tap the yarn.';
}

yarn.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  yarn.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, start: event.clientX, moved: false };
});

yarn.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  if (!drag.moved && Math.abs(event.clientX - drag.start) < 4) return;
  drag.moved = true;
  catcher.classList.remove('catching');
  yarn.classList.add('dragging');
  const bounds = scene.getBoundingClientRect();
  const offset = (event.clientX - bounds.left) / bounds.width;
  yarn.style.setProperty('--position', Math.max(12, Math.min(88, offset * 100)) + '%');
});

function finishDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const moved = drag.moved;
  drag = null;
  yarn.classList.remove('dragging');
  if (event.type === 'pointercancel') {
    passYarn(catcher);
    return;
  }
  if (!moved) {
    passYarn();
    return;
  }
  const bounds = scene.getBoundingClientRect();
  passYarn(event.clientX < bounds.left + bounds.width / 2 ? tuxedo : ginger);
}

yarn.addEventListener('pointerup', finishDrag);
yarn.addEventListener('pointercancel', finishDrag);
yarn.addEventListener('click', event => {
  // Pointer taps are handled on release so a drag can't trigger a second pass.
  if (event.detail === 0) passYarn();
});

controls.hidden = false;
controls.addEventListener('click', event => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  clearActivity();
  for (const cat of cats) cat.classList.remove('asleep');
  void scene.offsetWidth;
  if (action === 'play') {
    yarn.hidden = false;
    void yarn.offsetWidth;
    passYarn();
    if (event.detail === 0) yarn.focus({ preventScroll: true });
  } else if (action === 'feed') {
    for (const cat of cats) cat.classList.add('eating');
    caption.textContent = 'Mi and mi each get a little fish.';
    activityTimer = setTimeout(clearActivity, 1600);
  } else if (action === 'nap') {
    for (const cat of cats) cat.classList.add('asleep');
    caption.textContent = 'Two sleepy cats. Tap one to wake it up.';
  }
});

for (const cat of cats) {
  const name = names.get(cat);
  const reactions = cat === tuxedo
    ? [' leans into your hand.', ' gives you a slow blink.', ' purrs a little louder.']
    : [' wiggles both ears.', ' gives you a tiny meow.', ' asks for another scratch.'];
  let pets = 0;
  let timer;
  cat.disabled = false;
  cat.addEventListener('click', () => {
    clearActivity();
    clearTimeout(timer);
    if (cat.classList.contains('asleep')) {
      cat.classList.remove('asleep');
      caption.textContent = name + ' wakes up with a stretch.';
    } else {
      caption.textContent = name + reactions[pets];
      pets = (pets + 1) % reactions.length;
    }
    void cat.offsetWidth;
    cat.classList.add('is-petted');
    timer = setTimeout(() => cat.classList.remove('is-petted'), 900);
  });
  const head = cat.querySelector('.head');
  scene.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
    const box = head.getBoundingClientRect();
    const dx = event.clientX - box.left - box.width / 2;
    const dy = event.clientY - box.top - box.height / 2;
    const distance = Math.max(30, Math.hypot(dx, dy));
    cat.style.setProperty('--look-x', (3 * dx / distance) + 'px');
    cat.style.setProperty('--look-y', (2 * dy / distance) + 'px');
  });
  scene.addEventListener('pointerleave', () => {
    cat.style.removeProperty('--look-x');
    cat.style.removeProperty('--look-y');
  });
}

// Sample the letter shapes once. SVG inherits the active theme's text color.
function buildSignature() {
  const link = document.querySelector('.wordmark');
  const svg = link.querySelector('svg');
  const mask = document.createElement('canvas');
  mask.width = 240;
  mask.height = 50;
  const ctx = mask.getContext('2d');
  if (!ctx) return;
  ctx.font = 'bold 37px Georgia, serif';
  ctx.fillText(link.textContent.trim(), 5, 36, 230);
  const pixels = ctx.getImageData(0, 0, 240, 50).data;
  const dots = [];
  for (let y = 1; y < 50; y += 2) {
    for (let x = 1; x < 240; x += 2) {
      if (pixels[(y * 240 + x) * 4 + 3] > 80) dots.push({x, y, dx: 0, dy: 0});
    }
  }
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.append(path);
  let target;
  let frame;
  function draw() {
    frame = 0;
    let moving = false;
    const marks = dots.map(dot => {
      const dx = target ? target.x - dot.x : 0;
      const dy = target ? target.y - dot.y : 0;
      const pull = Math.max(0, 1 - Math.hypot(dx, dy) / 35) * .55;
      const stepX = (dx * pull - dot.dx) * .2;
      const stepY = (dy * pull - dot.dy) * .2;
      dot.dx += stepX;
      dot.dy += stepY;
      moving ||= Math.abs(stepX) + Math.abs(stepY) > .015;
      return 'M' + (dot.x + dot.dx).toFixed(1) + ',' + (dot.y + dot.dy - .9).toFixed(1) + 'l.9.9-.9.9-.9-.9z';
    });
    path.setAttribute('d', marks.join(''));
    if (moving) frame = requestAnimationFrame(draw);
  }
  draw();
  link.classList.add('ready');
  function release() {
    target = null;
    if (!frame) frame = requestAnimationFrame(draw);
  }
  svg.addEventListener('pointermove', event => {
    if (reducedMotion.matches || event.pointerType === 'touch') return;
    const rect = svg.getBoundingClientRect();
    target = {x: (event.clientX - rect.left) * 240 / rect.width, y: (event.clientY - rect.top) * 50 / rect.height};
    if (!frame) frame = requestAnimationFrame(draw);
  });
  svg.addEventListener('pointerleave', release);
  reducedMotion.addEventListener('change', release);
}
buildSignature();
