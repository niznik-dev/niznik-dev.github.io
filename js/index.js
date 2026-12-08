const sections = ['home', 'cv', 'projects'];
const aliases = {research: 'projects'};

let snowTimer = null;

function startSnow() {
  if (snowTimer) return;
  const canvas = document.getElementById('project-snow');
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(canvas.width, canvas.height);
  snowTimer = setInterval(() => {
    for (let i = 0; i < frame.data.length; i += 4) {
      frame.data[i] = frame.data[i + 1] = frame.data[i + 2] = Math.random() * 255;
      frame.data[i + 3] = 255;
    }
    ctx.putImageData(frame, 0, 0);
  }, 60);
}

function stopSnow() {
  clearInterval(snowTimer);
  snowTimer = null;
}

function renderProjects(filter) {
  const byId = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
  const active = byId[filter] ? filter : 'all';

  const chip = (id, text) =>
    `<a class="project-chip" href="#projects${id === 'all' ? '' : '/' + id}"${id === active ? ' aria-current="true"' : ''}>${text}</a>`;
  document.getElementById('project-filters').innerHTML =
    chip('all', 'All') + CATEGORIES.map(c => chip(c.id, `${c.emoji} ${c.label}`)).join('');

  const blurb = document.getElementById('project-blurb');
  blurb.textContent = byId[active]?.blurb || '';
  blurb.hidden = !blurb.textContent;

  // The TV is decorative (each gif repeats its blurb as a caption), so it's skipped entirely for reduced motion.
  const gifSrc = matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : byId[active]?.gif;
  const isSnow = gifSrc === 'snow';
  const gif = document.getElementById('project-gif');
  document.getElementById('project-tv').hidden = !gifSrc;
  document.getElementById('project-snow').hidden = !isSnow;
  gif.hidden = !gifSrc || isSnow;
  if (gifSrc && !isSnow) gif.src = gifSrc; else gif.removeAttribute('src');
  if (isSnow) startSnow(); else stopSnow();

  document.getElementById('project-cards').innerHTML = PROJECTS
    .filter(p => active === 'all' || p.cats.includes(active))
    .sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0))
    .map(p => {
      const art = p.image
        ? `<img src="${p.image}" alt="" class="project-icon" width="64" height="64">`
        : `<span class="project-icon" aria-hidden="true">${p.icon}</span>`;
      const tags = p.cats.map(id => `<a class="project-tag" href="#projects/${id}">${byId[id].emoji} ${byId[id].label}</a>`).join('');
      const live = p.live ? `<a href="${p.live}" target="_blank" rel="noopener" class="card-link action-link">Live ↗</a>` : '';
      return `<article class="project-card">
        <div class="project-head">${art}<div><h3 class="card-title">${p.name}</h3><div class="project-tags">${tags}</div></div></div>
        <p class="card-description">${p.description}</p>
        <div class="project-links">${live}<a href="${p.repo}" target="_blank" rel="noopener" class="card-link action-link">GitHub →</a></div>
      </article>`;
    }).join('');
}

function route() {
  const [raw, sub] = location.hash.slice(1).split('/');
  const section = aliases[raw] || raw;
  const target = sections.includes(section) ? section : 'home';
  sections.forEach(s =>
    document.getElementById('content-' + s).classList.toggle('d-none', s !== target)
  );
  document.querySelectorAll('.navbar .nav-link').forEach(link => {
    if (link.getAttribute('href') === '#' + target) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (target === 'projects') renderProjects(sub); else stopSnow();
  if (target === 'cv' && sub) openCvSection(sub);
}

// #cv/<section> opens that stat row and scrolls to it, so CV sections can be linked directly.
function openCvSection(name) {
  const stat = document.getElementById('cv-' + name);
  if (!stat) return;
  stat.open = true;
  stat.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
}

// Health and Shields follow Mattie's day in Princeton time, not the visitor's. Each curve is [hour, percent] keys
// over one day starting at the 9 AM wake-up (hours past 24 are after midnight), eased between keys.
// Health is full at wake and drains until bed at 1 AM, but never below 40%; sleep refills it. Shields are
// empty at wake (no coffee yet), recharge to a mid-afternoon peak, and are gone again by morning.
// Both read out of 500, the base Health and Shields of an ME3 multiplayer Human Engineer.
const GAUGE_MAX = 500;
const GAUGE_CURVES = {
  health: [[9, 100], [25, 40], [33, 100]],
  shields: [[9, 0], [14.5, 100], [25, 15], [33, 0]],
};

// ?hour=3.5 pins the clock for previewing, like ?tv= does for the TV.
const pinnedHour = parseFloat(new URLSearchParams(location.search).get('hour'));

function princetonHour() {
  if (pinnedHour >= 0 && pinnedHour < 24) return pinnedHour;
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'})
    .formatToParts(new Date());
  const get = type => Number(parts.find(p => p.type === type).value);
  return get('hour') + get('minute') / 60;
}

function curveAt(keys, hour) {
  const h = hour < keys[0][0] ? hour + 24 : hour;
  for (let i = 1; i < keys.length; i++) {
    const [h0, v0] = keys[i - 1], [h1, v1] = keys[i];
    if (h <= h1) {
      const t = (h - h0) / (h1 - h0);
      return v0 + (v1 - v0) * (1 - Math.cos(Math.PI * t)) / 2;
    }
  }
  return keys[keys.length - 1][1];
}

// One inn tune per page load, so the link doesn't change under the cursor at each minute's update.
const INN_SONGS = [
  'https://www.youtube.com/watch?v=A5fQNoAAjSo',
  'https://www.youtube.com/watch?v=JBOS5xJXNKE',
  'https://www.youtube.com/watch?v=3qidueKxhug',
  'https://www.youtube.com/watch?v=P1CsQ4s3KEg',
];
const innSong = INN_SONGS[Math.floor(Math.random() * INN_SONGS.length)];

// One status line per stretch of the day, [start hour, quote, optional link]; the last one that has started wins.
// A link turns its `text` (a prefix of the quote) into an anchor.
const STATUS_QUOTES = [
  [1, 'Resting at the inn. Progress saved.', {text: 'Resting at the inn', href: innSong}],
  [9, 'Health full. Shields offline until coffee.'],
  [12, 'Shields recharging. Afternoon me is on the way.'],
  [15, 'Peak hours. Send me your weirdest Slurm error.'],
  [18, 'Shields holding, but health has opinions.'],
  [21, 'Low health. Running on cello and YouTube.'],
];

function statusQuote(hour) {
  return STATUS_QUOTES.findLast(([start]) => hour >= start) || STATUS_QUOTES[STATUS_QUOTES.length - 1];
}

function renderQuote(el, [, quote, link]) {
  if (el.dataset.quote === quote) return;
  el.dataset.quote = quote;
  if (!link) {
    el.textContent = quote;
    return;
  }
  const a = Object.assign(document.createElement('a'), {href: link.href, target: '_blank', rel: 'noopener', textContent: link.text});
  el.replaceChildren(a, quote.slice(link.text.length));
}

function updateGauges() {
  const hour = princetonHour();
  renderQuote(document.getElementById('status-quote'), statusQuote(hour));
  for (const [stat, keys] of Object.entries(GAUGE_CURVES)) {
    const now = curveAt(keys, hour);
    const slope = curveAt(keys, (hour + 0.25) % 24) - now;
    const trend = slope > 0.3 ? 'up' : slope < -0.3 ? 'down' : '';
    document.querySelectorAll('.gauge-bar.' + stat).forEach(bar => {
      bar.style.setProperty('--fill', now.toFixed(1) + '%');
      if (trend) bar.dataset.trend = trend; else delete bar.dataset.trend;
      const num = bar.parentElement.querySelector('.gauge-num');
      if (num) num.textContent = `${Math.round(now / 100 * GAUGE_MAX)} / ${GAUGE_MAX}`;
      const arrow = bar.parentElement.querySelector('.gauge-trend');
      if (arrow) arrow.textContent = {up: '▲', down: '▼'}[trend] || '';
    });
  }
}

updateGauges();
setInterval(updateGauges, 60_000);

// Re-clicking the chip for the section already in the URL fires no hashchange, so handle it here.
document.querySelectorAll('.cv-chips a').forEach(a =>
  a.addEventListener('click', () => {
    if (a.getAttribute('href') === location.hash) openCvSection(location.hash.split('/')[1]);
  })
);

// A different TV on each page load; ?tv=crt|gamegear pins one for previewing.
const TV_STYLES = ['crt', 'gamegear'];
const pinnedTv = new URLSearchParams(location.search).get('tv');
const tv = document.getElementById('project-tv');
tv.dataset.style = TV_STYLES.includes(pinnedTv) ? pinnedTv : TV_STYLES[Math.floor(Math.random() * TV_STYLES.length)];

// Mouse-only easter egg: the Game Gear links to the real TV Tuner (the TV itself stays decorative).
if (tv.dataset.style === 'gamegear') {
  tv.title = 'The SEGA Game Gear TV Tuner';
  tv.addEventListener('click', () => window.open('https://segaretro.org/TV_Tuner', '_blank', 'noopener'));
}

window.addEventListener('hashchange', route);
route();

// Menu sounds for the stat rows, synthesized so there are no audio files. Browsers block audio until the
// visitor has clicked or typed, so nothing is attempted before that (and no AudioContext warnings).
let audio = null;
let interacted = false;
let soundOn = localStorage.getItem('cv-sound') !== 'off';
['pointerdown', 'keydown'].forEach(type => addEventListener(type, () => { interacted = true; }, {once: true, capture: true}));

let pulse = null;

// A 25% pulse wave, the thinner, buzzier tone of the Game Boy's square channels, built from its Fourier series.
function pulseWave(ctx, duty = 0.25, harmonics = 64) {
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    real[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
    imag[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (n * Math.PI);
  }
  return ctx.createPeriodicWave(real, imag);
}

function beep(notes) {
  if (!soundOn || !interacted) return;
  audio ||= new AudioContext();
  pulse ||= pulseWave(audio);
  if (audio.state === 'suspended') audio.resume();
  let t = audio.currentTime;
  for (const [freq, dur] of notes) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.setPeriodicWave(pulse);
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur);
    t += dur * 0.8;
  }
}

// Handheld-era pitches: a quick E7 tick for the cursor, a major second (A6 and B6) to open or close.
const CURSOR = [[2637, 0.03]];
const OPEN = [[1760, 0.05], [1976, 0.08]];
const CLOSE = [[1976, 0.05], [1760, 0.08]];

document.querySelectorAll('.stat, details.dossier-item, details.codex-entry').forEach(stat => {
  const summary = stat.querySelector('summary');
  summary.addEventListener('mouseenter', () => beep(CURSOR));
  summary.addEventListener('focus', () => beep(CURSOR));
  stat.addEventListener('toggle', () => beep(stat.open ? OPEN : CLOSE));
});

const soundToggle = document.getElementById('sound-toggle');
function renderSoundToggle() {
  soundToggle.textContent = soundOn ? '🔊' : '🔇';
  soundToggle.title = soundOn ? 'Menu sounds on' : 'Menu sounds off';
  soundToggle.setAttribute('aria-pressed', String(soundOn));
}
soundToggle.addEventListener('click', () => {
  soundOn = !soundOn;
  localStorage.setItem('cv-sound', soundOn ? 'on' : 'off');
  renderSoundToggle();
  beep(OPEN);
});
renderSoundToggle();

// Each stat row's ranks, oldest first: one lit block per entry, out of 12. `unlock` puts a ▲ on that block,
// like ME1's ability ranks; a later ▲ with the same name plus "Advanced" is the upgraded tier.
const TALENT_RANKS = 12;
const TALENTS = {
  positions: [
    {text: 'Postdoctoral Associate, University of Miami (2015–2016)', unlock: 'Data Wrangling: terabytes of climate model output'},
    {text: 'Application Developer, Rutgers University (2016–2017)', unlock: 'Web Development'},
    {text: 'Application Programmer, Stowers Institute for Medical Research (2017–2020)'},
    {text: 'Research Software Engineer, Colorado State University (2020–2022)', unlock: 'Research Software Engineering'},
    {text: 'Business Analyst III, Colorado Department of Revenue (2022–2023)'},
    {text: 'Research Software & Programming Analyst, Princeton University (2023–)', unlock: 'HPC Support'},
  ],
  teaching: [
    {text: 'Getting Started with the Research Computing Clusters, later From Console to Clusters (Fall 2023)', unlock: 'Workshop Instruction'},
    {text: 'Introduction to the Linux Command Line (Fall 2023)'},
    {text: 'Options for Processing Big Data for the Social Sciences and Humanities (Fall 2023)'},
    {text: 'Guest lecture, ORFE 498 (Fall 2023–2026)'},
    {text: 'Parallel Python, Fall Break bootcamp (2023–2026)', unlock: 'Parallel Computing'},
    {text: 'MPI for Python, Fall Break bootcamp (2023, 2024)'},
    {text: 'Introduction to Version Control with Git and GitHub (2024–)'},
    {text: 'Big Data, Easy Access (Spring 2024)'},
    {text: 'Connecting Visual Studio Code to the Clusters (Fall 2024 – Spring 2026)'},
    {text: 'Python Quick-Strike Learning Cohort, GradFUTURES (Fall 2024)', unlock: 'Learning Cohorts'},
    {text: 'Good Vibrations: Vibe Coding (with LLMs) Done Right (Fall 2025)', unlock: 'LLM Workshops'},
    {text: 'Not-So-Secret Agents: AI Agents for Slurm, File Ops, and HPC (Fall 2026)', unlock: 'Advanced LLM Workshops: AI agents'},
  ],
  education: [
    {text: 'BS in Computer Science and Meteorology, University of Miami (2010)', unlock: 'Dual Class'},
    {text: 'MS in Atmospheric Science, Rutgers University (2013)'},
    {text: 'PhD in Atmospheric Science, Rutgers University (2015)', unlock: 'Climate Model Analysis'},
  ],
  publications: [
    {text: 'Lintner et al., Journal of Geophysical Research (2012)'},
    {text: 'Niznik & Lintner, Journal of Climate (2013)', unlock: 'First-Author Papers'},
    {text: 'Niznik et al., Journal of Climate (2015)'},
    {text: 'Lintner et al., Journal of Geophysical Research: Atmospheres (2016)'},
    {text: 'Noh et al., Remote Sensing (2022)', unlock: 'Satellite Data'},
    {text: 'Hafner et al., Netherlands eScience Center Blog (2025)', unlock: 'Writing about LLMs'},
  ],
  service: [
    {text: 'Judge, Princeton Research Day (2023, 2024)'},
    {text: 'Reviewer, PEARC papers (2024, 2025)', unlock: 'Peer Review'},
  ],
};

for (const [id, ranks] of Object.entries(TALENTS)) {
  const track = document.querySelector(`#cv-${id} .pips`);
  if (!track) continue;
  track.replaceChildren(...Array.from({length: TALENT_RANKS}, (_, i) => {
    const block = document.createElement('span');
    const rank = ranks[i];
    block.className = 'block' + (rank ? ' on' : '') + (rank?.unlock ? ' unlock' : '');
    if (rank) block.addEventListener('mouseenter', () => showRank(i + 1, rank));
    if (rank) block.addEventListener('mouseleave', () => showTalent(track.closest('.stat').dataset.desc));
    return block;
  }));
}

function showRank(n, rank) {
  const head = Object.assign(document.createElement('span'), {className: 'desc-rank', textContent: `Rank ${n}`});
  const parts = [head, rank.text];
  if (rank.unlock) parts.push(Object.assign(document.createElement('div'), {className: 'desc-unlock', textContent: `▲ Unlocked: ${rank.unlock}`}));
  talentDesc.replaceChildren(...parts);
  talentDesc.classList.remove('is-hint');
}

// The description box under the stat list shows the row being pointed at (or focused), as in ME1's squad screen.
const talentDesc = document.getElementById('talent-desc');
const talentHint = talentDesc.textContent;
function showTalent(text) {
  talentDesc.textContent = text || talentHint;
  talentDesc.classList.toggle('is-hint', !text);
}
document.querySelectorAll('.stat').forEach(stat => {
  const summary = stat.querySelector('summary');
  summary.addEventListener('mouseenter', () => showTalent(stat.dataset.desc));
  summary.addEventListener('focus', () => showTalent(stat.dataset.desc));
});
document.querySelector('#content-cv .status-window:not(.status-header)')
  .addEventListener('mouseleave', () => showTalent(''));
showTalent('');

// Combat drones: one on the CV answers Slurm questions, one on Home gives tips about the site.
// Each click gives the next tip from its list; the bubble fades after a few seconds.
const DRONE_TIPS = {
  slurm: [
    'Pending on (Priority)? Patience. Pending on (QOSMaxCPUPerUserLimit)? Fewer jobs.',
    'Check seff <jobid> before asking for more memory.',
    'Did you module load first? It’s always the module load.',
    'A shorter --time gets you through the queue faster. Backfill loves you.',
    'squeue -u $USER. Then breathe.',
    'Login nodes are for editing, not training.',
  ],
  site: [
    'Menus here beep. The speaker up top mutes them.',
    'The note up top has a soundtrack. Ilos recommended.',
    'Health and Shields on the CV run on Princeton time.',
    'Some blocks on the CV have triangles. Point at them.',
    'Pick a category on Projects. Reload, and the TV might change.',
    'My twin on the CV tab answers Slurm questions.',
  ],
};

// Drone art, ME3 style. Gradient, pattern, and clip ids get a per-drone suffix so the two drones never share defs.
function droneArt(n) {
  const hex = [[24, 11], [35.3, 17.5], [35.3, 30.5], [24, 37], [12.7, 30.5], [12.7, 17.5]];
  const tri = [[24, 17], [30.1, 27.5], [17.9, 27.5]];
  const pts = p => p.map(xy => xy.join(',')).join(' ');
  const spokes = hex.map(([x, y], i) => {
    const [tx, ty] = tri[Math.floor(i / 2)];
    return `M${x} ${y}L${tx} ${ty}`;
  }).join('');
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <radialGradient id="drone-core-${n}">
        <stop offset="0" stop-color="#fff" stop-opacity="0.95"/>
        <stop offset="0.35" stop-color="#FFAA81" stop-opacity="0.9"/>
        <stop offset="0.75" stop-color="#FF671F" stop-opacity="0.5"/>
        <stop offset="1" stop-color="#FF671F" stop-opacity="0"/>
      </radialGradient>
      <pattern id="drone-scan-${n}" width="4" height="2.4" patternUnits="userSpaceOnUse">
        <rect width="4" height="0.8" fill="#fff"/>
      </pattern>
      <clipPath id="drone-clip-${n}"><circle cx="24" cy="24" r="13"/></clipPath>
    </defs>
    <circle class="drone-shield" cx="24" cy="24" r="19"/>
    <circle cx="24" cy="24" r="14" fill="url(#drone-core-${n})"/>
    <rect class="drone-scan" x="10" y="10" width="28" height="28" fill="url(#drone-scan-${n})" clip-path="url(#drone-clip-${n})"/>
    <g class="drone-shell"><polygon points="${pts(hex)}"/><polygon points="${pts(tri)}"/><path d="${spokes}"/></g>
    <path class="drone-arcs" d="M38 14l4-2-1 4 5-1M10 34l-4 1 2-3-5 0M36 36l3 4 1-3 3 3"/>
  </svg>`;
}

document.querySelectorAll('.drone').forEach((drone, n) => {
  drone.insertAdjacentHTML('afterbegin', droneArt(n));
  drone.addEventListener('animationend', e => {
    if (e.animationName === 'drone-zap') drone.classList.remove('is-zapping');
  });
  const says = drone.parentElement.querySelector('.drone-says');
  const text = says.querySelector('.drone-text');
  const sr = says.querySelector('.drone-sr');
  let typing = null;
  const tips = DRONE_TIPS[drone.dataset.tips] || DRONE_TIPS.site;
  let next = Math.floor(Math.random() * tips.length);
  let timer = null;
  const dismiss = () => {
    clearTimeout(timer);
    says.classList.remove('is-on');
  };
  drone.addEventListener('click', () => {
    // Typed out like a VI readout; screen readers get the whole sentence at once.
    const tip = tips[next];
    sr.textContent = tip;
    clearInterval(typing);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      text.textContent = tip;
    } else {
      let i = 0;
      text.textContent = '';
      typing = setInterval(() => {
        text.textContent = tip.slice(0, ++i);
        if (i >= tip.length) clearInterval(typing);
      }, 18);
    }
    next = (next + 1) % tips.length;
    says.classList.add('is-on');
    beep([[2349, 0.04], [2637, 0.04], [2349, 0.06]]);
    drone.classList.remove('is-zapping');
    void drone.offsetWidth;
    drone.classList.add('is-zapping');
    clearTimeout(timer);
    timer = setTimeout(dismiss, 4500);
  });
  says.querySelector('.drone-close').addEventListener('click', () => {
    dismiss();
    drone.focus();
  });
  says.addEventListener('keydown', e => { if (e.key === 'Escape') { dismiss(); drone.focus(); } });
  drone.addEventListener('keydown', e => { if (e.key === 'Escape') dismiss(); });
});

// Cursor ticks for the nav tabs and every chip. Projects re-renders its chips, so listen at the document.
document.addEventListener('mouseover', e => {
  const item = e.target.closest('.navbar .nav-link, .project-chip');
  if (item && !item.contains(e.relatedTarget)) beep(CURSOR);
});

// Recommended listening: Mass Effect tracks, each [title, YouTube URL]. The 🎵 button stays hidden while empty.
const TRACKS = [
  ['Vigil (Ilos) · ME1 · 1 hour', 'https://www.youtube.com/watch?v=Q4P-AOiGNb4'],
  ['Galaxy Map & Scanning · ME2 · 1 hour', 'https://www.youtube.com/watch?v=jqvcqe9KOW0'],
  ['The Illusive Suite · ME2', 'https://www.youtube.com/watch?v=agfzSFzbiD4'],
];

const musicToggle = document.getElementById('music-toggle');
const musicPanel = document.getElementById('music-panel');
document.getElementById('music-list').replaceChildren(...TRACKS.map(([title, url]) => {
  const li = document.createElement('li');
  li.append(Object.assign(document.createElement('a'), {href: url, target: '_blank', rel: 'noopener', textContent: title}));
  return li;
}));
musicToggle.hidden = TRACKS.length === 0;

function setMusicPanel(open) {
  musicPanel.hidden = !open;
  musicToggle.setAttribute('aria-expanded', String(open));
}
musicToggle.addEventListener('click', () => {
  setMusicPanel(musicPanel.hidden);
  beep(musicPanel.hidden ? CLOSE : OPEN);
});
document.addEventListener('click', e => {
  if (!musicPanel.hidden && !e.target.closest('.nav-tools')) setMusicPanel(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !musicPanel.hidden) {
    setMusicPanel(false);
    musicToggle.focus();
  }
});
