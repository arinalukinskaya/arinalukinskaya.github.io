/* «Досмотр» — звук. Всё синтезируется WebAudio: файлы не нужны.
   Зоны аэропорта (фон), табло, сержант, интерфейс, финал. */
window.createSound = function createSound(store) {
  'use strict';

  const S = {
    on: store.get('sound', true),
    ctx: null, master: null, sfx: null, bed: null, noiseBuf: null,
    zone: null, amb: null,
    // фон зала выключен: синтезированный гул звучит искусственно. Включить — true (или заменить записью).
    ambientEnabled: false,

    /* ---------- база ---------- */
    ensure() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
        const c = this.ctx;
        this.master = c.createGain(); this.master.gain.value = this.on || this.ambOn ? 1 : 0; this.master.connect(c.destination);
        this.sfx = c.createGain(); this.sfx.gain.value = 1.5; this.sfx.connect(this.master);
        this.bed = c.createGain(); this.bed.gain.value = 0; this.bed.connect(this.master);
        const len = c.sampleRate * 3, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = b;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    ready() { return this.on && this.ensure() && this.ctx.state === 'running'; },
    // фон аэропорта включается и выключается отдельно от звуков игры
    setAmbOn(v) {
      this.ambOn = v; store.set('ambient', v);
      if (this.zone) this.setZone(this.zone, true);
    },
    setOn(v) {
      this.on = v; store.set('sound', v);
      if (this.ctx) this.master.gain.setTargetAtTime(v ? 1 : 0, this.ctx.currentTime, .08);
      if (v && this.zone) this.setZone(this.zone, true);
    },
    env(g, t, a, peak, dur) {
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + a);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    },
    osc(freq, t, dur, { type = 'sine', gain = .1, attack = .005, to = null, out = this.sfx, pan = 0 } = {}) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      this.env(g, t, attack, gain, dur);
      o.connect(g); this.route(g, out, pan); o.start(t); o.stop(t + dur + .05);
      return o;
    },
    noise(t, dur, { gain = .1, freq = 3000, q = 1, type = 'bandpass', attack = .001, to = null, out = this.sfx, pan = 0 } = {}) {
      const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf; s.loop = true;
      f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
      this.env(g, t, attack, gain, dur);
      s.connect(f).connect(g); this.route(g, out, pan);
      s.start(t, Math.random() * 2); s.stop(t + dur + .05);
    },
    route(node, out, pan) {
      if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; node.connect(p).connect(out); }
      else node.connect(out);
    },

    /* ---------- табло ---------- */
    // мягкая дробь пластинок: щелчок на каждый шаг флапа + «клак» в конце
    clatter(ms, step = 55) {
      if (!this.ready() || ms <= 0) return;
      const t0 = this.ctx.currentTime, gap = Math.max(.022, step / 1000 / 2.2);
      const n = Math.floor(ms / 1000 / gap);
      for (let i = 0; i < n; i++) {
        const t = t0 + i * gap + Math.random() * gap * .5;
        this.noise(t, .012, { gain: .035 + Math.random() * .02, freq: 2600 + Math.random() * 1400, q: 6 });
        if (i % 4 === 0) this.osc(1150 + Math.random() * 250, t, .02, { type: 'triangle', gain: .008 });
      }
      const te = t0 + ms / 1000;
      this.noise(te, .045, { gain: .07, freq: 1200, q: 2 });
      this.osc(880, te, .08, { type: 'triangle', gain: .018 });
    },

    /* ---------- сержант: бормотание под эмоцию (без слов, как в играх) ---------- */
    // слог: «голос» = пила через две форманты гласной
    syl(t, dur, f0, f1, vowel = 'о', gain = .07) {
      const V = { а: [750, 1150], о: [480, 820], у: [330, 700], э: [540, 1650], ы: [380, 1500], м: [260, 900] }[vowel];
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), mix = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      // лёгкое вибрато — живой голос
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.5; lg.gain.value = f0 * .025;
      lfo.connect(lg).connect(o.frequency);
      V.forEach((fr, k) => {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = 6;
        const bg = c.createGain(); bg.gain.value = k ? .5 : 1;
        o.connect(bp).connect(bg).connect(mix);
      });
      this.env(g, t, .03, gain, dur);
      mix.connect(g).connect(this.sfx);
      o.start(t); lfo.start(t); o.stop(t + dur + .05); lfo.stop(t + dur + .05);
    },
    sarge(mood) {
      if (!this.ready()) return;
      this.duck(900);
      const t = this.ctx.currentTime + .05;
      switch (mood) {
        case 'grumble': // «Хм-м…» — подозрительно, сверху вниз, ворчливо
          this.syl(t, .55, 125, 95, 'м', .09);
          this.syl(t + .6, .3, 110, 90, 'у', .06);
          break;
        case 'curious': // «М-м?» — с интересом, вопросительная интонация вверх
          this.syl(t, .45, 115, 165, 'м', .08);
          break;
        case 'surprised': // «О!» — удивлён, резко вверх
          this.syl(t, .28, 150, 290, 'о', .1);
          break;
        case 'pleased': // «Ага!» — доволен
          this.syl(t, .14, 140, 150, 'а', .08);
          this.syl(t + .16, .3, 185, 160, 'а', .09);
          break;
        case 'stern': // «Так-так» — строго, два коротких
          this.syl(t, .14, 120, 110, 'а', .08);
          this.syl(t + .2, .18, 118, 100, 'а', .08);
          break;
        case 'happy': // «Хо-хо-хо!» — радостно
          [0, .2, .4].forEach((d, i) => this.syl(t + d, .16, 190 - i * 15, 170 - i * 15, 'о', .09));
          break;
      }
    },

    /* ---------- интерфейс и события ---------- */
    play(name) {
      if (!this.ready()) return;
      const t = this.ctx.currentTime;
      switch (name) {
        case 'click': // мягкий «ток» кнопки
          this.osc(540, t, .07, { gain: .045, to: 360 });
          this.osc(1080, t, .03, { type: 'triangle', gain: .01 });
          break;
        case 'type': // печать реплики: короткий «голосок» сержанта, как в играх
          this.syl(t, .055, 120 + Math.random() * 45, 110, ['а', 'о', 'э', 'у'][Math.random() * 4 | 0], .045);
          break;
        case 'scan': // лоток под сканером: мягкий «пик», без резкости
          this.osc(1318, t, .12, { gain: .03, attack: .012 });
          this.osc(1760, t + .1, .16, { gain: .022, attack: .012 });
          break;
        case 'detector': // «Пищит!» — тихое приятное «пи-пи-пи», как рамка вдалеке
          [0, .16, .32].forEach((d, i) => {
            this.osc(1175, t + d, .12, { gain: .032 - i * .005, attack: .015 });
            this.osc(2350, t + d, .08, { gain: .006, attack: .015 });
          });
          break;
        case 'ding': // «пристегните ремни»
          this.osc(1175, t, 1.1, { gain: .05 }); this.osc(1175 * 2.7, t, .25, { gain: .006 });
          break;
        case 'chime': // «динь-дон-динь» — объявление посадки
          this.duck(2200);
          [[784, 0], [988, .22], [1319, .44]].forEach(([f, d]) => {
            this.osc(f, t + d, 1.4, { gain: .08, attack: .01 });
            this.osc(f * 2, t + d, .5, { gain: .018 });
          });
          break;
        case 'stamp':
          this.noise(t, .14, { gain: .28, freq: 450, type: 'lowpass', q: .7 });
          this.osc(150, t, .28, { gain: .3, to: 45 });
          this.noise(t + .01, .05, { gain: .06, freq: 3200, q: 1 });
          break;
        case 'tray': // пластиковый лоток опускается на ленту
          this.noise(t, .07, { gain: .16, freq: 700, q: 1.2 });
          this.osc(120, t, .16, { gain: .16, to: 70 });
          this.noise(t + .08, .04, { gain: .05, freq: 1400, q: 2 });
          break;
        case 'stampSoft': // виза в паспорте — лёгкий шлепок
          this.noise(t, .07, { gain: .12, freq: 600, type: 'lowpass', q: .7 });
          this.osc(180, t, .12, { gain: .1, to: 80 });
          break;
        case 'belt': // лента поехала: гул мотора, затем «клак» остановки
          this.noise(t, 2.3, { gain: .09, freq: 180, to: 420, type: 'lowpass', q: .8, attack: .25 });
          this.osc(55, t, 2.3, { type: 'sawtooth', gain: .03, attack: .3, to: 75 });
          this.noise(t + 2.3, .08, { gain: .18, freq: 700, q: 1.2 });
          this.osc(110, t + 2.3, .14, { gain: .14, to: 60 });
          break;
        case 'whoosh': // самолёт пролетает вдалеке — смена сцены
          this.noise(t, .9, { gain: .035, freq: 260, to: 1400, q: .9, attack: .35 });
          break;
        case 'victory': this.victory(t); break;
      }
    },
    // финал «Годен к вылету»: штамп → победные фанфары → взлёт
    victory(t) {
      this.duck(3500);
      this.play('stamp');
      const brass = (f, at, dur, g = .05) => {
        const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), gn = c.createGain();
        o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f; o2.frequency.value = f * 1.003;
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, at); lp.frequency.linearRampToValueAtTime(2600, at + .08);
        this.env(gn, at, .03, g, dur);
        o.connect(lp); o2.connect(lp); lp.connect(gn).connect(this.sfx);
        o.start(at); o2.start(at); o.stop(at + dur + .05); o2.stop(at + dur + .05);
      };
      const s = t + .35;
      [[523, 0, .16], [659, .16, .16], [784, .32, .16], [1047, .48, .9]].forEach(([f, d, l]) => brass(f, s + d, l));
      [523, 659, 784].forEach(f => brass(f, s + .48, 1.2, .025)); // аккорд под финальной нотой
      [0, .5, 1, 1.5].forEach(d => this.osc(2093, s + .5 + d * .25, .3, { gain: .015 })); // искры-колокольчики
      this.noise(s + .9, 2.4, { gain: .05, freq: 200, to: 2500, q: .7, attack: 1 }); // взлёт
      this.sarge('happy');
    },

    /* ---------- фон: звуковые зоны аэропорта ---------- */
    /* Зоны: pad — мягкий аккорд «лаунжа» (частоты, Гц), bed — гул зала, motor — лента.
       events — «раз в N секунд» (0 — нет). Без шуршащих шумов: только редкие узнаваемые звуки. */
    ZONES: {
      hall: { bed: .7, pad: [130.81, 196.00, 246.94, 329.63], padGain: 1,   motor: 0,  events: { tray: 16, detector: 22, pa: 50 } },
      belt: { bed: .6, pad: [146.83, 220.00, 277.18, 369.99], padGain: .8,  motor: 1,  events: { tray: 8,  detector: 12, pa: 70 } },
      case: { bed: .3, pad: [110.00, 164.81, 220.00, 261.63], padGain: .6,  motor: 0,  events: { tray: 0,  detector: 0,  pa: 0 } },
      gate: { bed: .6, pad: [174.61, 220.00, 261.63, 329.63], padGain: 1.1, motor: 0,  events: { pa: 30, jet: 35 } }
    },
    startBed() {
      if (this.amb) return;
      const c = this.ctx, a = this.amb = { timers: [] };
      // гул зала: очень низкий и тихий, без шипения
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
      a.room = c.createGain(); a.room.gain.value = 0;
      src.connect(lp).connect(a.room).connect(this.bed); src.start();
      // эмбиент-пэд: 4 мягких тона, каждый медленно «дышит» громкостью
      a.pad = c.createGain(); a.pad.gain.value = 0;
      const padLp = c.createBiquadFilter(); padLp.type = 'lowpass'; padLp.frequency.value = 900;
      padLp.connect(a.pad).connect(this.bed);
      a.voices = this.ZONES.hall.pad.map((f, i) => {
        const o = c.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f;
        o.detune.value = (Math.random() - .5) * 8;
        const g = c.createGain(); g.gain.value = .25;
        const lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = .04 + Math.random() * .05; lg.gain.value = .18;
        lfo.connect(lg).connect(g.gain);
        let node = g;
        if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = [-.4, .3, -.2, .45][i]; g.connect(pn); node = pn; }
        o.connect(g); node.connect(padLp); o.start(); lfo.start();
        return o;
      });
      // лента транспортёра
      const m = c.createOscillator(); m.type = 'sawtooth'; m.frequency.value = 48;
      const mlp = c.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 120;
      a.motor = c.createGain(); a.motor.gain.value = 0;
      m.connect(mlp).connect(a.motor).connect(this.bed); m.start();
      this.bed.gain.setTargetAtTime(1, c.currentTime, 1.5);
      a.timers.push(setInterval(() => this.ambientEvents(), 1000));
    },
    // случайные события зоны: раз в секунду бросаем кубик с частотой «раз в N секунд»
    ambientEvents() {
      const z = this.ZONES[this.zone]; if (!z || !this.ready()) return;
      const t = this.ctx.currentTime, out = this.bed, pan = () => Math.random() * 1.6 - .8;
      const roll = n => n && Math.random() < 1 / n;
      if (roll(z.events.tray)) { // пластиковый лоток ставят на стол
        const p = pan();
        this.noise(t, .06, { gain: .05, freq: 900, q: 1.5, out, pan: p });
        this.osc(110, t, .12, { gain: .05, to: 70, out, pan: p });
        if (Math.random() < .5) this.noise(t + .09, .04, { gain: .03, freq: 1200, q: 2, out, pan: p });
      }
      if (roll(z.events.detector)) { // рамка металлоискателя вдалеке
        const p = pan(), lp = { out, pan: p };
        this.osc(950, t, .12, { type: 'square', gain: .006, ...lp });
        this.osc(950, t + .18, .12, { type: 'square', gain: .006, ...lp });
      }
      if (roll(z.events.pa)) { // далёкое объявление «динь-дон»
        [[659, 0], [523, .4]].forEach(([f, d]) => this.osc(f, t + d, 1.6, { gain: .012, attack: .02, out }));
      }
      if (roll(z.events.jet)) { // самолёт за окном
        this.noise(t, 5, { gain: .025, freq: 150, to: 600, q: .6, attack: 2, type: 'lowpass', out });
      }
    },
    /* ---------- фон из записи: аэропорт Бойсе (CC0) + зал ожидания (Pixabay) ---------- */
    ambientUrl: 'assets/audio/airport-a.m4a',
    // громкость фона по зонам (0…1 от уровня записи)
    ZONE_LEVEL: { hall: .1, belt: .09, case: .03, gate: .1 },
    ambOn: store.get('ambient', true),
    level: 0, duckUntil: 0,
    loadAmbient(url = this.ambientUrl) {
      if (this._ambUrl === url && this._ambP) return this._ambP;
      this._ambUrl = url;
      this._ambP = fetch(url)
        .then(r => r.arrayBuffer())
        .then(buf => new Promise((res, rej) => this.ensure().decodeAudioData(buf, res, rej)))
        .then(decoded => decoded)
        .catch(() => null);
      return this._ambP;
    },
    async playAmbient(url = this.ambientUrl) {
      const buf = await this.loadAmbient(url);
      if (!buf || !this.ctx) return;
      if (this.file && this.file.url === url) return;
      this.stopAmbient();
      const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf; src.loop = true; g.gain.value = 0;
      src.connect(g).connect(this.master);
      src.start(0, Math.random() * buf.duration); // каждый визит — с другого места петли
      this.file = { src, g, url };
    },
    stopAmbient() {
      if (!this.file) return;
      const { src, g } = this.file, t = this.ctx.currentTime;
      g.gain.setTargetAtTime(0, t, .3); src.stop(t + 1.5);
      this.file = null;
    },
    async setZone(zone, force) {
      if (!force && zone === this.zone) return;
      this.zone = zone;
      if (!this.ensure() || this.ctx.state !== 'running') return;
      const level = zone && this.ambOn ? (this.ZONE_LEVEL[zone] ?? 0) : 0;
      if (level && !this.file) {
        this._starting = this._starting || this.playAmbient().finally(() => { this._starting = null; });
        await this._starting;
      }
      if (zone !== this.zone) return; // пока грузилось, ушли в другую зону
      this.level = level;
      this.applyLevel(1.2);
    },
    applyLevel(tc = .25) {
      if (!this.file) return;
      const ducked = this.ctx.currentTime < this.duckUntil;
      this.file.g.gain.setTargetAtTime(this.level * (ducked ? .4 : 1), this.ctx.currentTime, tc);
    },
    /* Как в играх: пока говорит сержант или звучит важный сигнал, фон отходит на второй план */
    duck(ms) {
      if (!this.file || !this.ctx) return;
      this.duckUntil = Math.max(this.duckUntil, this.ctx.currentTime + ms / 1000);
      this.applyLevel(.15);
      clearTimeout(this._duckT);
      this._duckT = setTimeout(() => this.applyLevel(.8), (this.duckUntil - this.ctx.currentTime) * 1000 + 30);
    }
  };
  return S;
};
