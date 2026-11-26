/* «Досмотр» — экран 6: дело. Папка-пластилин, тексты, галерея, штамп, реплика сержанта.
   Desktop: главное фото + превью. Mobile: стопка полароидов — верхнее фото смахивается
   в сторону и уходит под низ колоды. Клик по фото — лайтбокс. */
window.initCase = function initCase(opts) {
  'use strict';
  const { D, sound, isMobile, reduced } = opts;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const anim = () => window.gsap && !reduced;

  const scene = $('[data-scene-id="case"]');
  const deskBox = $('[data-case-desk]');
  const mobBox = $('[data-case-mob]');
  const quip = $('[data-case-quip]');
  const mobActions = $('[data-case-actions-m]');
  const ZOOM_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  let c = null, idx = 0;
  const photos = x => (x && x.gallery) || [];
  const kicker = x => x.kicker || ['Обнаружено', x.tag, x.year].filter(Boolean).join(' · ');
  const list = items => items.map(t => `<li>${esc(t)}</li>`).join('');
  const roleHtml = r => Array.isArray(r) ? `<ul>${list(r)}</ul>` : `<p>${esc(r)}</p>`;
  const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; };

  function actionsHtml(x, short) {
    const last = x.id === D.cases.length;
    const next = last
      ? `<a class="btn btn--primary" href="#final">${short ? 'Завершить' : 'Завершить досмотр'}&nbsp;→</a>`
      : `<a class="btn btn--primary" href="#case-${x.id + 1}">Следующий лоток&nbsp;→</a>`;
    const extra = x.site
      ? `<a class="btn btn--outline" href="${esc(x.site)}" target="_blank" rel="noopener">${short ? 'Сайт&nbsp;↗' : 'Открыть сайт проекта'}</a>`
      : x.kinopoisk ? `<a class="btn btn--outline" href="${esc(x.kinopoisk)}" target="_blank" rel="noopener">${short ? 'Кинопоиск&nbsp;↗' : 'Сериал на&nbsp;Кинопоиске'}</a>`
      : x.behance ? `<a class="btn btn--outline" href="${esc(D.links.behance)}" target="_blank" rel="noopener">${short ? 'Behance&nbsp;↗' : 'Смотреть на&nbsp;Behance'}</a>` : '';
    return next + extra;
  }
  function stampHtml(x) {
    return `<span class="stamp stamp--round case-stamp" style="--c:#cc592e;--r:-12deg" data-case-stamp>
      <i></i><b>${esc(x.stamp || 'Проверено')}</b><small>лоток ${x.id} · ${today()}</small><i></i></span>`;
  }

  /* ---------- desktop: разворот папки ---------- */
  function renderDesk(x) {
    const g = photos(x);
    deskBox.innerHTML = `
      <div class="folder-wrap" data-fold-wrap><article class="folder-d" data-folder>
        <img class="folder-d__bg" src="assets/img/folder.webp" alt="" width="1536" height="1024">
        <div class="folder-d__left">
          <div class="case-text">
            <div>
              <p class="case-kicker">${esc(kicker(x))}</p>
              <h2 class="case-title">${esc(x.title)}</h2>
            </div>
            ${x.task ? `<div class="case-field"><h3>Задача</h3><p>${esc(x.task)}</p></div>` : ''}
            ${x.role ? `<div class="case-field"><h3>${esc(x.roleLabel || 'Моя роль')}</h3>${roleHtml(x.role)}</div>` : ''}
            ${x.result ? `<div class="case-field"><h3>Итог</h3><p>${esc(x.result)}</p></div>` : ''}
          </div>
          <div class="case-actions">${actionsHtml(x)}</div>
        </div>
        <div class="folder-d__right">
          ${g.length ? `
          <button class="gal-main" type="button" data-gal-open aria-label="Рассмотреть фото крупно">
            <span class="gal-main__frame"><img data-gal-img alt=""><span class="zoom-badge">${ZOOM_ICON}</span></span>
          </button>
          <p class="gal-caption" data-gal-caption></p>
          <div class="gal-thumbs" role="tablist" aria-label="Фото проекта">
            ${g.map((p, i) => `<button class="gal-thumb" type="button" role="tab" data-gal-thumb="${i}" style="--r:${[-1.5, 2, -1, 1.5][i % 4]}deg" aria-label="Фото ${i + 1}"><img src="${p.src}" alt="" loading="lazy"></button>`).join('')}
          </div>
          <div class="gal-nav">
            <button class="gal-btn" type="button" data-gal-prev aria-label="Предыдущее фото">←</button>
            <span class="gal-count" data-gal-count></span>
            <button class="gal-btn" type="button" data-gal-next aria-label="Следующее фото">→</button>
            <span class="gal-hint">нажми на&nbsp;фото, чтобы рассмотреть</span>
          </div>` : '<p class="gal-caption">Фото скоро будут</p>'}
        </div>
        ${stampHtml(x)}
      </article></div>`;
  }

  /* ---------- mobile: лист дела с колодой фото ---------- */
  function renderMob(x) {
    const g = photos(x);
    mobBox.innerHTML = `
      <article class="folder-m" data-folder data-page="dossier">
        <img class="folder-m__bg" src="assets/img/folder-m.webp" alt="" width="705" height="1024">
        <div class="folder-m__body fm-page" data-page-panel="dossier">
          <p class="case-kicker">${esc(x.tagM || x.tag || '')}</p>
          <h2 class="case-title">${esc(x.title)}</h2>
          ${(x.taskM || x.task) ? `<div class="case-field"><h3>Задача</h3><p>${esc(x.taskM || x.task)}</p></div>` : ''}
          ${(x.roleM || x.role) ? `<div class="case-field"><h3>${esc(x.roleLabel || 'Моя роль')}</h3>${roleHtml(x.roleM || x.role)}</div>` : ''}
          ${(x.resultM || x.result) ? `<div class="case-field"><h3>Итог</h3><p>${esc(x.resultM || x.result)}</p></div>` : ''}
          <div class="fm-foot">
            ${stampHtml(x)}
            ${g.length ? `<button class="fm-pics" type="button" data-page-btn="photos" aria-label="Смотреть фото: ${g.length}">
              <span class="fm-pics__stack">${g.slice(0, 3).reverse().map(p => `<img src="${p.src}" alt="" loading="lazy">`).join('')}</span>
              <span class="fm-pics__label">${g.length}&nbsp;фото&nbsp;→</span>
            </button>` : ''}
          </div>
        </div>
        ${g.length ? `<div class="folder-m__body fm-page" data-page-panel="photos" hidden>
          <button class="fm-back" type="button" data-page-btn="dossier">← Досье</button>
          <div class="deck" data-deck aria-label="Фото проекта: смахни, чтобы листать, нажми, чтобы рассмотреть">
            ${g.map((p, i) => `<button class="deck__card" type="button" data-deck-card="${i}" tabindex="-1" aria-label="Фото ${i + 1}"><span class="deck__frame"><img src="${p.src}" alt="${esc(p.alt || '')}" ${i > 2 ? 'loading="lazy"' : ''} draggable="false"></span></button>`).join('')}
          </div>
          <div class="deck-nav">
            <button class="deck-nav__btn" type="button" data-gal-prev aria-label="Предыдущее фото">←</button>
            <span data-gal-count-m></span>
            <button class="deck-nav__btn" type="button" data-gal-next aria-label="Следующее фото">→</button>
            <span class="deck-nav__hint">${ZOOM_ICON} нажми на&nbsp;фото</span>
          </div>
          <p class="fm-cap" data-gal-caption-m></p>
        </div>` : ''}
      </article>`;
    mobActions.innerHTML = actionsHtml(x, true);
    // главное действие — справа, под большим пальцем; «Сайт ↗» — второстепенное, слева
    const [nextBtn, extraBtn] = mobActions.children;
    if (extraBtn) mobActions.insertBefore(extraBtn, nextBtn);
  }

  // колода: верхняя карточка — текущее фото, под ней две следующие, остальные спрятаны
  const POSE = [
    { r: 1.2, x: 0, y: 0, s: 1, o: 1 },
    { r: -4, x: 12, y: 6, s: .96, o: 1 },
    { r: 5, x: -10, y: 9, s: .93, o: 1 },
    { r: 0, x: 0, y: 12, s: .9, o: 0 }
  ];
  function layoutDeck(instant) {
    const deck = $('[data-deck]', mobBox); if (!deck || !deck.clientWidth) return;
    const g = photos(c), cards = $$('[data-deck-card]', deck);
    // у колоды фиксированная «рамка»: каждое фото вписывается в неё по своей пропорции,
    // поэтому высокие посты и широкие слайды не налезают на подпись и кнопки
    const panel = deck.parentElement;
    const other = [...panel.children].filter(k => k !== deck).reduce((sum, k) => sum + k.offsetHeight, 0);
    const boxW = deck.clientWidth * .84;
    const boxH = Math.max(90, Math.min(panel.clientHeight - other - 72, boxW * 1.05));
    cards.forEach((card, i) => {
      const p = g[i], d = (i - idx + g.length) % g.length, pose = POSE[Math.min(d, 3)];
      const r = p.w / p.h;
      const w = Math.round(Math.min(boxW, boxH * r)), h = Math.round(w / r);
      const img = card.querySelector('img');
      img.style.width = w + 'px'; img.style.height = h + 'px';
      card.style.zIndex = String(g.length - d);
      card.style.top = Math.round((boxH - h) / 2) + 'px'; // фото центрируются по высоте рамки
      card.tabIndex = d === 0 ? 0 : -1;
      card.setAttribute('aria-hidden', String(d !== 0));
      const to = { x: pose.x, y: pose.y, rotate: pose.r, scale: pose.s, opacity: pose.o, xPercent: -50 };
      if (anim() && !instant) gsap.to(card, { ...to, duration: .35, ease: 'power2.out' });
      else if (window.gsap) gsap.set(card, to);
    });
    deck.style.height = Math.round(boxH + 18 + 14) + 'px'; // рамка полароида + «хвост» колоды
  }


  /* ---------- текущее фото ---------- */
  function show(i) {
    const g = photos(c); if (!g.length) return;
    idx = (i + g.length) % g.length;
    const p = g[idx];
    const img = $('[data-gal-img]', deskBox);
    if (img) {
      const r = p.w / p.h, maxW = 371, maxH = 280;
      const w = r >= maxW / maxH ? maxW : Math.round(maxH * r), h = Math.round(w / r);
      img.parentElement.style.width = w + 'px'; img.parentElement.style.height = h + 'px';
      img.src = p.src; img.alt = p.alt || '';
      if (anim()) gsap.fromTo(img, { opacity: .3 }, { opacity: 1, duration: .25 });
    }
    const cap = $('[data-gal-caption]', deskBox);
    if (cap) cap.textContent = `${p.caption || c.title} · ${idx + 1} из ${g.length}`;
    const cnt = $('[data-gal-count]', deskBox);
    if (cnt) cnt.textContent = `${idx + 1} / ${g.length}`;
    $$('[data-gal-thumb]', deskBox).forEach((t, k) => { t.classList.toggle('is-active', k === idx); t.setAttribute('aria-selected', String(k === idx)); });
    const cm = $('[data-gal-count-m]', mobBox);
    if (cm) cm.textContent = `${idx + 1} / ${g.length}`;
    const capM = $('[data-gal-caption-m]', mobBox);
    if (capM) capM.textContent = p.caption || c.title;
    layoutDeck();
    if (!lb.hidden) setLightbox();
  }

  // смахнуть верхнее фото: улетает в сторону и уходит под низ колоды
  function flick(dir) {
    const deck = $('[data-deck]', mobBox);
    const top = deck && $$('[data-deck-card]', deck).find(cd => +cd.dataset.deckCard === idx);
    if (!top || !anim()) return show(idx + dir);
    gsap.to(top, {
      x: dir * deck.clientWidth * .9, rotate: dir * 18, duration: .22, ease: 'power2.in',
      onComplete: () => { show(idx + dir); }
    });
    sound.play('click');
  }

  /* ---------- страницы mobile-папки: «Досье» и «Фото» ---------- */
  function setPage(page) {
    const fm = $('.folder-m', mobBox); if (!fm || fm.dataset.page === page) return;
    fm.dataset.page = page;
    $$('[data-page-panel]', fm).forEach(p => { p.hidden = p.dataset.pagePanel !== page; });
    $$('.fm-tab', fm).forEach(t => { const on = t.dataset.pageBtn === page; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', String(on)); });
    if (page === 'photos') layoutDeck(true);
    fitDossier();
    const panel = $(`[data-page-panel="${page}"]`, fm);
    // перелистывание листа: новая страница «ложится» сверху
    if (anim()) gsap.fromTo(panel, { opacity: 0, rotateX: -12, y: -10, transformPerspective: 800, transformOrigin: '50% 0' }, { opacity: 1, rotateX: 0, y: 0, duration: .35, ease: 'power2.out' });
    sound.play('click');
  }
  // досье всегда помещается в лист: если текста много — шрифт чуть уменьшается
  function fitDossier() {
    const panel = $('[data-page-panel="dossier"]', mobBox); if (!panel || panel.hidden) return;
    const need = () => [...panel.children].reduce((m, k) => Math.max(m, k.offsetTop + k.offsetHeight), 0);
    const over = () => need() > panel.clientHeight + 1;
    const setFs = v => panel.style.setProperty('--fs', v + 'px');
    let fs = 13.5; setFs(fs);
    panel.classList.remove('is-tight', 'is-tighter');
    // по шагам: шрифт → компактный подвал → меньше отступов и заголовок → ещё чуть шрифт
    while (over() && fs > 12.5) setFs(fs -= .5);
    if (over()) panel.classList.add('is-tight');
    if (over()) panel.classList.add('is-tighter');
    while (over() && fs > 11.5) setFs(fs -= .5);
  }


  /* ---------- события ---------- */
  scene.addEventListener('click', e => {
    if (!c) return;
    const pb = e.target.closest('[data-page-btn]');
    if (pb) return setPage(pb.dataset.pageBtn);
    const t = e.target.closest('[data-gal-thumb]');
    if (t) return show(+t.dataset.galThumb);
    if (e.target.closest('[data-gal-prev]')) return isMobile() ? flick(-1) : show(idx - 1);
    if (e.target.closest('[data-gal-next]')) return isMobile() ? flick(1) : show(idx + 1);
    if (e.target.closest('[data-gal-open]')) return openLightbox();
  });
  // свайп колоды пальцем
  let drag = null;
  scene.addEventListener('pointerdown', e => {
    const card = e.target.closest('[data-deck-card]');
    if (!card || +card.dataset.deckCard !== idx) return;
    drag = { card, x0: e.clientX, y0: e.clientY, dx: 0 };
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
  });
  scene.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.dx = e.clientX - drag.x0;
    if (window.gsap) gsap.set(drag.card, { x: drag.dx, rotate: 1.2 + drag.dx / 14 });
  });
  const endDrag = () => {
    if (!drag) return;
    const { dx } = drag; drag = null;
    if (Math.abs(dx) > 50) flick(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 6) openLightbox();
    else layoutDeck();
  };
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', () => { drag = null; layoutDeck(); });
  document.addEventListener('keydown', e => {
    if (document.body.dataset.scene !== 'case' || !c || !lb.hidden) return;
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-deck-card]')) openLightbox();
  });

  /* ---------- лайтбокс: рамка-полароид, подпись, ← →, свайпы, Esc ---------- */
  const lb = $('[data-lightbox]'), lbImg = $('[data-lightbox-img]'), lbCap = $('[data-lightbox-cap]');
  function setLightbox() {
    const g = photos(c), p = g[idx];
    lbImg.src = p.src; lbImg.alt = p.alt || c.title;
    lbCap.textContent = `${p.caption || c.title} · ${idx + 1} из ${g.length}`;
  }
  function openLightbox() {
    if (!photos(c).length) return;
    setLightbox();
    lb.hidden = false;
    document.body.classList.add('is-lightbox');
    if (anim()) {
      gsap.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: .25 });
      gsap.fromTo('.lightbox__figure', { scale: .86, rotate: -2, y: 20 }, { scale: 1, rotate: 0, y: 0, duration: .4, ease: 'back.out(1.5)' });
    }
    $('[data-lightbox-close]').focus();
    sound.play('click');
  }
  const lbStep = d => {
    show(idx + d);
    if (anim()) gsap.fromTo('.lightbox__figure', { x: d * 40, opacity: .4 }, { x: 0, opacity: 1, duration: .25 });
  };
  $('[data-lightbox-prev]').addEventListener('click', e => { e.stopPropagation(); lbStep(-1); });
  $('[data-lightbox-next]').addEventListener('click', e => { e.stopPropagation(); lbStep(1); });
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'ArrowLeft') lbStep(-1);
    if (e.key === 'ArrowRight') lbStep(1);
  });
  let t0 = null;
  lb.addEventListener('touchstart', e => { t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (!t0) return;
    const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
    t0 = null;
    if (dy > 80 && Math.abs(dy) > Math.abs(dx)) return $('[data-lightbox-close]').click();
    if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1);
  });

  /* ---------- раскладка ---------- */
  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const hud = $('.hud').getBoundingClientRect().bottom;
    if (isMobile()) {
      // лист — по размеру свободного места (без масштабирования текста), между шапкой и репликой
      const fm = $('.folder-m', mobBox); if (!fm) return;
      const actTop = mobActions.getBoundingClientRect().top;
      quip.style.bottom = (vh - actTop + 8) + 'px';
      const qTop = actTop - 8 - (quip.hidden ? 0 : quip.offsetHeight);
      const top = hud + 14, h = Math.max(360, qTop - 10 - top);
      // лист можно чуть растянуть вширь (бумага это переносит), чтобы тексту было просторнее
      const w = Math.min(vw - 20, Math.round(h * 358 / 520 * 1.3), 480);
      fm.style.width = w + 'px'; fm.style.height = h + 'px';
      fm.style.left = (vw - w) / 2 + 'px'; fm.style.top = top + 'px';
      layoutDeck(true);
      fitDossier();
    } else {
      const fd = $('[data-fold-wrap]', deskBox); if (!fd) return;
      const top = Math.max(hud - 6, 8);
      const sc = Math.min((vw - 40) / 1240, (vh - top - 4) / 827);
      fd.style.transform = `scale(${sc})`;
      fd.style.left = (vw - 1240 * sc) / 2 + 'px';
      fd.style.top = top + 'px';
    }
  }
  window.addEventListener('resize', () => { if (document.body.dataset.scene === 'case') layout(); });

  /* ---------- открытие дела ---------- */
  function render(id) {
    c = D.cases.find(x => x.id === id);
    if (!c) return false;
    idx = 0;
    renderDesk(c); renderMob(c);
    quip.querySelector('[data-quip-text]').textContent = c.line || '';
    quip.hidden = !c.line;
    requestAnimationFrame(() => { layout(); show(0); layoutDeck(true); });
    // шрифты и картинки догрузились — пересчитать, влезает ли досье
    setTimeout(() => { if (c && c.id === id) layout(); }, 450);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (c && c.id === id) layout(); });
    animateIn();
    return true;
  }

  function animateIn() {
    const box = isMobile() ? mobBox : deskBox;
    const folder = $('[data-folder]', box), stamp = $('[data-case-stamp]', box);
    if (!anim()) { setTimeout(() => sound.play('stamp'), 200); return; }
    gsap.fromTo(folder, { opacity: 0, y: 30, rotateX: 8, transformPerspective: 1200 }, { opacity: 1, y: 0, rotateX: 0, duration: .5, ease: 'power3.out' });
    gsap.fromTo($$('.case-text > *, .case-actions, .folder-d__right > *, .folder-m__body > *', box), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .3, stagger: .04, delay: .25 });
    gsap.fromTo(quip, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .4, delay: .6 });
    gsap.fromTo(stamp, { opacity: 0, scale: 2.4 }, { opacity: .9, scale: 1, duration: .28, ease: 'power4.in', delay: .75,
      onComplete: () => { sound.play('stamp'); gsap.fromTo(folder, { x: -4 }, { x: 0, duration: .35, ease: 'elastic.out(1.2, .3)' }); } });
    // подсказка: значок лупы на фото один раз «подпрыгивает»
    gsap.fromTo($$('.zoom-badge, .deck-nav__hint', box), { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .4, ease: 'back.out(3)', delay: 1.2 });
  }

  return { render, layout, current: () => c };
};
