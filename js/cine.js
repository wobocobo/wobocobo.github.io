/* ============================================================
   Cine (cine.html)
   Todo sale de data/ratings.json (lo genera el marcador de
   exportar-cine.html): mosaico de pósters de la cabecera y el
   catálogo completo con buscador y filtros.

   Cada película es una entrada de cine que se gira: delante el
   póster con mi nota y detrás los datos (dirección, país, reparto,
   mi nota frente a la de FilmAffinity). Gira al pasar el ratón, con
   el foco de teclado y, en pantallas táctiles, al tocarla.

   Desde la cabecera se abre el juego «Adivina la peli»: una carátula
   pixelada de las conocidas, cuatro títulos y la racha de aciertos.

   Las carátulas son de TMDB, que deja enseñarlas con su logo y su aviso
   (al final de cine.html). Las pone en los datos
   scripts/cine-posters/posters.py; si falta alguna, en su sitio va una
   cubierta con el título.
   ============================================================ */
(function cine() {
  const catalogEl = document.getElementById('catalog');
  if (!catalogEl) return;

  const PAGE = 48;
  const MOSAIC_TILES = 28;

  const form = document.querySelector('[data-filters]');
  const countEl = document.querySelector('[data-result-count]');
  const emptyEl = document.querySelector('[data-empty]');
  const pagerEl = document.querySelector('[data-pager]');
  const pagerMiniEl = document.querySelector('[data-pager-mini]');
  const catalogTitle = document.getElementById('allTitle');
  const mosaic = document.querySelector('[data-mosaic]');

  const dateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  const decimal = (n) => n.toFixed(1).replace('.', ',');

  /* Elemento con clase y texto, para montar las entradas sin innerHTML */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* TMDB sirve cada carátula en varios anchos; los datos llevan el de 342 px */
  function posterImg(src, size = 'w342') {
    const img = el('img');
    img.src = src.replace('/t/p/w342/', `/t/p/${size}/`);
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }

  /* Carátula de una entrada o, si no hay o no carga, la cubierta con el título */
  function cover(movie) {
    const blank = el('div', 'ticket__blank');
    blank.append(el('span', '', 'Sin carátula'), el('strong', '', movie.title), el('span', '', movie.year ? String(movie.year) : ''));
    blank.setAttribute('aria-hidden', 'true');
    if (!movie.poster) return blank;
    const img = posterImg(movie.poster);
    img.addEventListener('error', () => img.replaceWith(blank), { once: true });
    return img;
  }

  /* Las palabras de FilmAffinity para cada nota. El color va por data-rate
     (del rojo del 1 al oro del 9 y el holográfico del 10, en style.css) */
  const RATING_WORDS = ['', 'Muy mala', 'Mala', 'Floja', 'Regular', 'Pasable', 'Interesante', 'Buena', 'Notable', 'Muy buena', 'Excelente'];

  function rateDisc(className, rating) {
    const disc = el('span', `${className} rate-disc`, String(rating));
    disc.dataset.rate = rating;
    return disc;
  }

  function formatDate(iso) {
    const d = new Date(iso + 'T12:00:00');
    return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d).replace('.', '');
  }

  /* ---------- entrada ---------- */

  function ticket(movie) {
    const title = movie.title + (movie.year ? ` (${movie.year})` : '');
    const card = el('article', 'ticket');

    const inner = el('div', 'ticket__inner');

    /* Delante: póster con mi nota; el botón cubre la cara y la gira */
    const front = el('div', 'ticket__face ticket__front');
    front.appendChild(cover(movie));
    const badge = rateDisc('ticket__rating', movie.rating);
    badge.setAttribute('aria-hidden', 'true');
    front.appendChild(badge);
    const flip = el('button', 'ticket__flip');
    flip.type = 'button';
    flip.setAttribute('aria-label', `Ver los datos de ${title}`);
    flip.addEventListener('click', () => card.classList.add('is-flipped'));
    front.appendChild(flip);

    /* Detrás: la entrada, con sus datos */
    const back = el('div', 'ticket__face ticket__back');
    back.addEventListener('click', e => {
      if (!e.target.closest('a')) card.classList.remove('is-flipped');
    });
    back.appendChild(el('span', 'ticket__kicker', 'Entrada · Cine'));
    /* los títulos y el reparto largos se recortan: el title los da enteros */
    const backTitle = el('h3', 'ticket__title', movie.title);
    backTitle.title = movie.title;
    back.appendChild(backTitle);
    const meta = [movie.year, movie.country].filter(Boolean).join(' · ');
    if (meta) back.appendChild(el('p', 'ticket__meta', meta));
    if (movie.directors && movie.directors.length) {
      const p = el('p', 'ticket__line');
      p.append(el('b', '', 'Dirección '), movie.directors.join(', '));
      back.appendChild(p);
    }
    if (movie.cast && movie.cast.length) {
      const p = el('p', 'ticket__line ticket__line--cast');
      p.append(el('b', '', 'Reparto '), movie.cast.join(', '));
      p.title = movie.cast.join(', ');
      back.appendChild(p);
    }

    const scores = el('div', 'ticket__scores');
    const mine = el('span', 'ticket__score');
    mine.dataset.rate = movie.rating;
    mine.append(el('small', '', 'Mi nota'), el('strong', '', String(movie.rating)), el('span', 'ticket__verdict', RATING_WORDS[movie.rating]));
    scores.appendChild(mine);
    if (movie.avg != null) {
      const fa = el('span', 'ticket__score');
      fa.append(el('small', '', 'FilmAffinity'), el('strong', '', decimal(movie.avg)));
      scores.appendChild(fa);
    }
    back.appendChild(scores);

    const stub = el('div', 'ticket__stub');
    const when = formatDate(movie.ratedAt);
    if (when) stub.appendChild(el('span', '', when));
    stub.appendChild(el('span', 'ticket__serial', 'Nº ' + movie.id));
    const link = el('a', 'ticket__link', 'FilmAffinity ↗');
    link.href = `https://www.filmaffinity.com/es/film${encodeURIComponent(movie.id)}.html`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `${title} en FilmAffinity`);
    stub.appendChild(link);
    back.appendChild(stub);

    inner.append(front, back);
    card.appendChild(inner);

    /* Debajo, fuera del giro: título y año, siempre visibles */
    const caption = el('div', 'ticket__caption');
    const name = el('p', 'ticket__name', movie.title);
    name.title = movie.title;
    caption.append(name, el('p', 'ticket__year', movie.year ? String(movie.year) : ''));
    card.appendChild(caption);
    return card;
  }

  /* Tocar fuera de una entrada girada la vuelve a poner de frente */
  document.addEventListener('click', e => {
    document.querySelectorAll('.ticket.is-flipped').forEach(card => {
      if (!card.contains(e.target)) card.classList.remove('is-flipped');
    });
  });

  /* ---------- cabecera ---------- */

  function renderHero(movies) {
    if (!mosaic) return;
    const pool = movies.filter(m => m.poster).slice(0, MOSAIC_TILES);
    for (let i = 0; i < MOSAIC_TILES && pool.length; i++) {
      const img = posterImg(pool[i % pool.length].poster, 'w185');
      img.addEventListener('load', () => img.classList.add('is-loaded'));
      mosaic.appendChild(img);
    }
  }

  /* ---------- catálogo ---------- */

  const normalize = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  let movies = [];
  let results = [];
  let page = 1;
  let size = 0;

  /* Desplegable «Mi nota»: la leyenda del 10 al 1 (disco, palabra y cuántas
     hay) y a la vez el filtro. Se elige una, como en un select, y se cierra;
     «Todas» o volver a pulsar la elegida quita el filtro. */
  const rateFilter = document.querySelector('[data-rate-filter]');
  const rateToggle = rateFilter && rateFilter.querySelector('.rate-filter__toggle');
  const rateMenu = rateFilter && rateFilter.querySelector('.rate-filter__menu');
  const rateValue = rateFilter && rateFilter.querySelector('.rate-filter__value');
  const rateOptions = new Map();
  let picked = null;
  let rateAll = null;

  function rateOption(className, content) {
    const btn = el('button', `rate-option ${className}`);
    btn.type = 'button';
    btn.setAttribute('role', 'menuitemradio');
    btn.append(...content, el('span', 'rate-option__check'));
    return btn;
  }

  function showRateValue() {
    rateAll.setAttribute('aria-checked', String(picked === null));
    rateOptions.forEach(({ btn }, n) => btn.setAttribute('aria-checked', String(picked === n)));
    if (picked === null) rateValue.textContent = 'Todas';
    else rateValue.replaceChildren(rateDisc('rate-filter__mini', picked), RATING_WORDS[picked]);
  }

  function openRateMenu(open) {
    rateMenu.hidden = !open;
    rateToggle.setAttribute('aria-expanded', String(open));
  }

  function pickRate(n) {
    picked = n;
    showRateValue();
    openRateMenu(false);
    rateToggle.focus({ preventScroll: true });
    apply();
  }

  function setupRateFilter() {
    rateAll = rateOption('rate-option--all', [el('span', 'rate-option__word', 'Todas')]);
    rateAll.addEventListener('click', () => pickRate(null));
    rateMenu.appendChild(rateAll);

    for (let n = 10; n >= 1; n--) {
      const count = el('span', 'rate-option__count');
      const btn = rateOption('', [rateDisc('rate-option__disc', n), el('span', 'rate-option__word', RATING_WORDS[n]), count]);
      btn.dataset.rate = n;
      btn.addEventListener('click', () => pickRate(picked === n ? null : n));
      rateOptions.set(n, { btn, count });
      rateMenu.appendChild(btn);
    }
    showRateValue();

    rateToggle.addEventListener('click', () => openRateMenu(rateMenu.hidden));
    document.addEventListener('click', e => {
      if (!rateMenu.hidden && !rateFilter.contains(e.target)) openRateMenu(false);
    });
    rateFilter.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !rateMenu.hidden) {
        openRateMenu(false);
        rateToggle.focus();
        return;
      }
      /* Flechas arriba y abajo entre las opciones */
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const items = [...rateMenu.querySelectorAll('.rate-option')];
      if (rateMenu.hidden) openRateMenu(true);
      const i = items.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? i + 1 : (i < 0 ? items.length : i) - 1;
      items[(next + items.length) % items.length].focus();
      e.preventDefault();
    });
    /* Con el tabulador fuera del desplegable, se cierra (sin destino, como
       al pulsar en Safari, que no enfoca botones, ya lo cierra el clic) */
    rateFilter.addEventListener('focusout', e => {
      if (e.relatedTarget && !rateFilter.contains(e.relatedTarget)) openRateMenu(false);
    });
  }

  /* Cuántas hay de cada nota con la búsqueda y el género de ahora */
  function updateRateCounts(list) {
    const byRate = new Map();
    list.forEach(m => byRate.set(m.rating, (byRate.get(m.rating) || 0) + 1));
    rateOptions.forEach(({ btn, count }, n) => {
      const total = byRate.get(n) || 0;
      count.textContent = String(total);
      btn.classList.toggle('is-empty', !total);
      btn.setAttribute('aria-label', `${n}, ${RATING_WORDS[n]}: ${total} ${total === 1 ? 'película' : 'películas'}`);
    });
  }

  function fillSelect(name, values) {
    const select = form.elements[name];
    values.forEach(([value, label]) => {
      const opt = el('option', '', label);
      opt.value = value;
      select.appendChild(opt);
    });
  }

  function setupFilters() {
    /* Géneros que hay en los datos, de más a menos películas (una puede tener varios) */
    const byGenre = new Map();
    movies.forEach(m => (m.genres || []).forEach(g => byGenre.set(g, (byGenre.get(g) || 0) + 1)));
    if (byGenre.size) {
      fillSelect('genre', [...byGenre].sort((a, b) => b[1] - a[1]).map(([g, n]) => [g, `${g} (${n})`]));
      form.querySelector('[data-genre-field]').hidden = false;
    }
    if (rateFilter) setupRateFilter();

    /* Cambiar cuántas por página no vuelve a la primera: se queda donde estabas */
    form.addEventListener('input', e => (e.target.name === 'per' ? render() : apply()));
    form.addEventListener('submit', e => e.preventDefault());
    form.hidden = false;
  }

  const SORTS = {
    recent: () => 0,
    best: (a, b) => b.rating - a.rating || (b.avg || 0) - (a.avg || 0),
    worst: (a, b) => a.rating - b.rating || (a.avg || 0) - (b.avg || 0),
    year: (a, b) => (b.year || 0) - (a.year || 0),
    old: (a, b) => (a.year || 9999) - (b.year || 9999),
    title: (a, b) => a.title.localeCompare(b.title, 'es')
  };

  function apply() {
    const f = form.elements;
    const q = normalize(f.q.value.trim());
    const genre = f.genre.value;

    const matching = movies.filter(m =>
      (!genre || (m.genres || []).includes(genre)) &&
      (!q || m._search.includes(q))
    );
    updateRateCounts(matching);
    results = picked === null ? matching : matching.filter(m => m.rating === picked);
    /* sort es estable: con «recent» (0) se queda el orden del JSON */
    results.sort(SORTS[f.sort.value] || SORTS.recent);

    const total = movies.length;
    const found = results.length === total ? `${total} películas` : `${results.length} de ${total} películas`;
    countEl.textContent = `${found} · pasa por encima o toca una para darle la vuelta`;
    emptyEl.hidden = results.length > 0;

    page = 1;
    size = 0;
    render();
  }

  /* ---------- paginado ---------- */

  /* Las que se piden por página, redondeadas a filas completas (48 con 9
     columnas son 54) para que la última fila no quede coja */
  function pageSize() {
    const cols = getComputedStyle(catalogEl).gridTemplateColumns.split(' ').length || 1;
    const per = Number(form && form.elements.per.value) || PAGE;
    return cols * Math.ceil(per / cols);
  }

  /* Pinta la página actual. Si cambia el tamaño de página (por el selector o
     porque cambian las columnas), sigue en la que contiene la primera
     película que se estaba viendo. */
  function render({ scroll = false } = {}) {
    const newSize = pageSize();
    if (size && newSize !== size) page = Math.floor(((page - 1) * size) / newSize) + 1;
    size = newSize;
    const pages = Math.max(1, Math.ceil(results.length / size));
    page = Math.min(Math.max(1, page), pages);

    const frag = document.createDocumentFragment();
    results.slice((page - 1) * size, page * size).forEach(m => frag.appendChild(ticket(m)));
    catalogEl.replaceChildren(frag);
    renderPager(pages);

    if (scroll) {
      /* Al principio del catálogo, bajo el navbar; el foco va al título para
         que el teclado siga desde ahí (los botones del paginado se rehacen) */
      const top = document.getElementById('todas').getBoundingClientRect().top + window.scrollY - 64;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
      catalogTitle.focus({ preventScroll: true });
    }
  }

  function goToPage(n) {
    page = n;
    render({ scroll: true });
  }

  /* 1 … 4 5 6 … 14: siempre la primera y la última, la actual y sus vecinas;
     cerca de los extremos se completan para no dejar un «…» de un solo hueco */
  function pageList(current, total) {
    const keep = new Set([1, total, current - 1, current, current + 1]);
    if (current <= 4) [2, 3, 4, 5].forEach(n => keep.add(n));
    if (current >= total - 3) [total - 1, total - 2, total - 3, total - 4].forEach(n => keep.add(n));
    const nums = [...keep].filter(n => n >= 1 && n <= total).sort((a, b) => a - b);
    const out = [];
    nums.forEach((n, i) => {
      if (i && n - nums[i - 1] > 1) out.push('…');
      out.push(n);
    });
    return out;
  }

  const ARROW_LEFT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  const ARROW_RIGHT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function stepButton(className, label, icon, text, target, disabled) {
    const btn = el('button', className);
    btn.type = 'button';
    btn.setAttribute('aria-label', label);
    btn.innerHTML = icon;
    if (text) btn.insertAdjacentElement(icon === ARROW_LEFT ? 'beforeend' : 'afterbegin', el('span', '', text));
    btn.disabled = disabled;
    btn.addEventListener('click', () => goToPage(target));
    return btn;
  }

  function renderPager(pages) {
    const show = pages > 1;
    pagerEl.hidden = !show;
    pagerMiniEl.hidden = !show;
    pagerEl.replaceChildren();
    pagerMiniEl.replaceChildren();
    if (!show) return;

    /* Abajo: anterior, números y siguiente */
    pagerEl.appendChild(stepButton('cine-pager__step', 'Página anterior', ARROW_LEFT, 'Anterior', page - 1, page === 1));
    pageList(page, pages).forEach(n => {
      if (n === '…') {
        const gap = el('span', 'cine-pager__gap', '…');
        gap.setAttribute('aria-hidden', 'true');
        pagerEl.appendChild(gap);
        return;
      }
      const btn = el('button', 'cine-pager__page', String(n));
      btn.type = 'button';
      btn.setAttribute('aria-label', `Página ${n}`);
      if (n === page) btn.setAttribute('aria-current', 'page');
      else btn.addEventListener('click', () => goToPage(n));
      pagerEl.appendChild(btn);
    });
    pagerEl.appendChild(stepButton('cine-pager__step', 'Página siguiente', ARROW_RIGHT, 'Siguiente', page + 1, page === pages));

    /* Arriba, junto al contador: «Página 2 de 14» con flechas */
    const label = el('span', 'cine-pager-mini__label');
    label.append('Página ', el('b', '', String(page)), ` de ${pages}`);
    pagerMiniEl.append(
      stepButton('cine-pager-mini__step', 'Página anterior', ARROW_LEFT, '', page - 1, page === 1),
      label,
      stepButton('cine-pager-mini__step', 'Página siguiente', ARROW_RIGHT, '', page + 1, page === pages)
    );
  }

  /* Si cambian las columnas al redimensionar, se recalcula el tamaño de página */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (results.length && pageSize() !== size) render();
    }, 150);
  });

  /* ---------- juego: adivina la peli ---------- */

  /* Una carátula pixelada, cuatro títulos y un solo intento. Cada acierto
     alarga la racha y enciende una bombilla verde del marco; al fallar se
     ponen todas rojas y la racha vuelve a cero. El récord se guarda en el
     navegador de cada uno. */
  const QUIZ_VOTES = 20000; /* votos en FilmAffinity: con menos, a casi nadie le suena */
  const QUIZ_BLOCKS = 16; /* de ancho: con 8 solo hay colores y con 28 ya se lee el título */
  const QUIZ_RECORD = 'cine:record';
  const TEASER_POSTERS = 8; /* las que va turnando el botón de la cabecera */

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /* Pinta la carátula con esos píxeles de ancho; el CSS la estira sin
     suavizar y quedan bloques. Se reduce a mitades para que cada bloque sea la
     media de su zona: de un golpe, el navegador se salta casi toda la imagen. */
  function drawPoster(canvas, img, width) {
    let src = img;
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    while (w > width * 2) {
      const half = document.createElement('canvas');
      half.width = w = Math.ceil(w / 2);
      half.height = h = Math.ceil(h / 2);
      half.getContext('2d').drawImage(src, 0, 0, w, h);
      src = half;
    }
    canvas.width = width;
    canvas.height = Math.round(width * 1.5);
    canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  }

  /* Bombillas por el borde de una cartelera, en el sentido del reloj desde la
     esquina de arriba a la izquierda */
  function bulbRing(across, down) {
    const ring = el('span', 'quiz__bulbs');
    ring.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 2 * (across + down); i++) {
      const right = i - across;
      const bottom = right - down;
      const left = bottom - across;
      const [x, y] = right < 0 ? [i / across, 0]
        : bottom < 0 ? [1, right / down]
        : left < 0 ? [1 - bottom / across, 1]
        : [0, 1 - left / down];
      const bulb = el('span', 'quiz__bulb');
      bulb.style.cssText = `--i: ${i}; left: ${x * 100}%; top: ${y * 100}%`;
      ring.appendChild(bulb);
    }
    return ring;
  }

  function setupQuiz() {
    const dialog = document.getElementById('quiz');
    const openBtn = document.querySelector('[data-quiz-open]');
    if (!dialog || !openBtn) return;
    const pool = movies.filter(m => m.votes >= QUIZ_VOTES && m.poster && !(m.genres || []).includes('Serie de TV'));
    if (!dialog.showModal || pool.length < 4) {
      openBtn.hidden = true;
      return;
    }

    const part = (name) => dialog.querySelector(`[data-quiz-${name}]`);
    const frame = part('frame');
    const sign = part('sign');
    const screen = part('screen');
    const poster = part('poster');
    const options = part('options');
    const message = part('message');
    const next = part('next');

    let bag = [];
    let ready = {};
    let round = null; /* { movie, img, done }: sin img, aún se descarga */
    let streak = 0;
    let best = readRecord();
    let toBeat = best;
    let revealTimer = null;

    function readRecord() {
      try {
        return Number(localStorage.getItem(QUIZ_RECORD)) || 0;
      } catch {
        return 0;
      }
    }

    function saveRecord() {
      try {
        localStorage.setItem(QUIZ_RECORD, String(best));
      } catch {
        /* sin localStorage el récord dura lo que la página */
      }
    }

    const ring = bulbRing(6, 9);
    const bulbs = [...ring.children];
    frame.prepend(ring);

    const buttons = Array.from({ length: 4 }, () => {
      const btn = el('button', 'quiz__option');
      btn.type = 'button';
      btn.addEventListener('click', () => answer(btn));
      return btn;
    });
    options.append(...buttons);

    function showScore() {
      part('streak').textContent = String(streak);
      part('best').textContent = String(best);
      bulbs.forEach((bulb, i) => bulb.classList.toggle('is-on', i < streak));
    }

    /* El título que no cabe en el letrero va en letra pequeña */
    function setSign(text) {
      sign.textContent = text;
      sign.classList.remove('is-long');
      sign.classList.toggle('is-long', sign.scrollHeight > sign.clientHeight);
    }
    /* al girar el móvil cambia de tamaño */
    new ResizeObserver(() => setSign(sign.textContent)).observe(sign);

    /* La que toca es la de arriba de la bolsa: no se repite ninguna hasta que
       han salido todas */
    function upcoming() {
      if (!bag.length) bag = shuffle([...pool]);
      return bag[bag.length - 1];
    }

    async function loadPoster(movie, size) {
      const img = new Image();
      img.src = movie.poster.replace('/t/p/w342/', `/t/p/${size}/`);
      try {
        await img.decode();
        return img;
      } catch {
        return null; /* sin conexión o TMDB no la tiene */
      }
    }

    /* Va descargando la que toca antes de que haga falta */
    function prepare() {
      const movie = upcoming();
      if (ready.movie !== movie) ready = { movie, img: loadPoster(movie, 'w342') };
      return ready;
    }

    const pending = () => Boolean(round && !round.done);

    /* El título bueno y tres que despistan: de su época y con algún género en
       común. Si no hay bastantes (las de los setenta), completan las demás. */
    function titlesFor(movie) {
      const alike = (m) => Number(Math.abs(m.year - movie.year) <= 8 && m.genres.some(g => movie.genres.includes(g)));
      const titles = new Set([movie.title]);
      shuffle([...pool]).sort((a, b) => alike(b) - alike(a)).some(m => titles.add(m.title).size === 4);
      return shuffle([...titles]);
    }

    async function deal() {
      round = null;
      clearTimeout(revealTimer);
      frame.classList.remove('is-hit', 'is-miss');
      screen.querySelector('.rate-disc')?.remove();
      setSign('¿Qué peli es?');
      message.textContent = '';
      next.classList.remove('is-shown');
      poster.width = 0;
      buttons.forEach(btn => {
        btn.textContent = '…';
        btn.disabled = true;
        btn.classList.remove('is-right', 'is-wrong');
      });
      options.focus({ preventScroll: true });

      /* si una carátula no carga, prueba con la siguiente */
      for (let tries = 0; tries < 4 && !round?.img; tries++) {
        const { movie, img } = prepare();
        ready = {};
        bag.pop();
        round = { movie };
        round.img = await img;
      }
      if (!round.img) {
        round = null;
        setSign('Sin señal');
        message.textContent = 'No se han podido cargar las carátulas.';
        next.textContent = 'Reintentar';
        next.classList.add('is-shown');
        return;
      }
      drawPoster(poster, round.img, QUIZ_BLOCKS);
      poster.classList.remove('is-sharp');
      poster.setAttribute('aria-label', 'Carátula pixelada');
      titlesFor(round.movie).forEach((title, i) => {
        buttons[i].textContent = title;
        buttons[i].disabled = false;
      });
      next.textContent = 'Siguiente';
      prepare();
    }

    /* Se aclara a ojos vista, cada vez con más bloques */
    function reveal(img) {
      const steps = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : [24, 36, 54, 82, 124];
      (function step() {
        const width = steps.shift();
        drawPoster(poster, img, width || img.naturalWidth);
        poster.classList.toggle('is-sharp', !width);
        if (width) revealTimer = setTimeout(step, 70);
      })();
    }

    function answer(btn) {
      const { movie, img } = round;
      round.done = true;
      const hit = btn.textContent === movie.title;
      const lost = streak;
      streak = hit ? streak + 1 : 0;
      /* «¡Récord!» solo al batir el de antes, no en cada acierto que venga después */
      const record = toBeat > 0 && streak === toBeat + 1;
      if (streak > best) {
        best = streak;
        saveRecord();
      }
      if (!hit) toBeat = best;

      buttons.forEach(b => {
        b.disabled = true;
        b.classList.toggle('is-right', b.textContent === movie.title);
      });
      btn.classList.toggle('is-wrong', !hit);
      frame.classList.add(hit ? 'is-hit' : 'is-miss');
      showScore();

      reveal(img);
      setSign(movie.title);
      poster.setAttribute('aria-label', `Carátula de ${movie.title}`);
      const disc = rateDisc('quiz__rate', movie.rating);
      disc.title = `Mi nota: ${movie.rating}`;
      screen.appendChild(disc);

      if (hit) message.textContent = (record ? '¡Récord!' : '¡Acierto!') + (streak > 1 ? ` Llevas ${streak} seguidas.` : '');
      else {
        /* cuál era ya lo dicen el letrero y la opción en verde */
        message.textContent = 'No era esa.' + (lost > 1 ? ` Adiós a la racha de ${lost}.` : '');
        message.appendChild(el('span', 'visually-hidden', ` Era ${movie.title}.`));
      }
      next.classList.add('is-shown');
      next.focus({ preventScroll: true });
    }

    /* El botón de la cabecera enseña la que toca, y por esa se empieza. Cada
       pocos segundos se deshace en bloques y pasa a otra; se queda quieta con
       el ratón encima, si no se ve o si hay una ronda a medias. */
    async function tease() {
      const canvas = openBtn.querySelector('canvas');
      const hero = openBtn.closest('section');
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const steps = still ? [QUIZ_BLOCKS] : [4, 6, 9, 12, QUIZ_BLOCKS];
      const wait = (ms) => new Promise(done => setTimeout(done, ms));
      const due = () => (pending() ? round.movie : upcoming());
      const quiet = () => still || pending() || document.hidden || hero.classList.contains('is-offscreen')
        || openBtn.matches(':hover, :focus-visible');

      for (;;) {
        const movie = due();
        const img = await loadPoster(movie, 'w92');
        for (const width of img ? steps : []) {
          drawPoster(canvas, img, width);
          await wait(80);
        }
        do await wait(2600);
        while (dialog.open || (quiet() && movie === due()));
        for (const width of img && !still ? [12, 9, 6, 4] : []) {
          drawPoster(canvas, img, width);
          await wait(80);
        }
        /* la que se ha visto vuelve a la bolsa, unas pocas más abajo */
        if (movie === due() && !quiet()) bag.splice(1 - TEASER_POSTERS, 0, bag.pop());
      }
    }

    const board = openBtn.querySelector('[data-quiz-board]');
    const wideRing = bulbRing(16, 4);
    wideRing.classList.add('quiz__bulbs--wide');
    board.prepend(bulbRing(6, 9), wideRing);

    next.addEventListener('click', deal);
    openBtn.addEventListener('pointerenter', prepare);
    openBtn.addEventListener('click', () => {
      dialog.showModal();
      options.focus({ preventScroll: true });
      /* si se cerró a medias, la partida sigue donde estaba */
      if (!pending()) deal();
    });
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-quiz-close]')) dialog.close();
    });

    showScore();
    openBtn.disabled = false;
    tease();
  }

  /* ---------- carga ---------- */

  fetch('data/ratings.json')
    .then(res => res.json())
    .then(data => {
      movies = (Array.isArray(data) ? data : []).filter(m => m && m.title && m.rating);
      if (!movies.length) {
        catalogEl.appendChild(el('p', 'pl-empty', 'Todavía no hay valoraciones exportadas.'));
        return;
      }
      movies.forEach(m => {
        m._search = normalize([m.title, ...(m.directors || []), ...(m.cast || [])].join(' '));
      });

      renderHero(movies);
      if (form) {
        setupFilters();
        apply();
      }
      setupQuiz();
    })
    .catch(err => {
      console.error('Error cargando películas:', err);
      catalogEl.appendChild(el('p', 'pl-empty', 'No se ha podido cargar data/ratings.json.'));
    });

  /* ---------- listas ---------- */

  const listsEl = document.getElementById('lists');
  if (!listsEl) return;

  fetch('data/lists.json')
    .then(res => res.json())
    .then(data => {
      if (!Array.isArray(data) || !data.length) {
        listsEl.appendChild(el('p', 'pl-empty', 'Todavía no hay listas exportadas.'));
        return;
      }
      data.forEach(list => {
        const card = el('a', 'list-card');
        card.href = list.url;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
        card.setAttribute('aria-label', list.name + ' en FilmAffinity');

        if (list.posters && list.posters.length) {
          const posters = el('div', 'list-card__posters');
          list.posters.forEach(src => {
            const img = posterImg(src);
            img.addEventListener('error', () => img.remove(), { once: true });
            posters.appendChild(img);
          });
          card.appendChild(posters);
        }
        const info = el('div', 'list-card__info');
        info.append(el('h3', '', list.name), el('span', 'count', `${list.count} títulos`));
        if (list.description) info.appendChild(el('p', 'desc', list.description));
        card.appendChild(info);
        listsEl.appendChild(card);
      });
    })
    .catch(err => {
      console.error('Error cargando listas:', err);
      listsEl.appendChild(el('p', 'pl-empty', 'No se ha podido cargar data/lists.json.'));
    });
})();
