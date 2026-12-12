/* =========================================================
   Teaser page — vertical marquee + wipe slideshow
   依存ライブラリなし（Web Animations API を使用）
   ========================================================= */
(() => {
  'use strict';

  /* ---------- 設定 ---------- */
  const DEFAULTS = {
    slides: [],             // [{ src: 'images/01.jpg', alt: '...' }, { src: 'movies/02.mp4', poster: '...' }, ...]
    placeholderCount: 8,    // slides が空のときに生成するダミー枚数
    duration: 5000,         // 画像1枚あたりの表示時間（円が描き終わるまで, ms）
    randomStart: false,     // true で開始画像をランダムに
    videoTimeout: 8000,     // 動画の読み込み待ちの上限（超えたら飛ばす, ms）
    embedTimeout: 12000,    // HTML（iframe）スライドの読み込み待ちの上限（ms）
    fit: 'auto',            // 画像・動画の収め方：'auto' | 'cover'（全面）| 'contain'（全体を収める）
    maxCrop: 0.2,           // 'auto' のとき、切り取られる割合がこれを超えたら全体を収める（0.2 = 20%）
    wipe: {
      inDuration: 250,      // 板が覆うまで
      outDuration: 360,     // 板が抜けるまで
      stagger: 100,         // 赤→黒の時間差
      hold: 150,            // 覆った状態で止まる時間
      easeIn: 'cubic-bezier(0.76, 0, 0.24, 1)',
      easeOut: 'cubic-bezier(0.33, 1, 0.68, 1)',
    },
    circleEase: 'cubic-bezier(0.45, 0, 0.55, 1)',
  };

  const user = window.TEASER_CONFIG || {};
  const CONFIG = {
    ...DEFAULTS,
    ...user,
    wipe: { ...DEFAULTS.wipe, ...(user.wipe || {}) },
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* =======================================================
     1. Marquee（左カラムの無限スクロール文字）
     ======================================================= */

  function buildMarquee(el) {
    const track = $('.marquee__track', el);
    $$('[data-clone]', track).forEach((n) => n.remove());

    const item = track.firstElementChild;
    const vertical = getComputedStyle(item).writingMode.startsWith('vertical');
    const rect = item.getBoundingClientRect();
    const itemLen = vertical ? rect.height : rect.width;
    const boxLen = vertical ? el.clientHeight : el.clientWidth;
    if (!itemLen || !boxLen) return;

    // 1コピー分ずらしたときに継ぎ目が見えないよう、画面＋1つ分複製
    const copies = Math.ceil(boxLen / itemLen) + 1;
    for (let i = 1; i < copies; i++) {
      const clone = item.cloneNode(true);
      clone.dataset.clone = '';
      track.appendChild(clone);
    }

    const speed = parseFloat(el.dataset.speed) || 20; // px / 秒
    track.style.setProperty('--distance', `${itemLen}px`);
    track.style.setProperty('--duration', `${itemLen / speed}s`);
  }

  function setupMarquees() {
    const marquees = $$('.marquee');
    const buildAll = () => marquees.forEach(buildMarquee);
    buildAll();

    let timer;
    window.addEventListener('resize', () => {
      clearTimeout(timer);
      timer = setTimeout(buildAll, 150);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(buildAll);
    }
  }

  /* =======================================================
     2. スライド（画像 / 動画 / HTML）の準備
     ======================================================= */

  const VIDEO_RE = /\.(mp4|m4v|webm|mov)(\?|#|$)/i;
  const EMBED_RE = /\.html?(\?|#|$)/i;

  function normalizeSlide(s) {
    const o = typeof s === 'string' ? { src: s } : { ...s };
    o.type = o.type
      || (o.template ? 'panel'
        : VIDEO_RE.test(o.src) || /^data:video\//.test(o.src) ? 'video'
        : EMBED_RE.test(o.src) ? 'embed' : 'image');
    return o;
  }

  function createMediaElement(slide) {
    let el;
    if (slide.type === 'video') {
      el = document.createElement('video');
      // 自動再生の条件：ミュート + インライン再生
      el.muted = true;
      el.defaultMuted = true;
      el.playsInline = true;
      el.setAttribute('muted', '');
      el.setAttribute('playsinline', '');
      el.setAttribute('disablepictureinpicture', '');
      el.setAttribute('disableremoteplayback', '');
      el.preload = 'metadata';
      if (slide.poster) el.poster = slide.poster;
      if (slide.alt) el.setAttribute('aria-label', slide.alt);
      el.src = slide.src;
    } else if (slide.type === 'panel') {
      // ページ内の <template> を複製して表示（文章・リンク・写真を HTML で書ける）
      el = document.createElement('div');
      const tpl = document.querySelector(slide.template);
      if (tpl && tpl.content) el.appendChild(tpl.content.cloneNode(true));
      el.setAttribute('role', 'group');
      if (slide.alt) el.setAttribute('aria-label', slide.alt);
    } else if (slide.type === 'embed') {
      // HTML（WebGL モーション等）を iframe で表示。src は prepare() で入れる
      el = document.createElement('iframe');
      el.title = slide.alt || 'slide';
      el.setAttribute('tabindex', '-1');
      el.setAttribute('scrolling', 'no');
      el.setAttribute('allow', 'autoplay');
    } else {
      el = document.createElement('img');
      el.decoding = 'async';
      el.alt = slide.alt || '';
    }
    if (slide.position) el.style.objectPosition = slide.position; // トリミング位置（例: '60% 50%'）
    el.className = 'slideshow__item' + (slide.type === 'panel' ? ' slideshow__panel' : '');
    return el;
  }

  function prepareImage(item) {
    return new Promise((resolve) => {
      const img = item.el;
      img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(true));
      img.onerror = () => resolve(false);
      img.src = item.src;
    });
  }

  function prepareVideo(item) {
    return new Promise((resolve) => {
      const v = item.el;
      if (v.readyState >= 3) return resolve(true);
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        v.removeEventListener('canplay', onReady);
        v.removeEventListener('error', onError);
        resolve(ok);
      };
      const onReady = () => finish(true);
      const onError = () => finish(false);
      v.addEventListener('canplay', onReady);
      v.addEventListener('error', onError);
      const timer = setTimeout(() => finish(v.readyState >= 2), CONFIG.videoTimeout);
      v.preload = 'auto';
      v.load();
    });
  }

  // HTML スライド：{teaser:'ready'} を受け取れば「再生制御できるページ」として扱う
  function prepareEmbed(item) {
    return new Promise((resolve) => {
      const f = item.el;
      let done = false;
      let grace = 0;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        clearTimeout(grace);
        resolve(ok);
      };
      window.addEventListener('message', (e) => {
        if (e.source !== f.contentWindow || !e.data || e.data.teaser !== 'ready') return;
        item.controllable = true;
        if (e.data.duration) item.embedDuration = e.data.duration;
        finish(true);
      });
      // 連携に対応していない普通のページは、読み込み後少し待って表示
      f.addEventListener('load', () => { grace = setTimeout(() => finish(true), 2000); }, { once: true });
      const timer = setTimeout(() => finish(false), CONFIG.embedTimeout);
      f.src = item.src;
    });
  }

  // パネル：中の画像が読み込まれるまで待つ（最大4秒）
  function preparePanel(item) {
    const imgs = $$('img', item.el);
    const loads = imgs.map((img) => (img.complete ? Promise.resolve()
      : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); })));
    return Promise.race([Promise.all(loads), wait(4000)]).then(() => true);
  }

  // 同じスライドを二重に読み込まないよう Promise を使い回す
  function prepare(item) {
    if (!item.ready) {
      item.ready = item.type === 'video' ? prepareVideo(item)
        : item.type === 'embed' ? prepareEmbed(item)
        : item.type === 'panel' ? preparePanel(item)
        : prepareImage(item);
    }
    return item.ready;
  }

  /* =======================================================
     3. Slideshow
     ======================================================= */

  function createSlideshow(slides) {
    const media = $('.slideshow__media');
    const wipe1 = $('.slideshow__wipe--1');
    const wipe2 = $('.slideshow__wipe--2');
    const circle = $('.hud__circle circle');
    const numCurrent = $('.hud__num--current');
    const numTotal = $('.hud__num--total');
    const overlay = $('.overlay');
    const creditEl = $('.credit');
    const soundBtn = $('.sound');
    const soundLabel = soundBtn && $('.sound__label', soundBtn);
    const soundCtrl = $('.sound-ctrl') || soundBtn;
    const volumeEl = $('.volume');

    const LEN = 2 * Math.PI * circle.r.baseVal.value;
    circle.style.setProperty('--len', LEN);
    numTotal.textContent = slides.length;

    // スライドごとに要素を1つ作って重ね、表示中のものだけ見せる
    const items = slides.map((s) => {
      const item = { ...s, el: createMediaElement(s), ready: null, playing: null };
      media.appendChild(item.el);
      return item;
    });
    // 画像は最初に全部先読み、動画は「次に出す1本」だけ先読み（通信量を抑える）
    items.forEach((it) => { if (it.type === 'image') prepare(it); });

    let index = CONFIG.randomStart ? Math.floor(Math.random() * items.length) : 0;
    let drawOn = true;          // true: 円を描く / false: 円を消す（交互）
    let circleAnim = null;
    let progressToken = 0;
    let pending = null;         // INDEX や HUD から指定された移動先
    let pendingDir = 1;         // そのときのワイプの向き
    let wake = null;            // 表示中の待ちを打ち切る関数
    const listeners = [];       // スライドが切り替わったときの通知先

    /* ---- 縦横比：画面と素材の比率が大きく違うときは全体を収め、余白は素材の色をぼかして敷く ---- */
    const box = $('.teaser__visual');
    const ambient = document.createElement('canvas');
    ambient.className = 'slideshow__ambient';
    ambient.width = 64; ambient.height = 36;
    ambient.setAttribute('aria-hidden', 'true');
    media.prepend(ambient);
    const actx = ambient.getContext('2d');
    let ambItem = null, ambRaf = 0, ambLast = 0;
    const drawAmbient = (src) => { try { actx.drawImage(src, 0, 0, ambient.width, ambient.height); } catch (e) { /* noop */ } };
    const stopAmbient = () => { cancelAnimationFrame(ambRaf); ambItem = null; };
    const startAmbient = (it) => {
      stopAmbient();
      ambItem = it;
      if (it.type === 'image' || it.el.readyState >= 2) drawAmbient(it.el);
      if (it.type !== 'video') return;
      const loop = (t) => {                     // 動画は 8fps 程度で色を追従
        if (ambItem !== it) return;
        if (t - ambLast > 120 && it.el.readyState >= 2) { ambLast = t; drawAmbient(it.el); }
        ambRaf = requestAnimationFrame(loop);
      };
      ambRaf = requestAnimationFrame(loop);
    };
    const mediaSize = (it) => (it.type === 'video' ? [it.el.videoWidth, it.el.videoHeight]
      : it.type === 'image' ? [it.el.naturalWidth, it.el.naturalHeight] : [0, 0]);
    const applyFit = () => {
      const it = active;
      if (!it) return;
      let contain = false;
      if (it.type === 'image' || it.type === 'video') {
        const mode = it.fit || CONFIG.fit;
        if (mode === 'contain') contain = true;
        else if (mode === 'auto') {
          const [mw, mh] = mediaSize(it);
          if (mw && mh && box.clientWidth && box.clientHeight) {
            const r = box.clientWidth / box.clientHeight, m = mw / mh;
            contain = Math.min(r, m) / Math.max(r, m) < 1 - CONFIG.maxCrop;
          }
        }
      }
      it.el.classList.toggle('is-contain', contain);
      media.classList.toggle('has-ambient', contain);
      if (contain) { if (ambItem !== it) startAmbient(it); } else stopAmbient();
    };
    if (window.ResizeObserver && box) new ResizeObserver(() => applyFit()).observe(box);
    else window.addEventListener('resize', () => applyFit());
    let active = null;
    let soundOn = false;        // SOUND ボタンの状態（ページ内で共通）
    // 一時停止：paused 中は自動で次へ進まない。
    // held = 一時停止中に別のスライドへ移ったので、そのスライドの時間はまだ数え始めていない
    // 音量（0〜1）。次に来たときも同じ音量になるよう保存
    const VOL_KEY = 'fratino:volume';
    let volume = 0.8;
    try { const sv = parseFloat(localStorage.getItem(VOL_KEY)); if (sv >= 0 && sv <= 1) volume = sv; } catch (e) { /* noop */ }
    // iPhone / iPad の Safari はページから音量を変えられない（本体のボタンで調整）ので、スライダーを出さない
    const canSetVolume = (() => {
      try { const a = document.createElement('audio'); a.volume = 0.5; return Math.abs(a.volume - 0.5) < 0.01; } catch (e) { return false; }
    })();
    if (soundCtrl && volumeEl && !canSetVolume) soundCtrl.classList.add('no-volume');
    let paused = false;
    let held = false;
    let playWaiters = [];
    const pauseListeners = [];

    // HTML スライドへの指示（play / pause）
    const tell = (item, cmd) => {
      try { item.el.contentWindow.postMessage({ teaser: cmd }, '*'); } catch (e) { /* noop */ }
    };

    const playVideo = (item) => {
      const v = item.el;
      v.loop = !!item.duration || items.length < 2 || paused;  // 秒数指定 or 1本だけ or 一時停止中はループ
      v.muted = !(soundOn && item.sound);
      v.volume = volume;
      if (reduceMotion.matches) return Promise.resolve(false);
      try { v.currentTime = 0; } catch (e) { /* noop */ }
      const p = v.play();
      if (!p) return Promise.resolve(true);
      // 音ありで拒否されたらミュートで再挑戦。それも駄目なら false（静止画扱い）
      return p.then(() => true, () => {
        if (v.muted) return false;
        v.muted = true;
        soundOn = false;
        updateSoundUI();
        return v.play().then(() => true, () => false);
      });
    };

    const fadeOutAudio = (v, ms) => {
      if (v.muted) return;
      const start = performance.now();
      const v0 = v.volume;
      const step = (now) => {
        const k = Math.min(1, Math.max(0, (now - start) / ms));
        v.volume = Math.min(1, Math.max(0, v0 * (1 - k)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    function paintVolume() {
      if (!volumeEl) return;
      const pct = Math.round(volume * 100);
      volumeEl.value = pct;
      volumeEl.style.setProperty('--v', `${pct}%`);
      volumeEl.setAttribute('aria-valuetext', `${pct}%`);
    }
    function updateSoundUI() {
      if (!soundBtn) return;
      const visible = !!(active && active.type === 'video' && active.sound && !reduceMotion.matches);
      soundCtrl.classList.toggle('is-visible', visible);
      soundBtn.classList.toggle('is-on', soundOn);
      soundCtrl.classList.toggle('is-on', soundOn);
      soundBtn.setAttribute('aria-pressed', String(soundOn));
      soundBtn.tabIndex = visible ? 0 : -1;
      if (volumeEl) volumeEl.tabIndex = visible && canSetVolume ? 0 : -1;
      if (soundLabel) soundLabel.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF';
    }
    // 表示中の動画に、今の音の設定をかける
    const applySound = () => {
      if (!active || active.type !== 'video') return;
      const v = active.el;
      v.muted = !(soundOn && active.sound);
      v.volume = volume;
      if (v.paused && !v.ended && !paused && !reduceMotion.matches) v.play().catch(() => {});
    };
    paintVolume();

    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        if (soundOn && volume === 0) { volume = 0.5; paintVolume(); }   // 音量0のままONにしても聞こえないので戻す
        applySound();
        updateSoundUI();
      });
    }
    if (volumeEl) {
      volumeEl.addEventListener('input', () => {
        volume = Math.min(1, Math.max(0, volumeEl.value / 100));
        try { localStorage.setItem(VOL_KEY, String(volume)); } catch (e) { /* noop */ }
        soundOn = volume > 0;                 // スライダーを動かしたら音を出す（0 なら消す）
        paintVolume();
        applySound();
        updateSoundUI();
      });
    }

    const show = (i) => {
      const item = items[i];
      if (active && active !== item) {
        active.el.classList.remove('is-active');
        if (active.type === 'video') {
          active.el.pause();
          try { active.el.currentTime = 0; } catch (e) { /* noop */ }
        } else if (active.type === 'embed') {
          tell(active, 'pause');
        }
      }
      item.el.classList.add('is-active');
      // 素材側にロゴ・テロップが入っているスライドでは、サイト側のロゴとリンクを隠す
      if (overlay) overlay.classList.toggle('is-clean', !!item.cleanOverlay);
      item.playing = item.type === 'video' ? playVideo(item) : null;
      if (item.type === 'embed') tell(item, 'play');   // 頭から再生
      item.shownAt = performance.now();
      numCurrent.textContent = i + 1;
      active = item;
      applyFit();
      listeners.forEach((fn) => fn(i));
      updateSoundUI();
    };

    // 時間ベースの円アニメーション（画像、または秒数指定の動画）
    const progressByTime = (from, to, duration) => {
      const anim = circle.animate(
        [{ strokeDashoffset: `${from}px` }, { strokeDashoffset: `${to}px` }],
        { duration, easing: CONFIG.circleEase, fill: 'forwards' }
      );
      if (circleAnim) circleAnim.cancel();
      circleAnim = anim;
      return anim.finished;
    };

    // 再生位置ベースの円アニメーション（動画を最後まで流す場合）
    const progressByVideo = (v, from, to, token) => new Promise((resolve) => {
      const live = () => token === progressToken;   // 途中で別のスライドに飛んだら手を引く
      const set = (f) => { if (live()) circle.style.strokeDashoffset = `${from + (to - from) * f}px`; };
      if (circleAnim) { set(0); circleAnim.cancel(); circleAnim = null; }
      let raf = 0;
      let safety = 0;
      const tick = () => {
        if (!live()) { end(); return; }
        if (v.duration && isFinite(v.duration)) set(Math.min(1, v.currentTime / v.duration));
        raf = requestAnimationFrame(tick);
      };
      const end = () => {
        cancelAnimationFrame(raf);
        clearTimeout(safety);
        v.removeEventListener('ended', end);
        set(1);
        resolve();
      };
      v.addEventListener('ended', end);
      // ended が来ない場合の保険（再生が止まった等）。一時停止中に来たら、残り時間で掛け直す
      const arm = () => {
        clearTimeout(safety);
        if (!isFinite(v.duration)) return;
        safety = setTimeout(() => { if (paused) arm(); else end(); }, (v.duration - v.currentTime) * 1000 + 4000);
      };
      arm();
      tick();
    });

    // 円のプログレス：描く(LEN→0) と 消す(0→-LEN) を交互に
    const progress = async (item) => {
      const token = ++progressToken;
      const from = drawOn ? LEN : 0;
      const to = drawOn ? 0 : -LEN;
      drawOn = !drawOn;
      if (item.type === 'video' && !item.duration && (await item.playing)) {
        return progressByVideo(item.el, from, to, token);
      }
      if (item.type === 'embed') {
        // HTML は表示した瞬間から再生が始まっているので、その分を差し引く
        const total = item.duration || item.embedDuration || CONFIG.duration;
        return progressByTime(from, to, Math.max(1500, total - (performance.now() - item.shownAt)));
      }
      return progressByTime(from, to, item.duration || CONFIG.duration);
    };

    // 担当クレジット（credit を指定したスライドだけ）
    const hideCredit = () => {
      if (!creditEl) return;
      creditEl.classList.remove('is-visible');
      $$('.credit__link', creditEl).forEach((a) => { a.tabIndex = -1; });
    };
    const showCredit = (item) => {
      const c = item && item.credit;
      if (!creditEl || !c) return;
      ['label', 'title', 'role', 'note'].forEach((k) => {
        const el = $(`.credit__${k}`, creditEl);
        if (el) el.textContent = c[k] || '';
      });
      // リンク：links: [{ url, text }] で複数、url / linkText で1つ
      const box = $('.credit__links', creditEl);
      if (box) {
        const links = c.links || (c.url ? [{ url: c.url, text: c.linkText }] : []);
        box.replaceChildren(...links.map((l) => {
          const a = document.createElement('a');
          a.className = 'credit__link';
          a.href = l.url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = l.text || 'View site';
          return a;
        }));
      }
      creditEl.classList.add('is-visible');
    };

    // 赤→黒の板が左から覆い、スライドを差し替え、右へ抜ける
    // dir:  1 = 左から右へ（通常） / -1 = 右から左へ（左スワイプ・→キーのとき）
    const wipeTo = async (next, dir = 1) => {
      hideCredit();
      if (reduceMotion.matches) { show(next); showCredit(items[next]); return; }

      const w = CONFIG.wipe;
      if (active && active.type === 'video') fadeOutAudio(active.el, w.inDuration + w.stagger);
      const from = dir === -1 ? '100%' : '-100%';
      const to = dir === -1 ? '-100%' : '100%';
      const IN = [{ transform: `translate3d(${from},0,0)` }, { transform: 'translate3d(0,0,0)' }];
      const OUT = [{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${to},0,0)` }];
      const outStart = w.inDuration + w.stagger + w.hold;
      const opt = (duration, delay, easing) => ({ duration, delay, easing, fill: 'forwards' });

      const anims = [
        wipe1.animate(IN, opt(w.inDuration, 0, w.easeIn)),
        wipe2.animate(IN, opt(w.inDuration, w.stagger, w.easeIn)),
        wipe1.animate(OUT, opt(w.outDuration, outStart - w.stagger, w.easeOut)),
        wipe2.animate(OUT, opt(w.outDuration, outStart, w.easeOut)),
      ];

      await anims[1].finished;   // 完全に覆われた
      show(next);                // 動画はここで再生開始（板の裏で動き出す）
      await anims[3].finished;   // 抜け切った
      anims.forEach((a) => a.cancel()); // CSS の初期位置（左外）に戻す
      showCredit(items[next]);
    };

    // 読み込みに失敗したスライドは飛ばす
    const nextReady = async (from) => {
      for (let step = 1; step <= items.length; step++) {
        const i = (from + step) % items.length;
        if (await prepare(items[i])) return i;
      }
      return -1;
    };

    // タブに戻ったとき、ブラウザに止められた動画を再開
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || paused || !active || active.type !== 'video') return;
      const v = active.el;
      if (v.paused && !v.ended && !reduceMotion.matches) v.play().catch(() => {});
    });

    // 途中で飛ぶときは円を空にして、描くところからやり直す
    const resetCircle = () => {
      progressToken++;
      if (circleAnim) { circleAnim.cancel(); circleAnim = null; }
      circle.style.strokeDashoffset = `${LEN}px`;
      drawOn = true;
    };

    const run = async () => {
      if (!(await prepare(items[index]))) index = await nextReady(index);
      if (index < 0) return console.warn('[teaser] スライドを1つも読み込めませんでした');
      show(index);
      showCredit(items[index]);
      if (items.length < 2) return progress(items[index]);
      for (;;) {
        const upcoming = nextReady(index);   // 表示中に次を読み込んでおく
        const skipped = new Promise((r) => { wake = r; });
        if (pending !== null) wake();        // ワイプ中に指定があった
        if (paused && pending === null) {
          // 一時停止中に移ってきたスライド：中身は流すが、時間は数えずに再生ボタンを待つ
          held = true;
          await Promise.race([new Promise((r) => playWaiters.push(r)), skipped]);
          held = false;
          if (pending === null) leaveHold(items[index]);
        }
        if (pending === null) await Promise.race([progress(items[index]).catch(() => {}), skipped]);
        wake = null;
        let next;
        let dir = 1;
        if (pending !== null) {
          const want = pending;
          dir = pendingDir;
          pending = null;
          resetCircle();
          next = (await prepare(items[want])) ? want : await nextReady(want);
        } else {
          next = await upcoming;
        }
        if (next >= 0 && next !== index) await wipeTo(next, dir);
        if (next >= 0) index = next;
      }
    };

    // ---- 一時停止 / 再開 ----
    const leaveHold = (item) => {
      if (item.type === 'video') item.el.loop = !!item.duration || items.length < 2;
    };
    const setPaused = (on) => {
      if (on === paused) return;
      paused = on;
      if (on) {
        if (circleAnim) circleAnim.pause();
        if (active && active.type === 'video') active.el.pause();
        else if (active && active.type === 'embed') tell(active, 'pause');
      } else if (held) {
        const ws = playWaiters; playWaiters = [];
        ws.forEach((r) => r());               // ここから時間を数え始める
      } else {
        if (circleAnim) circleAnim.play();
        if (active && active.type === 'video' && !reduceMotion.matches) active.el.play().catch(() => {});
        else if (active && active.type === 'embed') tell(active, 'resume');
      }
      pauseListeners.forEach((fn) => fn(paused));
    };
    const togglePause = () => setPaused(!paused);
    const onPauseChange = (fn) => { pauseListeners.push(fn); fn(paused); };

    // 指定したスライドへ（INDEX・HUD から）
    const goTo = (i, dir = 1) => {
      if (i < 0 || i >= items.length) return;
      if (i === index && pending === null) return;
      pending = i;
      pendingDir = dir;
      if (wake) wake();
    };
    const next = (dir = 1) => goTo(((pending ?? index) + 1) % items.length, dir);
    const prev = (dir = 1) => goTo(((pending ?? index) - 1 + items.length) % items.length, dir);
    const onChange = (fn) => { listeners.push(fn); if (active) fn(index); };

    return { run, goTo, next, prev, onChange, setPaused, togglePause, onPauseChange, items,
      get index() { return index; }, get paused() { return paused; } };
  }

  /* =======================================================
     4. ダミー画像（slides が空のとき用）
     ======================================================= */

  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const PALETTES = [
    { bg: '#efede8', ink: '#141414', a: '#e5173f', b: '#1f4bff', dark: false },
    { bg: '#0f0f12', ink: '#f2f2f2', a: '#ff2d78', b: '#20e3e3', dark: true },
    { bg: '#d8e021', ink: '#141414', a: '#141414', b: '#ffffff', dark: false },
    { bg: '#17173a', ink: '#ececec', a: '#ffb400', b: '#ff4f5e', dark: true },
    { bg: '#f4f4f4', ink: '#111111', a: '#db0000', b: '#111111', dark: false },
    { bg: '#06372f', ink: '#e8f4ef', a: '#f25c2a', b: '#9ef0c9', dark: true },
    { bg: '#ffd9e2', ink: '#1d1030', a: '#6a2cff', b: '#ff2e63', dark: false },
    { bg: '#111111', ink: '#f5f5f5', a: '#ffffff', b: '#db0000', dark: true },
  ];

  function drawPlaceholder(i, total) {
    const W = 1600, H = 1200;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const p = PALETTES[i % PALETTES.length];
    const r = rng(i * 7919 + 13);

    g.fillStyle = p.bg;
    g.fillRect(0, 0, W, H);

    // 斜めストライプ
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(-Math.PI / 5 + r() * 0.4);
    g.fillStyle = p.b;
    g.globalAlpha = 0.18;
    for (let x = -W; x < W; x += 46) g.fillRect(x, -H, 14, H * 2);
    g.restore();
    g.globalAlpha = 1;

    // ハーフトーンの円
    const halftone = (cx, cy, rad, color, step) => {
      g.fillStyle = color;
      for (let y = cy - rad; y < cy + rad; y += step) {
        for (let x = cx - rad; x < cx + rad; x += step) {
          const d = Math.hypot(x - cx, y - cy) / rad;
          if (d >= 1) continue;
          g.beginPath();
          g.arc(x, y, (1 - d * 0.85) * step * 0.5, 0, Math.PI * 2);
          g.fill();
        }
      }
    };
    halftone(W * (0.55 + r() * 0.3), H * (0.3 + r() * 0.4), 380 + r() * 160, p.a, 20);
    halftone(W * (0.1 + r() * 0.3), H * (0.6 + r() * 0.3), 200 + r() * 120, p.b, 16);

    // 大きな番号（RGBずれ風）
    const label = String(i + 1).padStart(2, '0');
    g.font = '900 640px "Inter Tight", "Helvetica Neue", Arial, sans-serif';
    g.textBaseline = 'alphabetic';
    const tx = W * 0.2, ty = H * 0.78;
    g.globalCompositeOperation = p.dark ? 'screen' : 'multiply';
    g.fillStyle = p.dark ? '#ff0050' : '#00d8ff';
    g.fillText(label, tx - 10, ty);
    g.fillStyle = p.dark ? '#00e1ff' : '#ff2a55';
    g.fillText(label, tx + 10, ty);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = p.ink;
    g.fillText(label, tx, ty);

    // 走査線
    g.fillStyle = p.dark ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.95)';
    g.fillRect(0, H * (0.25 + r() * 0.5), W, 2);

    // 注記
    g.font = '700 30px "Inter Tight", Arial, sans-serif';
    g.fillStyle = p.ink;
    g.textAlign = 'center';
    g.fillText(`PLACEHOLDER ${label} / ${String(total).padStart(2, '0')}  —  replace with your artwork`, W / 2, H * 0.16);

    return new Promise((resolve) => c.toBlob((b) => resolve(URL.createObjectURL(b)), 'image/jpeg', 0.9));
  }

  async function makePlaceholders(n) {
    if (document.fonts && document.fonts.load) {
      await Promise.race([
        document.fonts.load('900 100px "Inter Tight"').catch(() => {}),
        wait(1500),
      ]);
    }
    const urls = [];
    for (let i = 0; i < n; i++) urls.push(await drawPlaceholder(i, n));
    return urls.map((src, i) => ({ src, alt: `Placeholder ${i + 1}` }));
  }

  /* =======================================================
     Boot
     ======================================================= */

  /* =======================================================
     4.5 左カラムの操作（閉じる / INDEX）と HUD のクリック
     ======================================================= */

  function setupControls(show) {
    const teaser = $('.teaser');
    const btnIndex = $('.aside__btn--index');
    const btnClose = $('.aside__btn--close');
    const marquees = $('.aside__marquees');
    const tab = $('.aside-tab');
    const dlg = $('#index');
    const hud = $('.hud');
    const STORE = 'fratino:aside';

    // ---- 閉じる / 開く ----
    const setCollapsed = (on, save = true) => {
      if (!teaser) return;
      teaser.classList.toggle('is-collapsed', on);
      if (btnClose) btnClose.setAttribute('aria-expanded', String(!on));
      if (tab) { tab.tabIndex = on ? 0 : -1; tab.setAttribute('aria-hidden', String(!on)); }
      // 幅が変わり終わったら文字スクロールを組み直す
      setTimeout(() => window.dispatchEvent(new Event('resize')), 600);
      if (save) { try { localStorage.setItem(STORE, on ? 'closed' : 'open'); } catch (e) { /* noop */ } }
    };
    try { if (localStorage.getItem(STORE) === 'closed') setCollapsed(true, false); } catch (e) { /* noop */ }
    if (tab && !teaser.classList.contains('is-collapsed')) tab.setAttribute('aria-hidden', 'true');
    if (btnClose) btnClose.addEventListener('click', () => { setCollapsed(true); if (tab) tab.focus({ preventScroll: true }); });
    if (tab) tab.addEventListener('click', () => { setCollapsed(false); if (btnClose) btnClose.focus({ preventScroll: true }); });

    // ---- INDEX ----
    if (dlg) {
      const list = $('.index__list', dlg);
      const links = $('.index__links', dlg);
      let lastFocus = null;
      let closeTimer = 0;

      show.items.forEach((it, i) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'index__item';
        b.style.setProperty('--i', i);
        b.dataset.index = i;
        const num = document.createElement('span'); num.className = 'index__num'; num.textContent = String(i + 1).padStart(2, '0');
        const name = document.createElement('span'); name.className = 'index__name'; name.textContent = it.title || it.alt || `Slide ${i + 1}`;
        const kind = document.createElement('span'); kind.className = 'index__kind'; kind.textContent = it.kind || it.type.toUpperCase();
        b.append(num, name, kind);
        b.addEventListener('click', () => { show.goTo(i); close(); });
        li.appendChild(b);
        list.appendChild(li);
      });
      // サイト左下のリンクを INDEX にも並べる
      $$('.overlay__links a').forEach((a) => {
        const li = document.createElement('li');
        li.appendChild(a.cloneNode(true));
        links.appendChild(li);
      });

      const mark = (cur) => $$('.index__item', list).forEach((b) => {
        const on = Number(b.dataset.index) === cur;
        b.classList.toggle('is-current', on);
        if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      show.onChange(mark);

      const open = () => {
        clearTimeout(closeTimer);
        lastFocus = document.activeElement;
        dlg.hidden = false;
        // 一度描画してからクラスを付けて、スライドインさせる
        requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-open')));
        if (btnIndex) btnIndex.setAttribute('aria-expanded', 'true');
        const cur = $('.index__item.is-current', list) || $('.index__item', list);
        setTimeout(() => cur && cur.focus({ preventScroll: true }), 60);
      };
      function close() {
        if (dlg.hidden) return;
        dlg.classList.remove('is-open');
        if (btnIndex) btnIndex.setAttribute('aria-expanded', 'false');
        closeTimer = setTimeout(() => { dlg.hidden = true; }, reduceMotion.matches ? 0 : 540);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      }

      if (btnIndex) btnIndex.addEventListener('click', open);
      if (marquees) marquees.addEventListener('click', open);
      $$('[data-close]', dlg).forEach((el) => el.addEventListener('click', close));
      // 項目やリンク以外（すりガラスの余白）をクリックしても閉じる
      const panel = $('.index__panel', dlg);
      if (panel) panel.addEventListener('click', (e) => { if (!e.target.closest('button, a')) close(); });
      document.addEventListener('keydown', (e) => {
        if (dlg.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'Tab') {               // パネル内でフォーカスを回す
          const f = $$('button, a[href]', dlg).filter((el) => el.offsetParent !== null);
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
    }

    // ---- スワイプ（スマホ）：左へ＝次（板も右から左へ）、右へ＝前 ----
    const visual = $('.teaser__visual');
    if (visual) {
      let sx = 0, sy = 0, st = 0, tracking = false;
      visual.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || e.target.closest('button, a, input, [role="button"]')) { tracking = false; return; }
        tracking = true;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
      }, { passive: true });
      visual.addEventListener('touchend', (e) => {
        if (!tracking) return;
        tracking = false;
        const t = e.changedTouches[0];
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Date.now() - st > 800 || Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        if (dx < 0) show.next(-1); else show.prev(1);
      }, { passive: true });
    }

    // ---- キーボード：→ 次 / ← 前 / スペース 一時停止・再開（INDEX が開いていないとき） ----
    document.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (dlg && !dlg.hidden) return;
      if (e.target.closest && e.target.closest('input, textarea')) return;   // 音量スライダーの操作を優先
      if (e.key === 'ArrowRight') { e.preventDefault(); show.next(-1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); show.prev(1); }
      else if (e.key === ' ' && !e.target.closest('button, a, [role="button"], input, textarea')) {
        e.preventDefault(); show.togglePause();
      }
    });

    // ---- 前へ / 一時停止・再開 / 次へ ボタン ----
    const btnPrev = $('.player__btn--prev');
    const btnNext = $('.player__btn--next');
    const btnPause = $('.player__btn--pause');
    if (btnPrev) btnPrev.addEventListener('click', () => show.prev(1));
    if (btnNext) btnNext.addEventListener('click', () => show.next(-1));
    if (btnPause) {
      btnPause.addEventListener('click', () => show.togglePause());
      show.onPauseChange((on) => {
        btnPause.classList.toggle('is-paused', on);
        btnPause.setAttribute('aria-pressed', String(on));
        const label = on ? '自動送りを再開' : '自動送りを一時停止';
        btnPause.setAttribute('aria-label', label);
        btnPause.title = label;
        if (hud) hud.classList.toggle('is-paused', on);
        const player = btnPause.closest('.player');
        if (player) player.classList.toggle('is-paused', on);   // 止めている間はボタンを出したまま
      });
    }

    // ---- HUD：クリックで次のスライドへ ----
    if (hud) {
      hud.addEventListener('click', () => show.next());
      hud.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show.next(); }
      });
    }
  }

  async function init() {
    setupMarquees();
    const slides = CONFIG.slides && CONFIG.slides.length
      ? CONFIG.slides
      : await makePlaceholders(CONFIG.placeholderCount);
    const show = createSlideshow(slides.map(normalizeSlide));
    setupControls(show);
    show.run();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
