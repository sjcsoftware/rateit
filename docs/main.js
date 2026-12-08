(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Hero entrance, once */
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));

  /* Nav: glass once the page scrolls, active section link */
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('is-stuck', scrollY > 12);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = [...document.querySelectorAll('.nav__links a')];
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.classList.remove('is-active'));
      byId.get(e.target.id)?.classList.add('is-active');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach(s => spy.observe(s));

  /* Animations: show a still first, swap in the animated WebP once it has loaded, so it starts from its first frame */
  const startAnim = img => {
    if (img.dataset.started) return;
    img.dataset.started = '1';
    const pre = new Image();
    pre.onload = () => { img.src = img.dataset.anim; };
    pre.src = img.dataset.anim;
  };
  if (!reduce) {
    const anims = [...document.querySelectorAll('img[data-anim]')];
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { startAnim(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '200px 0px' });
    anims.forEach(img => (img.hasAttribute('data-eager') ? startAnim(img) : io.observe(img)));
  }

  /* Try-it rater: same maths as the app (tracks 50%, five criteria 10% each) */
  const rows = [
    { id: 'tracks', name: 'Tracks', note: 'average', weight: 50, value: 4 },
    { id: 'flow', name: 'Flow', weight: 10, value: 4 },
    { id: 'production', name: 'Production', weight: 10, value: 5 },
    { id: 'lyricism', name: 'Lyricism', weight: 10, value: 4 },
    { id: 'originality', name: 'Originality', weight: 10, value: 4 },
    { id: 'replay', name: 'Replay', weight: 10, value: 3 },
  ];
  const rowsEl = document.querySelector('.rater__rows');
  const scoreEl = document.getElementById('rater-score');

  const paint = (row, upto, cls) => row.stars.forEach((s, i) => s.classList.toggle(cls, i < upto));
  const calc = () => Math.round(rows.reduce((sum, r) => sum + (r.value / 5) * r.weight, 0)) / 10;
  const showScore = bump => {
    scoreEl.innerHTML = `${calc().toFixed(1)}<span class="score__of"> / 10</span>`;
    if (bump && !reduce) {
      scoreEl.classList.remove('bump');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('bump');
    }
  };

  rows.forEach(row => {
    const el = document.createElement('div');
    el.className = 'rrow';
    el.innerHTML = `<span class="rrow__name">${row.name}${row.note ? `<small>${row.note}</small>` : ''}</span>
      <span class="stars"></span><span class="rrow__val">${row.value}</span>`;
    const starsEl = el.querySelector('.stars');
    const valEl = el.querySelector('.rrow__val');
    row.stars = [1, 2, 3, 4, 5].map(n => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'star';
      b.textContent = '★';
      b.setAttribute('aria-label', `${row.name}: ${n} of 5`);
      b.addEventListener('mouseenter', () => paint(row, n, 'hint'));
      b.addEventListener('click', () => {
        row.value = n;
        valEl.textContent = n;
        paint(row, n, 'lit');
        row.stars.forEach((s, i) => s.setAttribute('aria-pressed', String(i < n)));
        showScore(true);
      });
      starsEl.appendChild(b);
      return b;
    });
    starsEl.addEventListener('mouseleave', () => paint(row, 0, 'hint'));
    paint(row, row.value, 'lit');
    row.stars.forEach((s, i) => s.setAttribute('aria-pressed', String(i < row.value)));
    rowsEl.appendChild(el);
  });
  showScore(false);

  /* Screenshot viewer */
  const S = {
    main: 'Search', search: 'Search results', rating: 'Rating an album', rated_albums: 'Rated Albums',
    gallery: 'Gallery', card: 'Gallery card', custom_criteria: 'Custom Criteria', profile: 'Profile',
    year_review: 'Year in Review', sign_up: 'Sign up', export_html: 'HTML export',
  };
  const sets = {
    all: ['main', 'search', 'rating', 'rated_albums', 'gallery', 'card', 'custom_criteria', 'profile', 'year_review', 'sign_up', 'export_html'],
    rate: ['search', 'rating'],
    library: ['rated_albums', 'gallery', 'card'],
    stats: ['profile', 'year_review'],
    yours: ['custom_criteria', 'export_html', 'sign_up'],
    setup: ['sign_up'],
  };
  const dlg = document.getElementById('viewer');
  const vImg = document.getElementById('viewer-img');
  const vName = document.getElementById('viewer-name');
  const vCount = document.getElementById('viewer-count');
  const vDots = document.getElementById('viewer-dots');
  let set = sets.all, idx = 0, opener = null;

  const show = i => {
    idx = (i + set.length) % set.length;
    const key = set[idx];
    vImg.src = `shots/${key}.webp`;
    vImg.alt = `RateIt: ${S[key]} screen`;
    vName.textContent = S[key];
    vCount.textContent = `${idx + 1} / ${set.length}`;
    vImg.classList.remove('swap'); void vImg.offsetWidth; vImg.classList.add('swap');
    [...vDots.children].forEach((d, j) => d.setAttribute('aria-current', String(j === idx)));
    const nextKey = set[(idx + 1) % set.length];
    new Image().src = `shots/${nextKey}.webp`;
  };
  const open = (name, i, from) => {
    set = sets[name] || sets.all;
    opener = from;
    vDots.innerHTML = '';
    set.forEach((key, j) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.setAttribute('aria-label', `Show ${S[key]}`);
      d.addEventListener('click', () => show(j));
      vDots.appendChild(d);
    });
    vDots.hidden = set.length < 2;
    dlg.querySelectorAll('.viewer__nav').forEach(b => (b.hidden = set.length < 2));
    show(i);
    dlg.showModal();
  };
  document.querySelectorAll('[data-gallery]').forEach(b =>
    b.addEventListener('click', () => open(b.dataset.gallery, +b.dataset.index || 0, b)));
  dlg.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => show(idx + +b.dataset.step)));
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => opener?.focus());
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.classList.contains('viewer__stage')) dlg.close();
  });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'ArrowLeft') show(idx - 1);
  });
  let tx = null;
  dlg.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', e => {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    tx = null;
  });

  /* Keep the version and DMG links in step with the latest GitHub release */
  fetch('https://api.github.com/repos/sjcsoftware/rateit/releases/latest')
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(rel => {
      const v = String(rel.tag_name || '').replace(/^v/, '');
      if (!v) return;
      document.querySelectorAll('[data-version]').forEach(el => (el.textContent = `v${v}`));
      document.querySelectorAll('[data-version-bare]').forEach(el => (el.textContent = v));
      document.querySelectorAll('[data-dmg]').forEach(a => {
        const asset = (rel.assets || []).find(x => x.name.endsWith(`-${a.dataset.dmg}.dmg`));
        if (asset) a.href = asset.browser_download_url;
      });
    })
    .catch(() => {});
})();
