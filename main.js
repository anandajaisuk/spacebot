const fwd = document.getElementById('vid');
const rev = document.getElementById('rev');
const robot = document.getElementById('robot');
const stage = document.querySelector('.stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// intro -> idle -> playing -> ended -> rewinding -> idle
// Rewind plays a pre-rendered reversed clip (spacebot-rev.webm), so it is a real
// backwards animation rather than a jump cut.
let state = 'intro';
const labels = {
  intro: 'INCOMING…',
  idle: 'CLICK TO PLAY',
  playing: 'PLAYING…',
  ended: 'CLICK TO RESET',
  rewinding: 'REWINDING…',
};
function set(s){
  state = s;
  robot.setAttribute('aria-label', `SPACEBOT: ${labels[s].toLowerCase()}`);
  robot.dataset.busy = (s === 'playing' || s === 'rewinding') ? '1' : '';
  stage.classList.toggle('playing', s === 'playing');
}
const show = v => { fwd.classList.toggle('top', v === fwd); rev.classList.toggle('top', v === rev); };

function play(){
  set('playing');
  show(fwd);
  if (fwd.currentTime !== 0) fwd.currentTime = 0;
  fwd.play();
}
function rewind(){
  set('rewinding');
  // rev is parked on its frame 0 (= fwd's last frame) and already painted underneath,
  // so putting it on top is seamless
  show(rev);
  // park the forward clip on frame 0 while the reverse clip covers it
  fwd.currentTime = 0;
  rev.play().catch(() => { show(fwd); set('idle'); });
}
rev.addEventListener('error', () => { if (state === 'rewinding'){ fwd.currentTime = 0; show(fwd); set('idle'); } });

fwd.addEventListener('ended', () => set('ended'));
rev.addEventListener('ended', () => {
  const done = () => { show(fwd); rev.currentTime = 0; set('idle'); };  // re-arm rev underneath
  // swap only once the forward clip has really presented frame 0
  if (fwd.currentTime === 0 && !fwd.seeking) done();
  else { fwd.addEventListener('seeked', done, { once: true }); fwd.currentTime = 0; }
});
robot.addEventListener('click', () => {
  if (state === 'idle') play();
  else if (state === 'ended') rewind();
  // clicks while intro/playing/rewinding are ignored so each animation always finishes
});
fwd.addEventListener('loadeddata', () => { fwd.currentTime = 0; });

// page-load entrance: the package shuffles down from the top (CSS .rig animation, 3s)
set('intro');
setTimeout(() => { if (state === 'intro') set('idle'); }, reduced ? 0 : 3000);

/* ── text scramble: characters churn, then lock in left → right ── */
const GLYPHS = '█▓▒░/+<>_#=-';
const timers = new WeakMap();
function scramble(el, text, ms = 520){
  cancelAnimationFrame(timers.get(el));
  if (reduced){ el.textContent = text; return; }
  const t0 = performance.now();
  const tick = now => {
    const p = Math.min(1, (now - t0) / ms);
    const lock = Math.floor(p * text.length);
    let out = '';
    for (let i = 0; i < text.length; i++){
      const c = text[i];
      out += (i < lock || c === ' ' || c === '\n') ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (p < 1) timers.set(el, requestAnimationFrame(tick));
  };
  timers.set(el, requestAnimationFrame(tick));
}
/* typewriter with a caret */
function typeLines(container, lines, speed = 22){
  const token = (container._tok = (container._tok || 0) + 1);
  const ps = lines.map(() => container.appendChild(document.createElement('p')));
  (async () => {
    for (let i = 0; i < lines.length; i++){
      ps[i].classList.add('caret');
      for (let c = 1; c <= lines[i].length; c++){
        if (container._tok !== token) return;
        ps[i].firstChild ? ps[i].firstChild.nodeValue = lines[i].slice(0, c) : ps[i].prepend(lines[i].slice(0, c));
        await new Promise(r => setTimeout(r, reduced ? 0 : speed));
      }
      ps[i].classList.remove('caret');
    }
  })();
}

/* ── navbar: single-page views in a small spec card ── */
const metaTl = document.getElementById('metaTl');
const views = {
  product: { meta: 'TYPE: KEYCHAIN\n(ACCESSORY)', panel: null },
  specs: {
    meta: 'VIEW: SPECS\n5 ENTRIES',
    panel: { t: 'SPECS', rows: [['TYPE','KEYCHAIN'],['CLASS','ACCESSORY'],['MATERIAL','PVC'],['BUILD','V.86'],['PROD','19/10/2026']] },
  },
  log: {
    meta: 'VIEW: LOG\n3 LINES',
    panel: { t: 'LOG', lines: ['> UNIT 0086 BOOTED', '> EYES ONLINE', '> STATUS: VACUUM-SEALED,\n  WAITING FOR A CLICK.'] },
  },
};
const panel = document.getElementById('panel');
let current = 'product';
let closeTimer;

function closePanel(){
  if (!panel.classList.contains('show')) return;
  panel.classList.remove('pop');
  panel.classList.add('out');
  closeTimer = setTimeout(() => panel.classList.remove('show', 'out'), 280);
}
function openPanel(p){
  clearTimeout(closeTimer);
  panel.classList.remove('show', 'pop', 'out');
  panel.innerHTML = `<button class="x" type="button" aria-label="Close">✕</button><h2></h2><div class="body"></div>`;
  panel.querySelector('.x').addEventListener('click', () => document.querySelector('[data-view=product]').click());
  const h2 = panel.querySelector('h2'), body = panel.querySelector('.body');
  void panel.offsetWidth;                       // restart the keyframes
  panel.classList.add('show', 'pop');
  scramble(h2, p.t, 450);
  if (p.rows){
    const dl = document.createElement('dl');
    p.rows.forEach(([k, v], i) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.className = dd.className = 'row'; dt.style.setProperty('--i', i); dd.style.setProperty('--i', i);
      dt.textContent = k; dd.textContent = '';
      dl.append(dt, dd);
      setTimeout(() => scramble(dd, v, 420), 250 + i * 80);
    });
    body.append(dl);
  } else {
    setTimeout(() => typeLines(body, p.lines), 380);
  }
}

document.querySelectorAll('.slot').forEach(b => b.addEventListener('click', () => {
  const key = b.dataset.view;
  document.querySelectorAll('.slot').forEach(x => x.classList.toggle('active', x === b));
  b.classList.remove('pressed'); void b.offsetWidth; b.classList.add('pressed');
  if (key === current && panel.classList.contains('show') && views[key].panel) return;
  current = key;
  scramble(metaTl, views[key].meta);           // left-hand text re-types itself
  const v = views[key].panel;
  v ? openPanel(v) : closePanel();
}));

/* ── cart: squish, sparks, and the robot hops ── */
const cart = document.getElementById('cartBtn');
cart.addEventListener('click', () => {
  cart.classList.remove('pressed'); void cart.offsetWidth; cart.classList.add('pressed');
  cart.classList.add('done'); scramble(cart, 'ADDED', 380);
  clearTimeout(cart._t);
  cart._t = setTimeout(() => { cart.classList.remove('done'); scramble(cart, '+ + +', 300); }, 1500);
  if (reduced) return;

  const r = cart.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 9; i++){
    const s = document.createElement('span');
    s.className = 'spark'; s.textContent = i % 3 ? '+' : '■';
    s.style.left = cx + 'px'; s.style.top = cy + 'px';
    document.body.append(s);
    const a = (-90 + (i - 4) * 18) * Math.PI / 180, d = 50 + Math.random() * 40;
    s.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 24}px)) scale(.3) rotate(${(Math.random() - .5) * 240}deg)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => s.remove();
  }
  // little hop of the package, using the independent `translate` property so it
  // never fights the hover transform
  robot.animate([
    { translate: '0 0' }, { translate: '0 -18px', offset: .35 },
    { translate: '0 0', offset: .65 }, { translate: '0 -6px', offset: .82 }, { translate: '0 0' },
  ], { duration: 560, easing: 'ease-out' });
});

/* ── sound: the clip has its own audio track; the toggle just mutes both videos ── */
const snd = document.getElementById('sndBtn');
snd.addEventListener('click', () => {
  const on = snd.getAttribute('aria-pressed') !== 'true';
  snd.setAttribute('aria-pressed', on);
  snd.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  fwd.muted = rev.muted = !on;
});
