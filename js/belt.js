/* «Досмотр» — экран 5: лента, 8 лотков, рентген-сканер.
   Лента едет, лотки въезжают «поездом» (desktop — колоннами по два справа,
   mobile — парами снизу), сканер следует за курсором / пальцем,
   под кругом виден рентген лотка, бирка подсказывает находку. */
window.initBelt = function initBelt(opts) {
  'use strict';
  const { D, sound, isMobile, reduced } = opts;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const scene = $('[data-scene-id="belt"]');
  const world = $('[data-belt-world]');
  const trayLayer = $('[data-belt-trays]');
  const xrayLayer = $('[data-xray]');
  const xrayTrays = $('[data-xray-trays]');
  const ring = $('[data-scan-ring]');
  const tagWrap = $('[data-scan-tagwrap]');
  const tagTitle = $('[data-scan-title]');
  const cord = $('[data-scan-cord]');
  const hint = $('[data-belt-hint]');

  // позиции лотков из макета: desktop 4×2 (232×204), mobile 2×4 (150×132)
  const POS_D = [[184, 130], [464, 130], [744, 130], [1024, 130], [184, 384], [464, 384], [744, 384], [1024, 384]];
  const POS_M = [[36, 168], [204, 168], [36, 324], [204, 324], [36, 480], [204, 480], [36, 636], [204, 636]];
  const SIZE_D = [232, 204], SIZE_M = [150, 132];

  D.cases.forEach((c, i) => {
    const [x, y] = POS_D[i], [mx, my] = POS_M[i];
    const style = `--x:${x};--y:${y};--w:232;--h:204;--mx:${mx};--my:${my};--mw:150;--mh:132`;
    const a = document.createElement('a');
    a.className = 'fx belt-tray';
    a.href = `#case-${c.id}`;
    a.dataset.tray = i;
    a.setAttribute('style', style);
    a.setAttribute('aria-label', `Лоток ${c.id}: ${c.title} — открыть дело`);
    a.innerHTML = `<img src="assets/img/tray-${c.id}.webp" alt="" draggable="false">`;
    trayLayer.append(a);
    const xr = document.createElement('img');
    xr.className = 'fx xray-tray';
    xr.src = `assets/img/xray-${c.id}.webp`;
    xr.alt = '';
    xr.setAttribute('style', style);
    xrayTrays.append(xr);
  });
  const trays = $$('.belt-tray', trayLayer);
  const movers = [...trays, ...$$('.xray-tray', xrayTrays)];

  /* ---------- геометрия ---------- */
  let s = 1, ox = 0, oy = 0; // масштаб и сдвиг «мира» во вьюпорте
  function layout() {
    const m = isMobile(), vw = window.innerWidth, vh = window.innerHeight;
    if (m) {
      s = vw / 390;
      const dlg = $('[data-dialog]');
      const dlgH = dlg && !dlg.hidden ? dlg.offsetHeight + 32 : 220;
      const h = Math.max(vh, (636 + 132 + 24) * s + dlgH);
      world.style.cssText = `--s:${s};left:0;top:0;width:${vw}px;height:${h}px`;
      ox = 0; oy = 0;
    } else {
      s = Math.min(vw / 1440, vh / 900);
      ox = (vw - 1440 * s) / 2; oy = (vh - 900 * s) / 2;
      world.style.cssText = `--s:${s};left:${ox}px;top:${oy}px;width:${1440 * s}px;height:${900 * s}px;--ox:${ox}px`;
    }
    placeScanner(cur.x, cur.y, true);
  }

  /* ---------- сканер ---------- */
  const R = () => (isMobile() ? 75 : 135); // радиус круга в единицах макета
  const cur = { x: 300, y: 232 };          // центр сканера в единицах макета
  let hovered = -1;

  function trayAt(x, y) {
    const pos = isMobile() ? POS_M : POS_D, [w, h] = isMobile() ? SIZE_M : SIZE_D;
    return pos.findIndex(([tx, ty]) => x >= tx - 6 && x <= tx + w + 6 && y >= ty - 6 && y <= ty + h + 6);
  }

  function placeScanner(x, y, silent) {
    cur.x = x; cur.y = y;
    const r = R();
    const px = x * s, py = y * s, pr = r * s;
    xrayLayer.style.clipPath = `circle(${pr}px at ${px}px ${py}px)`;
    // кольцо: svg 326×326, круг r=130 с центром (163,153)
    const k = (r * 2) / 260;
    ring.style.width = ring.style.height = `${326 * k * s}px`;
    ring.style.left = `${px - 163 * k * s}px`;
    ring.style.top = `${py - 153 * k * s}px`;

    const idx = trayAt(x, y);
    if (idx !== hovered) {
      hovered = idx;
      trays.forEach((t, i) => t.classList.toggle('is-scanned', i === idx));
      if (idx >= 0) {
        const c = D.cases[idx];
        tagTitle.textContent = c.find || c.tag || c.title;
        if (!silent) sound.play('scan');
      }
      tagWrap.classList.toggle('is-hidden', idx < 0);
    }
    // бирка: desktop — справа от кольца на шнурке (у правого края — слева), mobile — под кольцом
    if (isMobile()) {
      tagWrap.style.left = `${Math.max(8, Math.min(px - 110 * s, window.innerWidth - 8 - 245 * s))}px`;
      const wTop = world.getBoundingClientRect().top;
      const dlg = document.querySelector('[data-dialog]');
      const dlgTop = dlg && !dlg.hidden ? dlg.getBoundingClientRect().top : window.innerHeight;
      const tagH = 74 * s, below = py + (r + 8) * s;
      const fitsBelow = wTop + below + tagH < dlgTop - 8;
      tagWrap.style.top = `${fitsBelow ? below : py - (r + 8) * s - tagH}px`;
      cord.style.display = 'none';
    } else {
      const right = x + 171 + 239 < 1440;
      const tx = right ? x + 171 : x - 171 - 239;
      tagWrap.style.left = `${tx * s}px`;
      tagWrap.style.top = `${(y - 87) * s}px`;
      cord.style.display = '';
      cord.style.left = `${(right ? x + r - 6 : x - r - 38) * s}px`;
      cord.style.top = `${(y - 50) * s}px`;
      cord.style.width = `${44 * s}px`;
    }
  }

  // плавное следование за курсором
  let target = { ...cur }, raf = 0;
  function follow() {
    const k = reduced ? 1 : .22;
    const nx = cur.x + (target.x - cur.x) * k, ny = cur.y + (target.y - cur.y) * k;
    placeScanner(nx, ny);
    if (Math.abs(target.x - nx) > .3 || Math.abs(target.y - ny) > .3) raf = requestAnimationFrame(follow);
    else raf = 0;
  }
  function aim(x, y) {
    // держим сканер в пределах ленты
    if (isMobile()) { x = Math.max(36, Math.min(354, x)); y = Math.max(150, y); }
    else { x = Math.max(120, Math.min(1320, x)); y = Math.max(150, Math.min(560, y)); }
    target = { x, y };
    if (!raf) raf = requestAnimationFrame(follow);
  }
  const toWorld = e => {
    const r = world.getBoundingClientRect();
    return [(e.clientX - r.left) / s, (e.clientY - r.top) / s];
  };
  scene.addEventListener('pointermove', e => {
    if (scene.dataset.mode !== 'belt' || e.target.closest('.dialog, .hud')) return;
    aim(...toWorld(e));
  });
  scene.addEventListener('pointerdown', e => {
    if (scene.dataset.mode === 'belt' && e.pointerType !== 'mouse' && !e.target.closest('.dialog, .hud')) aim(...toWorld(e));
  });
  // клавиатура: фокус на лотке — сканер наезжает на него
  trays.forEach((t, i) => t.addEventListener('focus', () => {
    const [x, y] = (isMobile() ? POS_M : POS_D)[i], [w, h] = isMobile() ? SIZE_M : SIZE_D;
    aim(x + w / 2, y + h / 2);
  }));

  // mobile: подсказка «ещё 4 лотка ниже» прячется после прокрутки
  scene.addEventListener('scroll', () => {
    hint.classList.toggle('is-hidden', scene.scrollTop > 40);
    if (isMobile()) placeScanner(cur.x, cur.y, true);
  }, { passive: true });

  window.addEventListener('resize', layout);

  /* ---------- въезд: лента едет, все 8 лотков «поездом» ----------
     mode: 'unpack' — распаковка (сержант доволен, сканера нет),
           'belt'   — досмотр (сканер, удивлённый сержант).
     Распаковка → лента: тот же кадр, лотки уже на месте, просто включается сканер. */
  const officerThumbs = $('.officer-thumbs', world);
  const scanBits = () => [ring, tagWrap, cord, xrayLayer];
  let arrived = false;
  function revealScanner() {
    if (window.gsap && !reduced) gsap.fromTo(scanBits(), { opacity: 0 }, { opacity: 1, duration: .35 });
    else scanBits().forEach(el => { el.style.opacity = 1; });
    sound.play('detector');
  }
  const officerSurprised = $('.officer-surprised', world);
  function enter(opts = {}) {
    layout();
    const m = isMobile();
    // вернулись из дела — лотки уже на месте, сразу досмотр
    if (arrived && !opts.replay) {
      scene.dataset.mode = 'belt';
      scanBits().forEach(el => { el.style.opacity = 1; });
      opts.onReady && opts.onReady();
      return;
    }
    scene.dataset.mode = 'unpack';
    hint.classList.remove('is-hidden');
    scene.scrollTop = 0;
    placeScanner(m ? 111 : 300, m ? 234 : 232, true);
    target = { ...cur };
    opts.onStart && opts.onStart();
    const ready = () => {
      arrived = true;
      scene.dataset.mode = 'belt';
      if (window.gsap && !reduced) gsap.fromTo(officerSurprised, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .4, ease: 'back.out(1.6)' });
      revealScanner();
      opts.onReady && opts.onReady();
    };
    if (!window.gsap || reduced) return ready();
    const dist = (m ? 900 : 1500) * s;
    const prop = m ? 'y' : 'x', bgVar = m ? '--belt-y' : '--belt-x';
    gsap.killTweensOf(movers);
    gsap.set(movers, { [prop]: dist });
    gsap.set(scanBits(), { opacity: 0 });
    gsap.fromTo(officerThumbs, { opacity: 0, x: 80 }, { opacity: 1, x: 0, duration: .6, delay: .6, ease: 'back.out(1.5)' });
    gsap.fromTo(scene, { [bgVar]: 0 }, { [bgVar]: -dist, duration: 2.6, ease: 'power2.out' });
    gsap.to(movers, { [prop]: 0, duration: 2.6, ease: 'power2.out', onComplete: () => setTimeout(ready, 350) });
    sound.play('belt');
  }
  return { enter, layout };
};
