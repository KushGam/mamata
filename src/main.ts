import './style.css';
import { EVENT } from './config';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
}

/* ------------------------------------------------------------------ */
/* Deck: horizontal pages, dots, swipe hint, keyboard                  */
/* ------------------------------------------------------------------ */

const deck = $('deck');
const pages = Array.from(deck.querySelectorAll<HTMLElement>('.page'));
const dotsNav = $('dots');
const hint = $<HTMLButtonElement>('hint');
const last = pages.length - 1;
const cards = pages.map((p) => p.querySelector<HTMLElement>('.card') as HTMLElement);
const navCount = $('nav-count');
const progress = $('progress');

let current = 0;
let opened = false;

const dots = pages.map((page, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'dot';
  const name = page.getAttribute('aria-label')?.split(': ')[1] ?? '';
  b.setAttribute('aria-label', `Go to page ${i + 1}: ${name}`);
  b.addEventListener('click', () => go(i));
  dotsNav.appendChild(b);
  return b;
});

// Stagger each card's content for the reveal animation
for (const page of pages) {
  let n = 0;
  for (const el of Array.from(page.querySelector('.card')?.children ?? [])) {
    if (el.classList.contains('deco')) continue;
    (el as HTMLElement).style.setProperty('--d', `${n++ * 90}ms`);
  }
}

function clamp(i: number): number {
  return Math.max(0, Math.min(last, i));
}

function go(i: number, instant = false): void {
  deck.scrollTo({
    left: clamp(i) * deck.clientWidth,
    behavior: instant || reduceMotion.matches ? 'auto' : 'smooth',
  });
}

function update(): void {
  current = clamp(Math.round(deck.scrollLeft / Math.max(1, deck.clientWidth)));
  dots.forEach((d, n) => {
    if (n === current) d.setAttribute('aria-current', 'true');
    else d.removeAttribute('aria-current');
  });
  // Hide the hint on the last page, or once the guest scrolls down a long page
  hint.classList.toggle('is-hidden', current === last || pages[current].scrollTop > 40);
  if (opened) pages[current].classList.add('seen');

  // Page counter + top progress line
  navCount.textContent = String(current + 1).padStart(2, '0');
  const pos = deck.scrollLeft / Math.max(1, deck.clientWidth);
  progress.style.setProperty('--progress', String((pos + 1) / pages.length));

  // 3D swipe: each card turns by how far it is from the centre of the screen
  if (!reduceMotion.matches) {
    cards.forEach((card, i) => {
      const p = Math.max(-1, Math.min(1, i - pos));
      card.style.setProperty('--p', p.toFixed(3));
      card.style.setProperty('--ap', Math.abs(p).toFixed(3));
    });
  }
}

let ticking = false;
function onScroll(): void {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    update();
  });
}
deck.addEventListener('scroll', onScroll, { passive: true });
pages.forEach((p) => p.addEventListener('scroll', onScroll, { passive: true }));
hint.addEventListener('click', () => go(current + 1));

let resizeTimer: number | undefined;
window.addEventListener('resize', () => {
  const keep = current;
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => go(keep, true), 120);
});

/* ------------------------------------------------------------------ */
/* Envelope intro                                                      */
/* ------------------------------------------------------------------ */

const intro = $('intro');
const envelope = $<HTMLButtonElement>('envelope');
deck.inert = true;

function burst(): void {
  if (reduceMotion.matches) return;
  const colors = ['#f4c6cf', '#fbe1e6', '#ffffff', '#b08a3e', '#a9c7b4', '#e79cad'];
  for (let n = 0; n < 24; n++) {
    const b = document.createElement('span');
    b.className = 'burst';
    const angle = ((-170 + Math.random() * 160) * Math.PI) / 180; // mostly upward
    const dist = 90 + Math.random() * 150;
    b.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    b.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    b.style.setProperty('--rot', `${Math.round(Math.random() * 540 - 270)}deg`);
    b.style.setProperty('--c', colors[n % colors.length]);
    b.style.setProperty('--delay', `${(0.35 + Math.random() * 0.35).toFixed(2)}s`);
    envelope.appendChild(b);
  }
}

function openEnvelope(): void {
  if (opened) return;
  opened = true;
  envelope.classList.add('opening');
  envelope.setAttribute('aria-label', 'Opening the invitation');
  burst();
  navigator.vibrate?.(12);

  window.setTimeout(
    () => {
      intro.classList.add('done');
      document.body.classList.remove('intro-open');
      deck.inert = false;
      deck.focus({ preventScroll: true });
      update();
      window.setTimeout(() => intro.remove(), 1100);
    },
    reduceMotion.matches ? 60 : 2500,
  );
}
envelope.addEventListener('click', openEnvelope);

document.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (!opened) {
    if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openEnvelope();
    }
    return;
  }
  const keys: Record<string, number> = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: last };
  if (e.key in keys) {
    e.preventDefault();
    go(keys[e.key]);
  }
});

/* ------------------------------------------------------------------ */
/* Photos: show a placeholder frame if a photo is missing              */
/* ------------------------------------------------------------------ */

for (const img of Array.from(document.querySelectorAll<HTMLImageElement>('.polaroid img'))) {
  const markMissing = () => img.closest('.polaroid')?.classList.add('missing');
  if (img.complete && img.naturalWidth === 0) markMissing();
  else img.addEventListener('error', markMissing, { once: true });
}

/* ------------------------------------------------------------------ */
/* Floating petals                                                     */
/* ------------------------------------------------------------------ */

function makePetals(): void {
  const layer = $('petals');
  layer.replaceChildren();
  if (reduceMotion.matches) return;
  const colors = ['#f4c6cf', '#fbe1e6', '#ffffff', '#f7d6dc', '#cfe5d6'];
  for (let n = 0; n < 12; n++) {
    const p = document.createElement('span');
    p.className = 'petal';
    const dur = 14 + Math.random() * 12;
    p.style.setProperty('--x', `${(Math.random() * 100).toFixed(1)}%`);
    p.style.setProperty('--s', `${(8 + Math.random() * 8).toFixed(1)}px`);
    p.style.setProperty('--c', colors[n % colors.length]);
    p.style.setProperty('--dur', `${dur.toFixed(1)}s`);
    p.style.setProperty('--delay', `${(-Math.random() * dur).toFixed(1)}s`);
    layer.appendChild(p);
  }
}
makePetals();
reduceMotion.addEventListener('change', makePetals);

/* Twinkling gold + white sparkles in the backdrop */
function makeTwinkles(): void {
  const layer = document.getElementById('twinkles');
  if (!layer) return;
  const colors = ['#e8c97f', '#ffffff', '#f3dc9c', '#ffffff', '#f7c6d1'];
  for (let n = 0; n < 18; n++) {
    const t = document.createElement('span');
    t.className = 'tw';
    const dur = 2.6 + Math.random() * 3;
    t.style.setProperty('--x', `${(Math.random() * 96 + 2).toFixed(1)}%`);
    t.style.setProperty('--y', `${(Math.random() * 92 + 4).toFixed(1)}%`);
    t.style.setProperty('--s', `${(7 + Math.random() * 9).toFixed(0)}px`);
    t.style.setProperty('--c', colors[n % colors.length]);
    t.style.setProperty('--dur', `${dur.toFixed(1)}s`);
    t.style.setProperty('--delay', `${(-Math.random() * dur).toFixed(1)}s`);
    layer.appendChild(t);
  }
}
makeTwinkles();

/* "Celebrating" chips on page 1 jump to each person's page */
for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-go]'))) {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    go(Number(a.dataset.go));
  });
}

/* ------------------------------------------------------------------ */
/* Swohrnim's page: balloons floating up behind the card               */
/* ------------------------------------------------------------------ */

const BALLOON_PATH =
  'M30 4C46 4 56 18 56 34 56 54 40 70 30 72 20 70 4 54 4 34 4 18 14 4 30 4Z';

function balloonSvg(color: string): string {
  return `<svg viewBox="0 0 60 150" focusable="false">
    <path d="M30 77c-5 12 5 20 0 32s5 18 0 30" fill="none" stroke="#b08a3e" stroke-width="1" opacity=".55"/>
    <path d="${BALLOON_PATH}" fill="${color}"/>
    <path d="${BALLOON_PATH}" fill="url(#balloonShade)"/>
    <ellipse cx="19" cy="22" rx="4.5" ry="9" fill="#fff" opacity=".55" transform="rotate(-24 19 22)"/>
    <path d="M26.5 72h7L30 78Z" fill="${color}"/>
  </svg>`;
}

/** A gold foil "6" balloon for the birthday boy. */
function sixBalloonSvg(): string {
  return `<svg viewBox="0 0 60 150" focusable="false">
    <path d="M30 82c-5 12 5 20 0 32s5 18 0 30" fill="none" stroke="#b08a3e" stroke-width="1" opacity=".6"/>
    <text x="30" y="72" text-anchor="middle" font-family="'Cormorant Garamond', Georgia, serif" font-style="italic"
      font-weight="600" font-size="96" fill="url(#foilGold)" stroke="#fff" stroke-width="2.5" paint-order="stroke">6</text>
    <path d="M27 76h6l-3 6Z" fill="#c9a256"/>
  </svg>`;
}

interface BalloonSpec {
  svg: string;
  x: number;     // % from left
  w: number;     // px width
  dur: number;   // s to rise
  rest: number;  // % from bottom when motion is reduced
}

function makeBalloons(): void {
  const layer = document.getElementById('balloons');
  if (!layer) return;
  const colors = ['#f4b6c2', '#e3c27a', '#9fc7ad', '#fffaf5', '#f29e8e', '#bfe8d2', '#f7d6dc', '#e9a3b4'];
  const specs: BalloonSpec[] = [];
  const count = 11;
  for (let n = 0; n < count; n++) {
    specs.push({
      svg: balloonSvg(colors[n % colors.length]),
      x: (n / count) * 100 + Math.random() * 6 - 3,
      w: 38 + Math.random() * 30,
      dur: 13 + Math.random() * 9,
      rest: 8 + Math.random() * 78,
    });
  }
  specs.push({ svg: sixBalloonSvg(), x: 72, w: 62, dur: 17, rest: 66 });

  for (const s of specs) {
    const el = document.createElement('div');
    el.className = 'balloon';
    el.innerHTML = s.svg;
    el.style.setProperty('--x', `${s.x.toFixed(1)}%`);
    el.style.setProperty('--w', `${s.w.toFixed(0)}px`);
    el.style.setProperty('--dur', `${s.dur.toFixed(1)}s`);
    el.style.setProperty('--delay', `${(-Math.random() * s.dur).toFixed(1)}s`);
    el.style.setProperty('--drift', `${Math.round(Math.random() * 60 - 30)}px`);
    el.style.setProperty('--sway', `${(2.4 + Math.random() * 1.8).toFixed(1)}s`);
    el.style.setProperty('--o', (0.8 + Math.random() * 0.2).toFixed(2));
    el.style.setProperty('--rest', `${s.rest.toFixed(0)}%`);
    layer.appendChild(el);
  }
}
makeBalloons();

/* ------------------------------------------------------------------ */
/* Radha's page: tap the graduation cap to toss it                     */
/* ------------------------------------------------------------------ */

function petalBurst(container: HTMLElement, ox: string, oy: string): void {
  if (reduceMotion.matches) return;
  const colors = ['#f4c6cf', '#f3dc9c', '#ffffff', '#b08a3e', '#a9c7b4', '#e79cad'];
  for (let n = 0; n < 18; n++) {
    const s = document.createElement('span');
    s.className = 'burst';
    const angle = ((-175 + Math.random() * 170) * Math.PI) / 180; // mostly upward
    const dist = 50 + Math.random() * 80;
    s.style.setProperty('--ox', ox);
    s.style.setProperty('--oy', oy);
    s.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    s.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    s.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
    s.style.setProperty('--c', colors[n % colors.length]);
    s.style.setProperty('--delay', `${(0.15 + Math.random() * 0.25).toFixed(2)}s`);
    s.addEventListener('animationend', () => s.remove(), { once: true });
    container.appendChild(s);
  }
}

function setupCapToss(): void {
  const btn = document.getElementById('toss') as HTMLButtonElement | null;
  const msg = document.getElementById('toss-msg');
  if (!btn || !msg) return;

  btn.addEventListener('click', () => {
    // Restart the toss animation on every tap
    btn.classList.remove('tossing');
    void btn.offsetWidth;
    btn.classList.add('tossing');

    msg.innerHTML = btn.dataset.msg ?? '';
    msg.classList.add('show');
    navigator.vibrate?.(12);
    petalBurst(btn.parentElement as HTMLElement, '50%', '38%');
  });
  btn.addEventListener('animationend', (e) => {
    if (e.animationName === 'cap-toss') btn.classList.remove('tossing');
  });
}
setupCapToss();

/* Mamata's interactive circuit board: close the switch, the LED blooms */
function sparks(container: HTMLElement, ox: string, oy: string): void {
  if (reduceMotion.matches) return;
  const colors = ['#fff3c9', '#f3dc9c', '#f7b8c6', '#ffffff', '#e3c27a'];
  for (let n = 0; n < 16; n++) {
    const s = document.createElement('span');
    s.className = 'burst';
    const angle = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 70;
    s.style.setProperty('--ox', ox);
    s.style.setProperty('--oy', oy);
    s.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    s.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    s.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
    s.style.setProperty('--c', colors[n % colors.length]);
    s.style.setProperty('--delay', `${(0.45 + Math.random() * 0.25).toFixed(2)}s`);
    s.addEventListener('animationend', () => s.remove(), { once: true });
    container.appendChild(s);
  }
}

function setupCircuit(): void {
  const btn = document.getElementById('circuit') as HTMLButtonElement | null;
  const msg = document.getElementById('circuit-msg');
  if (!btn || !msg) return;
  const label = btn.querySelector('.sr-only');

  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    if (label) label.textContent = on ? 'Open the circuit' : 'Close the circuit';
    msg.classList.toggle('show', on);
    msg.innerHTML = on
      ? 'Circuit complete! Congratulations, <b>Er. Mamata</b>. Your future is fully charged ⚡'
      : '';
    if (on) {
      navigator.vibrate?.([10, 40, 14]);
      // The LED sits at about 80% across, 45% down the board
      sparks(btn.parentElement as HTMLElement, '82%', '52%');
    }
  });
}
setupCircuit();

/* Mamata's circuit divider: tap / click / Enter / Space to power it on */
function setupCircuitDivider(): void {
  const wrap = document.getElementById('cdiv-wrap');
  const btn = document.getElementById('cdiv') as HTMLButtonElement | null;
  const svg = btn?.querySelector('svg');
  if (!wrap || !btn || !svg) return;
  let offTimer: number | undefined;

  const burst = (): void => {
    wrap.querySelectorAll('.burst').forEach((b) => b.remove()); // clean restart on fast taps
    if (reduceMotion.matches) return;
    const w = wrap.getBoundingClientRect();
    const r = svg.getBoundingClientRect();
    const ox = `${r.left - w.left + r.width / 2}px`;
    const oy = `${r.top - w.top + r.height / 2}px`;
    const petals = ['#f4c6cf', '#fbe1e6', '#e79cad', '#ffffff'];
    for (let n = 0; n < 26; n++) {
      const isSpark = n % 2 === 0;
      const b = document.createElement('span');
      b.className = isSpark ? 'burst spark' : 'burst';
      const angle = Math.random() * Math.PI * 2;
      const dist = (isSpark ? 40 : 30) + Math.random() * (isSpark ? 90 : 60);
      b.style.setProperty('--ox', ox);
      b.style.setProperty('--oy', oy);
      b.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      // flatten the burst vertically so it stays near the divider row
      b.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist * 0.45)}px`);
      b.style.setProperty('--rot', `${Math.round(Math.random() * 540 - 270)}deg`);
      b.style.setProperty('--c', petals[n % petals.length]);
      b.style.setProperty('--delay', `${(Math.random() * 0.2).toFixed(2)}s`);
      b.addEventListener('animationend', () => b.remove(), { once: true });
      wrap.appendChild(b);
    }
  };

  // A <button> already fires click for taps, mouse clicks, Enter and Space
  btn.addEventListener('click', () => {
    window.clearTimeout(offTimer);
    btn.classList.remove('powered');
    void btn.getBoundingClientRect(); // force a reflow so every animation restarts from the start
    btn.classList.add('powered');
    burst();
    navigator.vibrate?.([12, 30, 18]);
    offTimer = window.setTimeout(() => btn.classList.remove('powered'), reduceMotion.matches ? 1200 : 1900);
  });
}
setupCircuitDivider();

/* ------------------------------------------------------------------ */
/* RSVP details from config: date, add-to-calendar, share            */
/* ------------------------------------------------------------------ */

/** Parse 'YYYY-MM-DDTHH:mm' as a local date, or null if blank/invalid. */
function parseLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  return new Date(y, mo - 1, d, h, mi);
}

function icsStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
}

function downloadIcs(start: Date, end: Date): void {
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Paudel Family//Invitation//EN',
    'BEGIN:VEVENT',
    `UID:${icsStamp(start)}-paudel-celebration`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;TZID=America/New_York:${icsStamp(start)}`,
    `DTEND;TZID=America/New_York:${icsStamp(end)}`,
    `SUMMARY:${esc(EVENT.title)}`,
    `LOCATION:${esc(EVENT.address)}`,
    `DESCRIPTION:${esc("Celebrating Radha's and Mamata's graduations and Swohrnim's 6th birthday.")}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'paudel-celebration.ics' });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupEventDetails(): void {
  const start = parseLocal(EVENT.start);
  if (start) {
    const end = parseLocal(EVENT.end) ?? new Date(start.getTime() + 4 * 3600_000);
    const date = start.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const time = start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    $('event-when').innerHTML = `${date}<br><span class="time">${time} onwards</span>`;

    const addCal = $<HTMLButtonElement>('add-cal');
    addCal.hidden = false;
    addCal.addEventListener('click', () => downloadIcs(start, end));
  }

  if (typeof navigator.share === 'function') {
    const share = $<HTMLButtonElement>('share');
    share.hidden = false;
    share.addEventListener('click', () => {
      navigator
        .share({ title: "You're Invited · The Paudel Family", text: 'Join us to celebrate!', url: location.href })
        .catch(() => undefined); // user cancelled
    });
  }
}
setupEventDetails();

update();
