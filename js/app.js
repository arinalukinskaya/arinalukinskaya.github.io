/* «Досмотр» — сцены, роутинг по хешу, табло, реплики. Звук — js/sound.js. */
(() => {
  'use strict';

  const D = window.DOSMOTR;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileMQ = window.matchMedia('(max-width: 720px)');
  const isMobile = () => mobileMQ.matches;

  /* ---------- localStorage с защитой ---------- */
  const store = {
    get(k, def) { try { const v = localStorage.getItem('dosmotr:' + k); return v === null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { try { localStorage.setItem('dosmotr:' + k, JSON.stringify(v)); } catch { /* приватный режим */ } }
  };

  /* ---------- Куда летим: ?to=<компания> ---------- */
  const params = new URLSearchParams(location.search);
  const destination = (params.get('to') || D.defaultTo).toUpperCase().slice(0, 12);

  /* ---------- Звук ---------- */
  const sound = window.createSound(store);
  const soundBtn = $('[data-sound]');
  let current = null;

  // меню звука: «Звуки игры» и «Фон аэропорта» отдельно
  const soundMenu = $('[data-sound-menu]');
  const fxBox = $('[data-snd="fx"]'), ambBox = $('[data-snd="amb"]');
  function renderSound() {
    fxBox.checked = sound.on; ambBox.checked = sound.ambOn;
    const any = sound.on || sound.ambOn;
    soundBtn.setAttribute('aria-pressed', String(any));
    soundBtn.setAttribute('aria-label', any ? 'Звук включён, настройки' : 'Звук выключен, настройки');
  }
  const toggleMenu = open => {
    soundMenu.hidden = !open;
    soundBtn.setAttribute('aria-expanded', String(open));
  };
  soundBtn.addEventListener('click', e => {
    e.stopPropagation();
    sound.ensure();
    toggleMenu(soundMenu.hidden);
    sound.play('click');
  });
  fxBox.addEventListener('change', () => {
    // master глушит всё, поэтому эффекты выключаем флагом, а фон — своим уровнем
    sound.on = fxBox.checked; store.set('sound', sound.on);
    if (sound.ctx) sound.master.gain.setTargetAtTime(sound.on || sound.ambOn ? 1 : 0, sound.ctx.currentTime, .05);
    renderSound(); sound.play('click');
  });
  ambBox.addEventListener('change', () => {
    sound.setAmbOn(ambBox.checked);
    if (sound.ctx) sound.master.gain.setTargetAtTime(sound.on || sound.ambOn ? 1 : 0, sound.ctx.currentTime, .05);
    renderSound();
  });
  document.addEventListener('click', e => { if (!soundMenu.hidden && !e.target.closest('.sound-ctl')) toggleMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !soundMenu.hidden) { toggleMenu(false); soundBtn.focus(); } });
  // браузер разрешает звук только после первого жеста — «разблокируем» на любом касании
  const unlock = () => { sound.ensure(); if (current) sound.setZone(zoneOf(current), true); };
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  document.addEventListener('keydown', unlock, { once: true, capture: true });
  // звук нажатия: обычные кнопки — «ток», лоток — «пик» сканера
  document.addEventListener('click', e => {
    if (e.target.closest('.belt-tray')) return;
    const b = e.target.closest('.btn, .icon-btn, .work-card, .contact__replay');
    if (b && !b.matches('[data-sound]')) sound.play('click');
  });
  renderSound();

  const ZONE = { splash: null, start: 'hall', desk: 'hall', about: 'hall', unpack: 'belt', belt: 'belt', case: 'case', final: 'gate', works: 'gate' };
  const zoneOf = s => ZONE[s] || null;

  /* ---------- Split-flap ----------
     Как настоящее табло: каждая пластинка листается по алфавиту и встаёт на нужную букву.
     Возвращает длительность анимации в мс. */
  const FLAP_SEQ = ' АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЫЬЭЮЯ0123456789%/-.';
  function flapChar(f, c) {
    f.firstChild.textContent = c;
    if (reduced) return;
    f.classList.remove('flip'); void f.offsetWidth; f.classList.add('flip');
  }
  function setFlaps(name, text, { quiet = false, step = 60, stagger = 35, spin = [4, 9] } = {}) {
    let total = 0;
    $$(`[data-flap="${name}"]`).forEach(box => {
      const auto = box.dataset.len === 'auto';
      const len = auto ? text.length : +box.dataset.len;
      const target = text.toUpperCase().padEnd(len, ' ').slice(0, len);
      while (box.children.length < len) {
        const f = document.createElement('span'); f.className = 'flap'; f.innerHTML = '<i></i>'; f._target = ' ';
        box.append(f);
      }
      while (box.children.length > len) box.lastChild.remove();
      box.style.setProperty('--n', len);
      box.style.setProperty('--flip', step + 'ms');
      box.setAttribute('aria-label', text);
      [...box.children].forEach((f, i) => {
        const ch = target[i];
        if (f._target === ch) return;
        f._target = ch;
        clearTimeout(f._t);
        if (reduced) { flapChar(f, ch.trim()); return; }
        let ti = FLAP_SEQ.indexOf(ch); if (ti < 0) ti = 0;
        let k = spin[0] + Math.floor(Math.random() * (spin[1] - spin[0] + 1));
        const delay = i * stagger;
        total = Math.max(total, delay + (k + 1) * step);
        const run = () => {
          const idx = (ti - k + FLAP_SEQ.length * 3) % FLAP_SEQ.length;
          flapChar(f, FLAP_SEQ[idx].trim());
          if (k-- > 0) f._t = setTimeout(run, step);
        };
        f._t = setTimeout(run, delay);
      });
    });
    if (!quiet && total) sound.clatter(total, step);
    return total;
  }

  /* ---------- Счётчик лотков ---------- */
  const seen = new Set(store.get('seen', []));
  function markSeen(id) { seen.add(id); store.set('seen', [...seen]); renderCounter(); }
  function renderCounter() {
    setFlaps('tray', `${seen.size}/${D.cases.length}`, { quiet: current === null });
    $$('.work-card').forEach(c => c.classList.toggle('is-seen', seen.has(+c.dataset.id)));
  }

  /* ---------- Реплика (печать по буквам) ---------- */
  const dialog = $('[data-dialog]');
  const dialogText = $('[data-dialog-text]');
  const dialogActions = $('[data-dialog-actions]');
  let typing = null;
  function say(line, actions = [], mood) {
    dialog.hidden = false;
    clearInterval(typing);
    dialogActions.innerHTML = '';
    actions.filter(a => !(isMobile() && a.mobile === false)).forEach(a => {
      const btn = document.createElement('a');
      btn.className = `btn btn--${a.kind || 'primary'}`;
      if (a.url) { btn.href = D.links[a.url] || a.url; btn.target = '_blank'; btn.rel = 'noopener'; }
      else if (a.action) { btn.href = '#'; btn.dataset.action = a.action; btn.setAttribute('role', 'button'); }
      else btn.href = '#' + a.go;
      if (isMobile() && a.icon === 'share') {
        btn.className = 'btn btn--outline btn--icon';
        btn.setAttribute('aria-label', a.label);
        btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      } else btn.innerHTML = (isMobile() && a.labelM) || a.label;
      dialogActions.append(btn);
    });
    // призрак полного текста держит высоту панели, поверх печатаем — кнопки не прыгают
    dialogText.innerHTML = '<span class="dialog__ghost"></span><span class="dialog__typed"></span>';
    const typed = dialogText.lastChild;
    dialogText.firstChild.textContent = line;
    dialogText._full = line;
    if (mood) sound.sarge(mood);
    sound.duck(reduced ? 1500 : line.length * 30 + 700); // фон стихает, пока сержант говорит
    if (reduced) { typed.textContent = line; return; }
    let i = 0;
    typing = setInterval(() => {
      typed.textContent = line.slice(0, ++i);
      if (i % 3 === 1 && line[i - 1] !== ' ') sound.play('type');
      if (i >= line.length) clearInterval(typing);
    }, 30);
  }
  dialogText.addEventListener('click', () => {
    clearInterval(typing);
    const typed = $('.dialog__typed', dialogText);
    if (typed) typed.textContent = dialogText._full;
  });


  /* ссылка «Перейти к работам без игры»: после перехода фокус встаёт на заголовок, чтобы Tab шёл по карточкам */
  const skip = $('.skip-link');
  // href ведёт на всегда видимый #stage (так ссылку понимают экранные дикторы и Lighthouse),
  // а сама игра пропускается переходом на «Все работы»
  if (skip) skip.addEventListener('click', e => {
    e.preventDefault();
    location.hash = '#works';
    setTimeout(() => { const h = $('#works-title'); if (h) h.focus({ preventScroll: true }); }, 60);
  });

  /* ---------- Все работы ---------- */
  const works = $('[data-works]');
  D.cases.forEach(c => {
    const li = document.createElement('li');
    const g = c.gallery || [], cover = c.cover || (g[0] && g[0].src);
    const year = c.yearShort || c.year;
    li.innerHTML = `<a class="work-card" data-id="${c.id}" href="#case-${c.id}">
        ${cover ? `<span class="work-card__pic"><img src="${cover}" alt="" loading="lazy" decoding="async"${c.coverPos ? ` style="object-position:${c.coverPos}"` : ''}></span>` : ''}
        <span class="work-card__meta">${c.tag}${year ? ` · <span class="nw">${year}</span>` : ''}</span>
        <span class="work-card__title">${c.title}</span>
        <span class="work-card__foot">
          <span class="work-card__status"><span class="st-no">Не&nbsp;досмотрено</span><span class="st-yes">✓ Проверено</span></span>
          ${g.length > 1 ? `<span class="work-card__count">${g.length}&nbsp;фото</span>` : ''}
        </span></a>`;
    works.append(li);
  });

  /* ---------- Дело (js/case.js) ---------- */
  const caseLabel = $('[data-case-label]');
  const caseView = window.initCase({ D, sound, isMobile, reduced });
  function renderCase(id) {
    const c = D.cases.find(x => x.id === id);
    if (!c || !caseView.render(id)) return false;
    const num = String(id).padStart(3, '0');
    caseLabel.innerHTML = `<span class="hud__case-full">Дело №\u00a0${num} · Лоток ${id} из\u00a0${D.cases.length}</span>`
      + `<span class="hud__case-short">№\u00a0${num}${c.year ? ' · ' + c.year : ''}</span>`;
    markSeen(id);
    return true;
  }


  /* ---------- Высота шапки → отступы прокручиваемых экранов ---------- */
  const hud = $('.hud');
  const syncHud = () => document.documentElement.style.setProperty('--hud-bottom', Math.ceil(hud.getBoundingClientRect().bottom) + 'px');
  if (window.ResizeObserver) new ResizeObserver(syncHud).observe(hud);
  window.addEventListener('resize', syncHud);

  /* ---------- Координаты макета: cover (как фон) и contain (вписано) ---------- */
  function syncFit() {
    const m = isMobile(), DW = m ? 390 : 1440, DH = m ? 844 : 900;
    const vw = window.innerWidth, vh = window.innerHeight;
    const cov = Math.max(vw / DW, vh / DH), con = Math.min(vw / DW, vh / DH);
    const st = document.documentElement.style;
    st.setProperty('--cov-s', cov); st.setProperty('--cov-w', DW * cov + 'px'); st.setProperty('--cov-h', DH * cov + 'px');
    st.setProperty('--con-s', con); st.setProperty('--con-w', DW * con + 'px'); st.setProperty('--con-h', DH * con + 'px');
    st.setProperty('--con-left', (vw - DW * con) / 2 + 'px'); st.setProperty('--con-top', (vh - DH * con) / 2 + 'px');

    // где начинается реплика и кончается шапка — чтобы важное не пряталось под ними
    const dlg = $('[data-dialog]');
    const dlgTop = dlg && !dlg.hidden ? dlg.getBoundingClientRect().top : vh * .78;
    const hudBottom = $('.hud').getBoundingClientRect().bottom;
    st.setProperty('--final-dlg-top', dlgTop + 'px');

    // cover-сцены на mobile: точка data-anchor-m (y макета) встаёт прямо над репликой
    $$('.fit[data-anchor-m]').forEach(f => {
      if (!m) { f.style.top = ''; f.style.transform = ''; return; }
      const sc = f.classList.contains('fit--cover') ? cov : con;
      const natural = (vh - DH * sc) / 2;
      const top = Math.min(natural, dlgTop - 10 - +f.dataset.anchorM * sc);
      f.style.top = top + 'px'; f.style.transform = 'translate(-50%, 0)';
    });
    // паспорт «Обо мне»: максимально крупно между шапкой и репликой
    $$(m ? '[data-fitbox-m]' : '[data-fitbox-d]').forEach(b => {
      const [bw, bh] = (m ? b.dataset.fitboxM : b.dataset.fitboxD).split('x').map(Number);
      const top = hudBottom + (m ? 14 : 8), bottom = dlgTop - (m ? 18 : 6);
      let sc = Math.min((vw - (m ? 24 : 120)) / bw, (bottom - top) / bh, m ? 9 : 1.5);
      let left = (vw - bw * sc) / 2, tp = top + Math.max(0, (bottom - top - bh * sc) / 2);
      if (!m && !b.hasAttribute('data-fit-center')) {
        // вариант B: паспорт у правого края и до низа экрана, реплика слева не заходит на данные
        const dR = dlg && !dlg.hidden ? dlg.getBoundingClientRect().right : 600;
        const scB = Math.min((vw - 48 - dR) / 840, (vh - 16 - top) / 640, 1.5);
        if (scB > sc) {
          sc = scB;
          // левая страница (данные) начинается правее реплики
          left = Math.min(Math.max((vw - bw * sc) / 2, dR + 20 - 120 * sc), vw - 24 - 960 * sc);
          tp = top;
        }
      }
      b.style.transform = `scale(${sc})`;
      b.style.left = left + 'px';
      b.style.top = tp + 'px';
    });
  }
  syncFit();
  window.addEventListener('resize', syncFit);

  /* ---------- Лента и сканер (js/belt.js) ---------- */
  const belt = window.initBelt({ D, sound, isMobile, reduced });

  /* ---------- Появление сцен ---------- */
  // финал: талон выезжает, штамп «Годен к вылету», сержант с пальцем вверх
  function enterFinal() {
    const root = $('[data-scene-id="final"]');
    const box = isMobile() ? $('.final-box--m', root) : $('.final-box--d', root);
    if (!window.gsap || reduced) return;
    const ticket = $('[data-ticket]', box), stamp = $('[data-ticket-stamp]', box);
    gsap.fromTo(ticket, { y: -60, opacity: 0, rotate: -3 }, { y: 0, opacity: 1, rotate: 0, duration: .7, ease: 'back.out(1.4)' });
    gsap.fromTo($$('.final-links .btn', box), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .35, stagger: .07, delay: .7 });
    gsap.fromTo(stamp, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: .9, duration: .3, ease: 'power4.in', delay: .55,
      onComplete: () => gsap.fromTo(ticket, { x: -5 }, { x: 0, duration: .4, ease: 'elastic.out(1.2,.3)' }) });
    gsap.fromTo('.final-officer', { y: 120, opacity: 0 }, { y: 0, opacity: 1, duration: .6, delay: 1, ease: 'back.out(1.5)' });
  }

  // «Поделиться»: системное меню или копирование ссылки
  const toast = $('[data-toast]');
  function showToast(text) {
    toast.textContent = text; toast.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { toast.hidden = true; }, 2200);
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-action="share"]');
    if (!b) return;
    e.preventDefault();
    const url = location.origin + location.pathname + location.search;
    const data = { title: 'Досмотр — интерактивное портфолио Арины Лукинской', text: 'Пройдите досмотр: 8 лотков, 8 проектов, один сержант.', url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      showToast('Ссылка скопирована');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      showToast('Скопируйте ссылку: ' + url);
    }
  });

  function enterScene(scene, from) {
    if (scene === 'final') return enterFinal();
    if (scene === 'belt') {
      // одна сцена, два такта: лотки въезжают (реплика распаковки) → сканер включается (реплика «Пищит!»)
      const u = D.scenes.unpack, b = D.scenes.belt;
      return belt.enter({
        replay: from !== 'case',
        onStart: () => say((isMobile() && u.lineM) || u.line, [], u.mood),
        onReady: () => { say((isMobile() && b.lineM) || b.line, b.actions, b.mood); syncFit(); }
      });
    }
    if (!window.gsap || reduced) return;
    const root = $(`[data-scene-id="${scene}"]`);
    if (scene === 'desk') {
      gsap.fromTo($$('.passport3d, .passport-flat, .scan-tag', root), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .5, stagger: .15, delay: .3, ease: 'back.out(1.6)' });
    }
    if (scene === 'about') {
      const book = $$('[data-passport-book]', root).find(b => b.offsetParent);
      if (!book) return;
      gsap.fromTo(book, { opacity: 0, y: 40, scale: .92, rotate: -2 }, { opacity: 1, y: 0, scale: 1, rotate: 0, duration: .6, ease: 'back.out(1.4)' });
      $$('.stamp', book).forEach((st, i) => {
        gsap.fromTo(st, { opacity: 0, scale: 1.8 }, { opacity: .85, scale: 1, duration: .22, ease: 'power3.in', delay: .7 + i * .18,
          onComplete: () => sound.play('stampSoft') });
      });
    }
  }

  // экран 2: клик по паспорту — он «уезжает» к сержанту
  $('[data-passport]').addEventListener('click', () => {
    const go = () => { location.hash = 'about'; };
    if (!window.gsap || reduced) return go();
    gsap.to('[data-passport] > *', { y: isMobile() ? -120 : -200, opacity: 0, duration: .45, ease: 'power2.in',
      onComplete: () => { go(); gsap.set('[data-passport] > *', { clearProps: 'all' }); } });
  });

  /* ---------- Роутер ---------- */
  const SCENES = ['splash', 'start', 'desk', 'about', 'unpack', 'belt', 'case', 'final', 'works'];
  const closeBtn = $('[data-close]');
  let returnTo = 'belt';

  function parseHash() {
    const h = location.hash.replace('#', '');
    if (h === 'next-case') {
      const next = D.cases.find(c => !seen.has(c.id)) || D.cases[0];
      return { scene: 'case', id: next.id };
    }
    if (h === 'unpack') { history.replaceState(null, '', '#belt'); return { scene: 'belt' }; }
    const m = h.match(/^case-(\d+)$/);
    if (m) return { scene: 'case', id: +m[1] };
    return { scene: SCENES.includes(h) ? h : 'start' };
  }

  // распаковка и лента — одна сцена (один кадр), разные режимы
  const domOf = id => (id === 'unpack' ? 'belt' : id);
  function show(sceneId) {
    if (current === sceneId) return false;
    const prev = current && $(`[data-scene-id="${domOf(current)}"]`);
    const next = $(`[data-scene-id="${domOf(sceneId)}"]`);
    const same = prev === next;
    document.body.dataset.scene = sceneId;
    if (!same) {
      if (prev) prev.classList.remove('is-active');
      next.classList.add('is-active');
      next.scrollTop = 0;
      if (window.gsap && !reduced) gsap.fromTo(next, { opacity: 0 }, { opacity: 1, duration: .35, ease: 'power1.out' });
      if (prev && !['case', 'final'].includes(sceneId)) sound.play('whoosh');
    }
    current = sceneId;
    sound.setZone(zoneOf(sceneId));
    syncHud();
    return true;
  }

  function route() {
    const { scene, id } = parseHash();
    if (location.hash === '#next-case') history.replaceState(null, '', `#case-${id}`);
    if (scene === 'case' && !renderCase(id)) { location.hash = 'belt'; return; }
    if (scene !== 'case') returnTo = scene === 'works' ? 'works' : (['belt', 'final'].includes(scene) ? scene : returnTo);
    closeBtn.href = '#' + returnTo;
    caseLabel.hidden = scene !== 'case';
    closeBtn.hidden = scene !== 'case';

    const from = current;
    const changed = show(scene);
    if (changed && scene === 'final') sound.play('victory');

    const cfg = D.scenes[scene];
    if (cfg) {
      setFlaps('status', cfg.status);
      if (scene !== 'belt') say((isMobile() && cfg.lineM) || cfg.line, cfg.actions, cfg.mood);
      syncFit();
      if (changed) enterScene(scene, from);
    } else {
      dialog.hidden = true;
    }
    if (scene === 'works') setFlaps('status', 'ВСЕ РАБОТЫ');
    $('[data-flap="status"]').classList.toggle('flaps--green', scene === 'final');
    if (scene === 'case') setFlaps('status', 'ДОСМОТР');
  }

  /* ---------- Заставка ---------- */
  function preload(urls, onProgress) {
    let done = 0;
    return Promise.all(urls.map(u => new Promise(res => {
      const img = new Image();
      img.onload = img.onerror = () => { onProgress(++done / urls.length); res(); };
      img.src = u;
    })));
  }

  function runSplash() {
    const visited = store.get('visited', false);
    // первый визит — медленно, чтобы было видно, как листаются буквы; повторный — быстро
    const slow = !visited && !reduced;
    const minTime = reduced ? 0 : (slow ? 6500 : 1500);
    const lamps = $('[data-lamps]');
    const LAMPS = 16;
    for (let i = 0; i < LAMPS; i++) { const l = document.createElement('span'); l.className = 'lamp'; lamps.append(l); }

    const toDur = setFlaps('splash-to', destination, slow
      ? { step: 120, stagger: 330, spin: [9, 14] }
      : { step: 50, stagger: 30, spin: [3, 6] });
    setFlaps('splash-status', 'ЗАГРУЗКА', slow ? { step: 110, stagger: 140, spin: [6, 10], quiet: true } : { quiet: true });
    setFlaps('splash-pct', '0%', { quiet: true, spin: [1, 2] });
    const t0 = performance.now();

    // шутки бегущей строкой
    const ticker = $('[data-ticker]');
    let j = 0, splashDone = false;
    const jokeTimer = setInterval(() => {
      j = (j + 1) % D.splashJokes.length;
      if (window.gsap && !reduced) {
        gsap.to(ticker, { yPercent: -100, opacity: 0, duration: .25, onComplete() {
          if (splashDone) return;
          ticker.textContent = D.splashJokes[j];
          gsap.fromTo(ticker, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .25 });
        } });
      } else ticker.textContent = D.splashJokes[j];
    }, 1200);

    soundBtn.classList.add('is-pulse');

    let real = 0, shown = 0, lastPct = -1;
    preload(['assets/img/scene-start.webp'], p => { real = p; });

    // setInterval, а не rAF: в фоновой вкладке загрузка тоже доходит до 100 %
    const tickTimer = setInterval(() => {
      const timeP = minTime ? Math.min(1, (performance.now() - t0) / minTime) : 1;
      shown = Math.max(shown, Math.min(real, timeP));
      const pct = Math.min(100, Math.floor(shown * 20) * 5); // шаг 5 %, чтобы цифры успевали читаться
      if (pct !== lastPct) {
        lastPct = pct;
        setFlaps('splash-pct', pct + '%', { quiet: true, step: 45, spin: [1, 3] });
        $$('.lamp', lamps).forEach((l, i) => l.classList.toggle('is-on', i < Math.round(shown * LAMPS)));
      }
      if (shown >= 1 && performance.now() - t0 >= toDur) { clearInterval(tickTimer); finish(); }
    }, 50);

    async function finish() {
      splashDone = true;
      clearInterval(jokeTimer);
      if (window.gsap) gsap.killTweensOf(ticker);
      store.set('visited', true);
      // 100 %: статус перещёлкивается на «ПОСАДКА», затем объявление и кнопка
      const d = setFlaps('splash-status', 'ПОСАДКА', slow ? { step: 90, stagger: 110, spin: [5, 8] } : { step: 55, spin: [3, 5] });
      await wait(d + 150);
      sound.play('chime');
      ticker.innerHTML = '<span class="dot"></span>Сержант Багажов ждёт у стойки 3';
      if (window.gsap && !reduced) gsap.fromTo(ticker, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .35 });
      const go = $('[data-go="start"]');
      go.hidden = false;
      if (window.gsap && !reduced) gsap.from(go, { y: 12, opacity: 0, duration: .35, delay: .15 });
      go.focus({ preventScroll: true });
    }
  }

  $('[data-go="start"]').addEventListener('click', () => {
    sound.ensure();
    sound.play('ding');
    soundBtn.classList.remove('is-pulse');
    if (location.hash === '#start') route(); else location.hash = 'start';
  });

  /* ---------- Лайтбокс ---------- */
  const lb = $('[data-lightbox]');
  const lbImg = $('[data-lightbox-img]');
  window.openLightbox = (src, alt) => { lbImg.src = src; lbImg.alt = alt || ''; lb.hidden = false; $('[data-lightbox-close]').focus(); };
  const closeLightbox = () => { lb.hidden = true; lbImg.removeAttribute('src'); };
  $('[data-lightbox-close]').addEventListener('click', closeLightbox);
  lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!lb.hidden) return closeLightbox();
    if (current === 'case') location.hash = returnTo;
  });

  /* ---------- Старт ---------- */
  $('[data-resume]').href = D.links.resume;
  $$('[data-link]').forEach(a => { a.href = D.links[a.dataset.link]; });
  setFlaps('to', destination, { quiet: true });
  if (params.get('to')) {
    $$('[data-ticket-city]').forEach(el => { el.textContent = params.get('to'); });
  }
  renderCounter();
  window.addEventListener('hashchange', route);
  syncHud();

  if (location.hash && location.hash !== '#splash') {
    route(); // прямая ссылка (#works, #case-3) — без заставки
  } else {
    show('splash');
    runSplash();
  }
})();
