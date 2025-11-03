// =======================================================
// UNDERGROUND — Optimized App JS (Assignment 7)
// Single module, no global $ conflicts, safe guards
// =======================================================

(() => {
  'use strict';

  // ---------- Small utils ----------
  const qs  = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function createEl(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v;
      else if (k === 'style' && v && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const child of [].concat(children)) {
      if (child == null) continue;
      el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return el;
  }

  // ---------- Visual micro-feedback ----------
  function microPulse(el) {
    if (!el) return;
    el.classList.remove('pulse'); // restart animation
    void el.offsetWidth;
    el.classList.add('pulse');
    setTimeout(() => el.classList.remove('pulse'), 180);
  }

 // ===== Beep: WebAudio + HTMLAudio fallback (глобально доступен) =====
let __ugAudioCtx = null;
let __ugBeepEl = null; // fallback <audio>

/* маленький 200мс WAV 880 Гц (base64) */
const __UG_BEEP_WAV = "data:audio/wav;base64,UklGRlQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABYAAAACAAACAAACAAAAPwAAAP//AACAgICAgP///wD///8AAICAgID///8A////AICAgICAgICAgICAgICAgICAgICAgICAf39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/fw==";

function __ugEnsureCtx() {
  if (!__ugAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) __ugAudioCtx = new Ctx();
  }
  if (__ugAudioCtx && __ugAudioCtx.state === "suspended") {
    // разрешаем после первого жеста
    __ugAudioCtx.resume().catch(() => {});
  }
  return __ugAudioCtx;
}

// Праймим аудио по первому жесту
["pointerdown","keydown","touchstart"].forEach(ev=>{
  window.addEventListener(ev, () => { try { __ugEnsureCtx(); } catch {} }, { once:true, passive:true });
});

/** Проиграть короткий сигнал.
 *  duration(ms)=180, freq(Hz)=880, volume=0.20, type='sine'
 */
function beep(duration=180, freq=880, volume=0.20, type='sine') {
  try {
    const ctx = __ugEnsureCtx();
    if (ctx) {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = volume;

      osc.connect(gain); gain.connect(ctx.destination);

      const start = () => {
        try {
          osc.start();
          setTimeout(() => { try { osc.stop(); } catch {} }, duration);
        } catch {}
      };
      if (ctx.state === "suspended") { ctx.resume().finally(start); } else { start(); }
      return;
    }
  } catch {}

  // === Fallback через <audio> (если WebAudio не сработал)
  try {
    if (!__ugBeepEl) {
      __ugBeepEl = new Audio(__UG_BEEP_WAV);
      __ugBeepEl.preload = "auto";
      __ugBeepEl.volume = 0.5;
    }
    __ugBeepEl.currentTime = 0;
    __ugBeepEl.play().catch(()=>{});
  } catch {}
}

// Делаем доступным из консоли
window.beep = beep;


  // ---------- Clock in navbar ----------
  function initClock() {
    const container = qs('.navbar .navbar-collapse') || qs('.navbar .container') || qs('.navbar');
    if (!container || qs('#liveClock')) return;

    const clock = createEl('span', { id: 'liveClock', class: 'small text-white-50 ms-lg-3 d-none d-lg-inline' });
    container.appendChild(clock);

    const fmt = new Intl.DateTimeFormat('ru-RU', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  // ---------- Theme cycler (floating button) ----------
function initThemeCycler() {
  // Унифицированное применение темы
  const applyTheme = (mode) => {
    const isDark = mode === 'dark';
    document.documentElement.classList.toggle('theme-dark', isDark);
    try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch {}
    // синхронизация текста кнопки, если есть
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
  };

  // Применяем сохранённое
  const saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; }})();
  if (saved === 'dark') applyTheme('dark'); else applyTheme('light');

  // Если на странице есть статичная кнопка — навешиваем на неё
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    // не создаём плавающую кнопку, просто навешиваем хендлер
    toggleBtn.addEventListener('click', () => {
      const nowDark = document.documentElement.classList.contains('theme-dark');
      applyTheme(nowDark ? 'light' : 'dark');
      microPulse(toggleBtn);
    });
    return;
  }

  // ИНАЧЕ (если статичной нет) — создаём маленькую плавающую
  if (!document.getElementById('themeCycler')) {
    const btn = createEl('button', {
      id: 'themeCycler',
      class: 'btn btn-dark btn-sm',
      style: { position: 'fixed', right: '16px', bottom: '16px', zIndex: 1050 },
      title: 'Сменить тему'
    }, [document.documentElement.classList.contains('theme-dark') ? '☀️ Light' : '🌙 Dark']);
    btn.addEventListener('click', () => {
      const nowDark = document.documentElement.classList.contains('theme-dark');
      applyTheme(nowDark ? 'light' : 'dark');
      microPulse(btn);
    });
    document.body.appendChild(btn);
  }
}

  // ---------- Subscribe popup (and button in navbar) ----------
  function initPopup() {
    if (qs('#popupOverlay')) return;

    const overlay = createEl('div', {
      id: 'popupOverlay',
      style: {
        position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.5)',
        display: 'none', alignItems: 'center', justifyContent: 'center', zIndex: 1040
      }
    });

    const modal = createEl('div', { class: 'bg-white rounded shadow p-3', style: { width: 'min(480px, 92vw)' } });
    const closeBtn = createEl('button', { class: 'btn-close float-end', type: 'button', title: 'Закрыть' });
    closeBtn.addEventListener('click', () => overlay.style.display = 'none');

    const form = createEl('form', {}, [
      createEl('h5', { class: 'mb-3' }, ['Подписка на новости']),
      createEl('div', { class: 'mb-2' }, [
        createEl('label', { for: 'subEmail', class: 'form-label' }, ['Email']),
        createEl('input', { id: 'subEmail', type: 'email', class: 'form-control', placeholder: 'you@example.com', required: true })
      ]),
      createEl('div', { class: 'mb-2' }, [
        createEl('label', { for: 'subName', class: 'form-label' }, ['Имя']),
        createEl('input', { id: 'subName', type: 'text', class: 'form-control', placeholder: 'Ваше имя', required: true })
      ]),
      createEl('div', { class: 'd-flex gap-2 justify-content-end' }, [
        createEl('button', { type: 'button', class: 'btn btn-outline-secondary' }, ['Отмена']),
        createEl('button', { type: 'submit', class: 'btn btn-primary' }, ['Подписаться'])
      ])
    ]);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = qs('#subEmail', form).value.trim();
      const name  = qs('#subName',  form).value.trim();
      if (!email || !name) return;
      overlay.style.display = 'none';
      const toast = createEl('div', {
        class: 'position-fixed top-0 start-50 translate-middle-x bg-success text-white px-3 py-2 rounded shadow',
        style: { zIndex: 2000, marginTop: '12px' }
      }, ['Спасибо! Подписка оформлена.']);
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 1800);
      form.reset();
      beep(160, 880, 0.16);
    });

    modal.append(closeBtn, form);
    overlay.appendChild(modal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.style.display = 'none'; });
    document.body.appendChild(overlay);

    // Button inside navbar-collapse (appears in burger menu too)
    const collapse = qs('.navbar .navbar-collapse');
    const openBtn = createEl('button', { id: 'openPopup', class: 'btn btn-outline-light ms-lg-2 mt-2 mt-lg-0', type: 'button' }, ['Subscribe']);
    openBtn.addEventListener('click', () => { overlay.style.display = 'flex'; microPulse(openBtn); });
    if (collapse) collapse.appendChild(openBtn);
    else {
      // Fallback floating button (if no collapse on page)
      const floatBtn = createEl('button', {
        class: 'btn btn-primary btn-sm',
        style: { position: 'fixed', right: '16px', bottom: '60px', zIndex: 1050 }
      }, ['Subscribe']);
      floatBtn.addEventListener('click', () => overlay.style.display = 'flex');
      document.body.appendChild(floatBtn);
    }
  }

  // ---------- FAQ accordion (simple CSS max-height) ----------
  function initFAQAccordion() {
    const isFAQ = /faq\.html$/i.test(location.pathname) || /faq/i.test(document.title);
    if (!isFAQ) return;

    const cards = qsa('.row .col-md-6, .row .col-lg-3, .row [class*="col-"]');
    if (!cards.length) return;

    cards.forEach(card => {
      const title = qs('h5', card);
      const answer = qs('p', card);
      if (!title || !answer) return;

      answer.style.overflow = 'hidden';
      answer.style.transition = 'max-height 0.28s ease';
      answer.style.maxHeight = '0';
      answer.setAttribute('aria-hidden', 'true');

      const caret = createEl('span', { class: 'text-primary ms-2' }, ['▸']);
      title.appendChild(caret);
      title.style.cursor = 'pointer';

      title.addEventListener('click', () => {
        const collapsed = answer.getAttribute('aria-hidden') === 'true';
        answer.style.maxHeight = collapsed ? answer.scrollHeight + 'px' : '0';
        answer.setAttribute('aria-hidden', String(!collapsed));
        caret.textContent = collapsed ? '▾' : '▸';
      });
    });
  }

  // ---------- Contact form validation (light, no backend) ----------
  function initContactFormValidation() {
    const form = qs('main form');
    const nameInput = qs('#name');
    const telInput  = qs('#tel');
    if (!form || !nameInput || !telInput) return;
    const emailInput = qs('#email');

    const clearError = (input) => {
      input.classList.remove('is-invalid');
      while (input.nextElementSibling && input.nextElementSibling.classList?.contains('invalid-feedback')) {
        input.nextElementSibling.remove();
      }
    };
    const setError = (input, message) => {
      clearError(input);
      input.classList.add('is-invalid');
      input.insertAdjacentElement('afterend', createEl('div', { class: 'invalid-feedback d-block' }, [message]));
    };
    const validateEmail = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    const validatePhone = (v) => /^\+?\d[\d\s\-()]{7,}$/.test(v);

    form.addEventListener('submit', (e) => {
      let ok = true;
      clearError(nameInput); clearError(telInput); if (emailInput) clearError(emailInput);

      const name  = nameInput.value.trim();
      const tel   = telInput.value.trim();
      const email = (emailInput && emailInput.value.trim()) || '';

      if (name.length < 2)         { setError(nameInput, 'Имя должно быть не короче 2 символов.'); ok = false; }
      if (!validatePhone(tel))     { setError(telInput,  'Введите корректный телефон.');           ok = false; }
      if (!validateEmail(email))   { setError(emailInput,'Введите корректный email.');              ok = false; }

      e.preventDefault();
      if (!ok) return;

      const okAlert = createEl('div', { class: 'alert alert-success mt-3', role: 'alert' }, ['Заявка отправлена! Мы свяжемся с вами.']);
      form.appendChild(okAlert);
      form.reset();
      setTimeout(() => okAlert.remove(), 2600);
      beep(180, 880, 0.16);
    });
  }

  // ---------- Read more toggle ----------
  function initReadMore() {
    const btn = qs('#readMoreBtn');
    const box = qs('#readMoreText');
    if (!btn || !box) return;
    btn.addEventListener('click', () => {
      const visible = box.style.display !== 'none';
      box.style.display = visible ? 'none' : 'block';
      btn.textContent  = visible ? 'Read more' : 'Hide';
      microPulse(btn);
    });
  }

  // ---------- Rating stars (delegation) ----------
  function initRatings() {
    // Delegation: one handler for all stars
    document.addEventListener('click', (e) => {
      const star = e.target.closest('.rating .star');
      if (!star) return;
      const block = star.closest('.rating');
      const stars = qsa('.star', block);
      const val = Number(star.dataset.value || 0);
      stars.forEach(s => s.classList.toggle('active', Number(s.dataset.value || 0) <= val));
      block.setAttribute('aria-valuenow', String(val));
      const msg = qs('.rating-msg', block);
      if (msg) msg.textContent = `Ваша оценка: ${val}/5`;
      microPulse(star);
      beep(120, 1200, 0.15);
    });
  }

  // ---------- Font size / Tilt / Theme class toggle ----------
  function initStyleControls() {
    const htmlEl = document.documentElement;
    const getRootFont = () => parseFloat(getComputedStyle(htmlEl).fontSize) || 16;
    const setRootFont = (px) => { htmlEl.style.fontSize = Math.min(22, Math.max(12, px)) + 'px'; };

    const incBtn = qs('#incFont') || qs('#biggerBtn');
    const decBtn = qs('#decFont') || qs('#smallerBtn');
    if (incBtn) incBtn.addEventListener('click', () => setRootFont(getRootFont() + 1));
    if (decBtn) decBtn.addEventListener('click', () => setRootFont(getRootFont() - 1));

    const themeBtn = qs('#themeToggle') || qs('#themeBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => {
      document.body.classList.toggle('theme-dark');
      microPulse(themeBtn);
    });

    const tiltBtn = qs('#tiltHero') || qs('#tiltBtn');
    const heroImg = qs('#heroImg');
    if (tiltBtn && heroImg) {
      tiltBtn.addEventListener('click', () => { heroImg.classList.toggle('tilt'); microPulse(tiltBtn); });
    }
  }

// ---------- Navbar keyboard nav ----------
function initNavbarKeys() {
  const nav = qs('.navbar-nav');
  if (!nav) return;
  const links = qsa('.nav-link', nav);
  if (!links.length) return;

  document.addEventListener('keydown', (e) => {
    // текущий индекс сфокусированной ссылки
    const idx = links.indexOf(document.activeElement);

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = links[( (idx === -1 ? 0 : idx + 1) ) % links.length];
      next.focus();
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = links[( (idx === -1 ? links.length - 1 : idx - 1 + links.length) ) % links.length];
      prev.focus();
    }
    if (e.key === 'Home') {
      e.preventDefault();
      links[0].focus();
    }
    if (e.key === 'End') {
      e.preventDefault();
      links[links.length - 1].focus();
    }
  });
}

  // ---------- Simple "show time" button (optional) ----------
  function initShowTimeBtn() {
    const btn = qs('#showTimeBtn');
    const out = qs('#timeBox');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const now = new Date().toLocaleTimeString();
      out ? (out.textContent = now) : alert(now);
    });
  }

  // ---------- Reviews (static array + render) ----------
  function initReviews() {
    const container = qs('#reviews');
    if (!container) return;

    const reviews = [
      { name: 'Айгерим', text: 'Машина чистая и удобная.' },
      { name: 'Максат',  text: 'Все быстро, без лишней волокиты.' },
      { name: 'Данияр',  text: 'Комфортно и недорого.' }
    ];
    const makeCard = (r) => `
      <article class="p-3 border rounded fade-in">
        <strong>${r.name}</strong>
        <p class="mb-0">${r.text}</p>
      </article>`;
    const render = (list) => { container.innerHTML = list.map(makeCard).join(''); };
    render(reviews);

    const addBtn = qs('#addReviewDemo');
    if (addBtn) addBtn.addEventListener('click', () => {
      reviews.push({ name: 'Гость', text: 'Спасибо, всё отлично!' });
      render(reviews);
      microPulse(addBtn); beep(120, 1100, 0.12);
    });

    // jQuery live filter if jQuery exists
    if (window.jQuery) {
      $('#reviewSearch').on('keyup', function () {
        const value = $(this).val().toLowerCase();
        $('#reviews article').each(function () {
          $(this).toggle($(this).text().toLowerCase().indexOf(value) > -1);
        });
      });
    }
  }

  // ---------- Scroll progress bar (auto-create if missing) ----------
  function initScrollProgress() {
    if (!qs('#scrollProgress')) {
      const bar = createEl('div', { id: 'scrollProgress', style: `
        position:fixed; left:0; top:0; height:4px; width:0; background:linear-gradient(90deg,#0d6efd,#20c997);
        z-index:2000; transition:width .1s linear;` });
      document.body.appendChild(bar);
    }
    const onScroll = () => {
      const st = window.scrollY;
      const h  = document.documentElement.scrollHeight - innerHeight;
      const pct = h > 0 ? (st / h) * 100 : 0;
      qs('#scrollProgress').style.width = pct + '%';
    };
    document.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- Counter animation (on first reveal) ----------
  function initCounters() {
    const nodes = qsa('.counter');
    if (!nodes.length) return;
    let done = false;
    function animate() {
      if (done) return;
      const top = nodes[0].getBoundingClientRect().top;
      if (top < innerHeight - 50) {
        nodes.forEach(n => {
          const target = +n.dataset.count || 0;
          const start = performance.now();
          const dur = 1800;
          function step(t) {
            const p = Math.min(1, (t - start) / dur);
            n.textContent = Math.floor(target * p);
            if (p < 1) requestAnimationFrame(step);
            else n.textContent = target + '+';
          }
          requestAnimationFrame(step);
        });
        done = true;
      }
    }
    document.addEventListener('scroll', animate, { passive: true });
    animate();
  }

  // ---------- Toast overlay (auto-create) ----------
function showFullToast(message, type = "info") {
  const overlay = document.getElementById("toastOverlay");
  const box = overlay.querySelector(".toast-box");
  const msg = document.getElementById("toastMessage");

  // Цвета под тип уведомления
  const colors = {
    success: "linear-gradient(135deg, #198754, #0f5132)",
    error: "linear-gradient(135deg, #dc3545, #7b1422)",
    warning: "linear-gradient(135deg, #ffc107, #c69500)",
    info: "linear-gradient(135deg, #0d6efd, #004cff)",
  };

  // Устанавливаем цвет и сообщение
  box.style.background = colors[type] || colors.info;
  msg.textContent = message;

  // Показываем оверлей и включаем анимацию
  overlay.classList.remove("d-none");
  requestAnimationFrame(() => overlay.classList.add("active"));

  // Скрываем через 2.5 секунды
  setTimeout(() => {
    overlay.classList.remove("active");
    setTimeout(() => overlay.classList.add("d-none"), 500);
  }, 2500);
}

  // ---------- Copy to clipboard ----------
  function initCopyButton() {
    const btn = qs('#copyBtn');
    const src = qs('#copyText');
    if (!btn || !src) return;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(src.textContent || '');
        btn.innerHTML = '<i class="bi bi-check-circle-fill text-success"></i> Скопировано!';
        showFullToast('✅ Текст скопирован в буфер обмена!', 'success');
        setTimeout(() => { btn.innerHTML = '<i class="bi bi-clipboard"></i> Копировать'; }, 1600);
      } catch {
        showFullToast('❌ Ошибка копирования!', 'error');
      }
    });
  }

// ---------- Submit spinner demo (robust IIFE version) ----------



  // ---------- Init everything ----------
  document.addEventListener('DOMContentLoaded', () => {
    initClock();
    initThemeCycler();
    initPopup();                 // создаст кнопку Subscribe в .navbar-collapse
    initFAQAccordion();
    initContactFormValidation();
    initReadMore();
    initRatings();
    initStyleControls();
    initNavbarKeys();
    initShowTimeBtn();
    initReviews();
    initScrollProgress();
    initCounters();
    initCopyButton();
    initLazyImages();
    initSubmitSpinner();
  });

  // ---------- jQuery-only blocks (keep tiny & isolated) ----------
  if (window.jQuery) {
    $(function () {
      // Live search list highlight (if liveSearch/searchList exist)
      $('#liveSearch').on('input', function () {
        const kw = $(this).val().trim();
        $('#searchList li').each(function () {
          const text = $(this).text();
          $(this).html(text); // reset
          if (kw) {
            const re = new RegExp(`(${kw})`, 'gi');
            $(this).html(text.replace(re, '<span class="highlight">$1</span>'));
          }
        });
      });

      // Autocomplete suggestions (if #suggestions present)
      const carNames = ['Hyundai Elantra', 'Toyota Camry', 'Kia Sportage', 'Tesla Model 3', 'BMW X5', 'Mercedes C-Class'];
      $('#liveSearch').on('input', function () {
        const value = $(this).val().toLowerCase();
        const sugg = $('#suggestions');
        if (!sugg.length) return;
        const list = carNames.filter(n => n.toLowerCase().includes(value));
        sugg.empty();
        if (value && list.length) {
          list.forEach(n => sugg.append(
            `<button type="button" class="list-group-item list-group-item-action suggestion-item">
               <i class="bi bi-car-front me-2 text-primary"></i>${n}
             </button>`
          ));
          sugg.fadeIn(120);
        } else sugg.fadeOut(100);
      });
      $(document).on('click', '.suggestion-item', function () {
        $('#liveSearch').val($(this).text().trim());
        $('#suggestions').fadeOut(120);
      });
      $(document).on('click', (e) => {
        if (!$(e.target).closest('#liveSearch, #suggestions').length) $('#suggestions').fadeOut(120);
      });
    });
  }


  $(document).ready(function() {
  showFullToast("Добро пожаловать в UNDERGROUND!", "info");
});
})();

  // ---------- Lazy images (IntersectionObserver fallback) ----------
   
$(document).ready(function () {
  const lazyImages = $(".lazy-img");

  function lazyLoad() {
    const windowBottom = $(window).scrollTop() + $(window).height();

    lazyImages.each(function () {
      const img = $(this);
      const imgTop = img.offset().top;

      if (imgTop < windowBottom + 200 && !img.attr("src")) {
        img.attr("src", img.data("src"));
        img.hide().fadeIn(600); // плавное появление
      }
    });
  }

  // Загружаем при скролле и при открытии
  $(window).on("scroll", lazyLoad);
  lazyLoad();
});



// ===== SUBMIT SPINNER (plain JS, вне IIFE, надёжный) =====
(function SafeInitSubmitSpinner() {
  // запускаем только на странице контактов
  if (!/contact\.html$/i.test(location.pathname)) return;

  window.addEventListener('DOMContentLoaded', function () {
    const form = document.querySelector('#contactForm');
    if (!form || form.dataset.boundSubmit === '1') return;
    form.dataset.boundSubmit = '1';

    // найдём кнопку (поддерживает и <button>, и <input type="submit">)
    let btn = document.querySelector('#submitBtn') ||
              form.querySelector('button[type="submit"], input[type="submit"]');
    if (!btn) return;

    const isInput = btn.matches('input[type="submit"]');
    const originalHTML = isInput ? (btn.value ?? '') : (btn.innerHTML ?? '');
    const btnTextEl = btn.querySelector?.('.btn-text');
    const originalLabel = btnTextEl ? btnTextEl.textContent : (isInput ? originalHTML : originalHTML);

    const showToast = (msg) => {
      if (typeof window.showFullToast === 'function') {
        window.showFullToast(msg, 'success');
        return;
      }
      // маленький fallback, если showFullToast отсутствует
      const div = document.createElement('div');
      div.className = 'position-fixed top-0 start-50 translate-middle-x mt-3 alert alert-success shadow fade show';
      div.setAttribute('role', 'alert');
      div.style.zIndex = '2000';
      div.textContent = msg;
      document.body.appendChild(div);
      setTimeout(() => { div.classList.remove('show'); setTimeout(() => div.remove(), 180); }, 2200);
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return; // защита от дабл-клика

      // включаем спиннер
      btn.disabled = true;
      if (isInput) {
        btn.value = 'Пожалуйста, подождите...';
      } else {
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Пожалуйста, подождите...';
      }

      // имитация запроса
      setTimeout(function () {
        // восстановить кнопку
        btn.disabled = false;
        if (isInput) {
          btn.value = originalLabel;
        } else {
          if (btnTextEl) btn.innerHTML = `<span class="btn-text">${originalLabel}</span>`;
          else btn.innerHTML = originalHTML;
        }

        // показать тост
        showToast('✅ Форма успешно отправлена!');
        // показать #formMsg, если есть
        const msg = document.querySelector('#formMsg');
        if (msg) {
          msg.classList.remove('d-none');
          setTimeout(() => msg.classList.add('d-none'), 2500);
        }
        // сброс формы
        form.reset();
      }, 1800);
    });

    // обработчик для reset
    const reset = document.querySelector('#resetBtn');
    if (reset) {
      reset.addEventListener('click', function () {
        form.reset();
        if (isInput) btn.value = originalLabel;
        else {
          if (btnTextEl) btn.innerHTML = `<span class="btn-text">${originalLabel}</span>`;
          else btn.innerHTML = originalHTML;
        }
        const msg = document.querySelector('#formMsg');
        if (msg) msg.classList.add('d-none');
      });
    }
  });
})();

  
