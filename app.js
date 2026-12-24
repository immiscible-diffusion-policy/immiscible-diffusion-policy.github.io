const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const play = video => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };
const load = video => { if (!video.getAttribute('src')) video.src = video.dataset.src; };

/* ---------- Films: load near the viewport, play while visible, click to pause ---------- */
const films = $$('video[data-src]');
const partner = new Map();
$$('.pair').forEach(pair => {
  const [a, b] = $$('video', pair);
  partner.set(a, b); partner.set(b, a);
  // Both clips of a comparison start together, rest on the outcome, then restart together.
  [a, b].forEach(video => video.addEventListener('ended', () => {
    const other = partner.get(video);
    if (!other.ended && !other.error && !other.paused) return;
    setTimeout(() => [a, b].forEach(v => {
      v.currentTime = 0;
      if (v.dataset.visible && !v.dataset.held) play(v);
    }), 900);
  }));
});
const toggle = video => {
  if (video.controls) return;
  const group = partner.has(video) ? [video, partner.get(video)] : [video];
  const pause = !video.paused;
  group.forEach(v => {
    load(v);
    if (pause) { v.dataset.held = '1'; v.pause(); } else { delete v.dataset.held; play(v); }
  });
};
films.forEach(video => {
  video.addEventListener('click', () => toggle(video));
  video.addEventListener('keydown', event => {
    if ((event.key === ' ' || event.key === 'Enter') && !video.controls) { event.preventDefault(); toggle(video); }
  });
});
if ('IntersectionObserver' in window) {
  const loader = new IntersectionObserver(entries => entries.forEach(({isIntersecting, target}) => {
    if (isIntersecting) { target.preload = 'auto'; load(target); loader.unobserve(target); }
  }), {rootMargin: '700px 0px'});
  const player = new IntersectionObserver(entries => entries.forEach(({isIntersecting, target}) => {
    if (isIntersecting) {
      target.dataset.visible = '1';
      if (!target.dataset.held && !target.controls) { load(target); play(target); }
    } else {
      delete target.dataset.visible;
      target.pause();
    }
  }), {threshold: 0.2});
  films.forEach(video => {
    if (reduced.matches) video.dataset.held = '1'; else loader.observe(video);
    player.observe(video);
  });
} else {
  films.forEach(video => { load(video); video.controls = true; });
}

/* The header button swaps the silent loop for the narrated video. */
$('#full-video').addEventListener('click', event => {
  event.preventDefault();
  const film = $('#hero-film');
  if (!film.classList.contains('full')) {
    film.classList.add('full');
    film.loop = false; film.muted = false; film.controls = true;
    film.removeAttribute('poster');
    film.src = 'assets/demo.mp4';
  }
  film.scrollIntoView({behavior: reduced.matches ? 'auto' : 'smooth', block: 'center'});
  play(film);
});

/* ---------- Method: the numbered steps drive the film ---------- */
{
  const film = $('#method-film'), control = $('#method-play'), steps = $$('.steps [data-t]');
  const times = steps.map(step => Number(step.dataset.t));
  const mark = () => {
    let current = 0;
    times.forEach((t, i) => { if (film.currentTime >= t - 0.05) current = i; });
    steps.forEach((step, i) => {
      step.classList.toggle('on', i === current);
      if (i === current) step.setAttribute('aria-current', 'step'); else step.removeAttribute('aria-current');
    });
  };
  const label = () => { control.textContent = film.paused ? 'Play' : 'Pause'; };
  steps.forEach((step, i) => step.addEventListener('click', () => {
    load(film);
    delete film.dataset.held;
    const seek = () => { film.currentTime = times[i]; mark(); play(film); };
    if (film.readyState) seek(); else film.addEventListener('loadedmetadata', seek, {once: true});
  }));
  control.addEventListener('click', () => toggle(film));
  film.addEventListener('timeupdate', mark);
  film.addEventListener('play', label);
  film.addEventListener('pause', label);
  mark(); label();
}

/* ---------- Bars: start from the demonstrations, move to the result once seen ---------- */
const onceSeen = (element, threshold, run) => {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); run(); }
  }, {threshold});
  observer.observe(element);
};
if ('IntersectionObserver' in window && !reduced.matches) {
  $$('.split, .bars').forEach(element => {
    element.classList.add('wait');
    onceSeen(element, 0.9, () => element.classList.remove('wait'));
  });
}

/* ---------- Training curves, drawn from the data behind Fig. 5 ---------- */
const NS = 'http://www.w3.org/2000/svg';
const svg = (name, attributes = {}, parent, text) => {
  const element = document.createElementNS(NS, name);
  for (const key in attributes) element.setAttribute(key, attributes[key]);
  if (text !== undefined) element.textContent = text;
  if (parent) parent.append(element);
  return element;
};
const BLUE = ['#4a61cf', '#8998e0', '#b7c0ec', '#dbdff5'], ORANGE = ['#ec9335', '#f3b97c', '#f7d4ae', '#fbe9d7'];
const at = (rows, x, column = 1) => {
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if (x <= b[0]) return a[column] + (b[column] - a[column]) * (x - a[0]) / (b[0] - a[0]);
  }
  return rows[rows.length - 1][column];
};
const percent = value => `${(value * 100).toFixed(1)}%`;
let clipId = 0;

function frame(host, panel, title, height, label) {
  const W = 380, H = height, box = {l: 46, r: W - 16, t: 34, b: H - 44};
  const root = svg('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label}, host);
  const X = e => box.l + (box.r - box.l) * e / panel.last, Y = v => box.b - (box.b - box.t) * v;
  svg('text', {x: box.l, y: 18, 'font-size': 16, 'font-weight': 600}, root, title);
  const id = `reveal-${++clipId}`;
  const rect = svg('rect', {x: box.l, y: 0, width: 0, height: H}, svg('clipPath', {id}, root));
  const axis = () => {
    for (let e = 0; e <= panel.last; e += panel.tick) {
      svg('line', {x1: X(e), x2: X(e), y1: box.b, y2: box.b + 5, stroke: '#0d0f14'}, root);
      svg('text', {x: X(e), y: box.b + 20, 'font-size': 13, 'text-anchor': 'middle'}, root, e);
    }
    svg('text', {x: (box.l + box.r) / 2, y: H - 6, 'font-size': 13, 'text-anchor': 'middle'}, root, 'Training epoch');
    svg('path', {d: `M${box.l} ${box.t - 6}V${box.b}H${box.r}`, fill: 'none', stroke: '#0d0f14', 'stroke-width': 1.2}, root);
    [0, 0.5, 1].forEach(v => svg('text', {x: box.l - 7, y: Y(v) + 4.5, 'font-size': 13, 'text-anchor': 'end'}, root, `${v * 100}%`));
  };
  const activation = () => svg('line', {x1: X(panel.activation), x2: X(panel.activation), y1: box.t - 6, y2: box.b,
    stroke: '#595959', 'stroke-width': 1.6, 'stroke-dasharray': '6 4', opacity: 0}, root);
  return {root, box, X, Y, W, clip: `url(#${id})`, rect, axis, activation};
}

// The Push-T block rides on our curve; it turns as training proceeds.
const T_BLOCK = 'M-10 -9H10V-2.5H3.3V10H-3.3V-2.5H-10Z';

function linePanel(host, panel) {
  const end = key => percent(at(panel[key].mean, panel.last));
  const f = frame(host, panel, panel.name, 290,
    `${panel.name}: the dominant behavior ends at ${end('vanilla')} of rollouts for vanilla and ${end('ours')} for Immiscible`);
  const {root, X, Y, box} = f;
  [0.5, 1].forEach(v => svg('line', {x1: box.l, x2: box.r, y1: Y(v), y2: Y(v), stroke: '#e3e5ea'}, root));
  const dash = f.activation();
  const area = svg('g', {'clip-path': f.clip}, root);
  const series = [['vanilla', BLUE[0], 2.4], ['ours', ORANGE[0], 3.6]].map(([key, color, width]) => {
    const {mean, band} = panel[key];
    const up = band.map(([e, , hi]) => `${X(e)} ${Y(hi)}`), down = band.map(([e, lo]) => `${X(e)} ${Y(lo)}`).reverse();
    svg('path', {d: `M${up.join('L')}L${down.join('L')}Z`, fill: color, opacity: 0.18}, area);
    svg('path', {d: `M${mean.map(([e, v]) => `${X(e)} ${Y(v)}`).join('L')}`, fill: 'none', stroke: color,
      'stroke-width': width, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}, area);
    return {key, mean, color};
  });
  f.axis();
  series.forEach(s => {
    s.head = s.key === 'ours'
      ? svg('path', {d: T_BLOCK, fill: s.color, stroke: '#fff', 'stroke-width': 1.6, 'stroke-linejoin': 'round'}, root)
      : svg('circle', {r: 5, fill: s.color, stroke: '#fff', 'stroke-width': 1.6}, root);
    s.value = svg('text', {'font-size': 15, 'font-weight': 700, 'text-anchor': 'end', opacity: 0}, root);
    s.value.style.fill = s.key === 'ours' ? '#b4630f' : '#4a61cf';
  });
  const cursor = svg('line', {y1: box.t - 6, y2: box.b, stroke: '#0d0f14', opacity: 0}, root);
  const epoch = svg('text', {y: box.t - 12, 'font-size': 13, 'text-anchor': 'middle', opacity: 0}, root);
  const values = (e, x, show) => series.forEach(s => {
    const y = Y(at(s.mean, e));
    s.value.textContent = percent(at(s.mean, e));
    s.value.setAttribute('x', Math.max(box.l + 52, x));
    s.value.setAttribute('y', s.key === 'ours' ? Math.min(y + 27, box.b - 6) : y - 11);
    s.value.setAttribute('opacity', show ? 1 : 0);
  });
  let done = false;
  const draw = t => {
    const e = panel.last * t;
    f.rect.setAttribute('width', X(e) - box.l + 0.5);
    dash.setAttribute('opacity', e >= panel.activation ? 1 : 0);
    series.forEach(s => s.head.setAttribute('transform',
      `translate(${X(e)} ${Y(at(s.mean, e))})${s.key === 'ours' ? ` rotate(${-45 + 405 * t})` : ''}`));
    done = t >= 1;
    values(e, X(e) + 8, done);
    cursor.setAttribute('opacity', 0); epoch.setAttribute('opacity', 0);
  };
  root.addEventListener('pointermove', event => {
    if (!done) return;
    const r = root.getBoundingClientRect();
    const x = Math.max(box.l, Math.min(box.r, (event.clientX - r.left) * f.W / r.width));
    const e = (x - box.l) / (box.r - box.l) * panel.last;
    cursor.setAttribute('x1', x); cursor.setAttribute('x2', x); cursor.setAttribute('opacity', 0.35);
    epoch.setAttribute('x', Math.max(box.l + 90, Math.min(box.r - 28, x))); epoch.setAttribute('opacity', 1);
    epoch.textContent = `epoch ${Math.round(e)}`;
    series.forEach(s => s.head.setAttribute('transform', `translate(${x} ${Y(at(s.mean, e))})`));
    values(e, x - 8, true);
  });
  root.addEventListener('pointerleave', () => { if (done) draw(1); });
  return draw;
}

function areaPanel(host, panel, key) {
  const colors = key === 'ours' ? ORANGE : BLUE, name = key === 'ours' ? 'Immiscible' : 'Vanilla';
  const f = frame(host, panel, `${panel.name}, ${name}`, 220, `${panel.name}: share of each of four behaviors over training for ${name}`);
  const {root, X, Y, box} = f, rows = panel[key];
  const group = svg('g', {'clip-path': f.clip}, root);
  const line = column => rows.map(row => `${X(row[0])} ${Y(column ? row[column] : 0)}`);
  for (let m = 1; m <= 4; m++) {
    svg('path', {d: `M${line(m).join('L')}L${line(m - 1).reverse().join('L')}Z`, fill: colors[m - 1],
      stroke: '#fff', 'stroke-width': 1.4, 'stroke-linejoin': 'round'}, group);
  }
  const dash = f.activation();
  f.axis();
  const edge = svg('line', {y1: Y(1), y2: box.b, stroke: colors[0], 'stroke-width': 2.5}, root);
  return t => {
    const x = X(panel.last * t);
    f.rect.setAttribute('width', x - box.l + 0.5);
    dash.setAttribute('opacity', panel.last * t >= panel.activation ? 1 : 0);
    edge.setAttribute('x1', x); edge.setAttribute('x2', x);
    edge.setAttribute('opacity', t >= 1 ? 0 : 1);
  };
}

function animate(figure, draws, duration) {
  const replay = $('.replay', figure), drawAll = t => draws.forEach(draw => draw(t));
  let request = 0;
  const run = () => {
    cancelAnimationFrame(request);
    replay.hidden = true;
    let start;
    const tick = now => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      drawAll(t);
      if (t < 1) request = requestAnimationFrame(tick); else replay.hidden = false;
    };
    request = requestAnimationFrame(tick);
  };
  replay.addEventListener('click', run);
  if (reduced.matches || !('IntersectionObserver' in window)) { drawAll(1); return; }
  drawAll(0);
  onceSeen($('.panels', figure), innerWidth < 900 ? 0.25 : 0.5, run);
}

fetch('data/training_curves.json?v=20261223').then(response => {
  if (!response.ok) throw new Error('curves unavailable');
  return response.json();
}).then(data => {
  const two = $('#training-results'), four = $('#training-four');
  const lineHost = $('[data-plot="two"]'), areaHost = $('[data-plot="four"]');
  const lines = data.two.map(panel => linePanel(lineHost, panel));
  const areas = ['vanilla', 'ours'].flatMap(key => data.four.map(panel => areaPanel(areaHost, panel, key)));
  two.classList.add('live');
  animate(two, lines, 5200);
  animate(four, areas, 4200);
}).catch(() => { $('#training-four').hidden = true; /* the still of Fig. 5 above shows both plots */ });

/* ---------- Links into folded blocks, and the citation ---------- */
const openTarget = () => {
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  const fold = target && target.closest('details');
  if (fold) { fold.open = true; fold.scrollIntoView(); }
};
addEventListener('hashchange', openTarget);
openTarget();

$('#copy-citation').addEventListener('click', async event => {
  const button = event.currentTarget, source = $('#bibtex'), status = $('#copy-status');
  try {
    await navigator.clipboard.writeText(source.textContent);
    button.textContent = 'Copied'; status.textContent = 'Citation copied.';
    setTimeout(() => { button.textContent = 'Copy'; }, 1800);
  } catch (_) {
    getSelection().selectAllChildren(source);
    status.textContent = 'Citation selected. Copy it with your keyboard.';
  }
});
