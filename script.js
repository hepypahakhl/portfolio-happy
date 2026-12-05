document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const hasIO = 'IntersectionObserver' in window;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================
     1. NAVBAR: menu mobile, efek scroll, progress bar, scrollspy
     ========================================================== */
  const header = $('header');
  const nav = $('#site-nav');
  const toggle = $('.nav-toggle');

  const setMenu = (open) => {
    if (!nav || !toggle) return;
    nav.classList.toggle('open', open);
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  if (toggle && nav) {
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('click', (e) => { if (header && !header.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  }

  const progress = $('.scroll-progress');
  const toTop = $('.back-to-top');
  let ticking = false;

  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (header) header.classList.toggle('scrolled', y > 40);
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
    if (toTop) toTop.classList.toggle('show', y > 600);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
  }

  // Scrollspy: tandai menu yang sedang aktif
  if (hasIO && nav) {
    const links = $$('a[href^="#"]', nav);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a) => {
      const sec = $(a.getAttribute('href'));
      if (sec) spy.observe(sec);
    });
  }

  /* ==========================================================
     2. SCROLL REVEAL
     ========================================================== */
  if (hasIO && !reduceMotion) {
    const targets = $$(
      '.section-header, .about-content p, .notebook-page, .personality-list li, .skill-cat, ' +
      '.edu-item, .exp-item, .photo-item, .training-card, .project-filter, .category-title, ' +
      '.project-card, .contact-box'
    );
    const revealIO = new IntersectionObserver((entries, obs) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          obs.unobserve(en.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });

    targets.forEach((el) => {
      const i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--d', Math.min(i, 6) * 70 + 'ms');
      el.classList.add('reveal');
      revealIO.observe(el);
    });
  }

  /* ==========================================================
     3. HERO STATS (count-up; angka proyek & sertifikat dihitung otomatis)
     ========================================================== */
  const runStat = (el) => {
    let target = parseFloat(el.dataset.count) || 0;
    if (el.dataset.source) target = document.querySelectorAll(el.dataset.source).length;
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const fmt = (v) => v.toFixed(decimals);
    if (reduceMotion) { el.textContent = fmt(target); return; }
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / 1300, 1);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const stats = $$('.stat-num');
  if (hasIO) {
    const statIO = new IntersectionObserver((entries, obs) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { runStat(en.target); obs.unobserve(en.target); }
      });
    }, { threshold: 0.6 });
    stats.forEach((s) => statIO.observe(s));
  } else {
    stats.forEach(runStat);
  }

  /* ==========================================================
     4. FILTER PROJECT
     ========================================================== */
  const chips = $$('.filter-chip');
  const categories = $$('.project-category');
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const f = chip.dataset.filter;
      chips.forEach((c) => {
        const on = c === chip;
        c.classList.toggle('active', on);
        c.setAttribute('aria-pressed', String(on));
      });
      categories.forEach((cat) => {
        const show = f === 'all' || cat.dataset.category === f;
        cat.hidden = !show;
        cat.classList.remove('filter-in');
        if (show) { void cat.offsetWidth; cat.classList.add('filter-in'); }
      });
    });
  });

  /* ==========================================================
     5. LIGHTBOX (klik gambar untuk memperbesar)
     ========================================================== */
  const Lightbox = (() => {
    let root, imgEl, capEl, countEl, prevB, nextB, closeB;
    let items = [], idx = 0, lastFocus = null, built = false, startX = 0;

    const mk = (tag, cls, html) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html) e.innerHTML = html;
      return e;
    };

    function build() {
      if (built) return;
      built = true;
      root = mk('div', 'lightbox');
      root.hidden = true;
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', 'Image viewer');

      const stage = mk('div', 'lightbox-stage');
      imgEl = mk('img', 'lightbox-img');
      capEl = mk('p', 'lightbox-caption');
      stage.append(imgEl, capEl);

      countEl = mk('span', 'lightbox-count');
      closeB = mk('button', 'lightbox-btn lightbox-close', '<i class="fas fa-xmark"></i>');
      prevB = mk('button', 'lightbox-btn lightbox-prev', '<i class="fas fa-chevron-left"></i>');
      nextB = mk('button', 'lightbox-btn lightbox-next', '<i class="fas fa-chevron-right"></i>');
      [closeB, prevB, nextB].forEach((b) => (b.type = 'button'));
      closeB.setAttribute('aria-label', 'Close');
      prevB.setAttribute('aria-label', 'Previous image');
      nextB.setAttribute('aria-label', 'Next image');

      root.append(stage, countEl, closeB, prevB, nextB);
      document.body.appendChild(root);

      root.addEventListener('click', (e) => { if (e.target === root || e.target === stage) close(); });
      closeB.addEventListener('click', close);
      prevB.addEventListener('click', (e) => { e.stopPropagation(); go(-1); });
      nextB.addEventListener('click', (e) => { e.stopPropagation(); go(1); });

      stage.addEventListener('pointerdown', (e) => { startX = e.clientX; });
      stage.addEventListener('pointerup', (e) => {
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      });

      document.addEventListener('keydown', (e) => {
        if (root.hidden) return;
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowLeft') go(-1);
        else if (e.key === 'ArrowRight') go(1);
        else if (e.key === 'Tab') {
          const f = [closeB, prevB, nextB].filter((b) => !b.hidden);
          const i = f.indexOf(document.activeElement);
          e.preventDefault();
          f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        }
      });
    }

    function show() {
      const it = items[idx];
      imgEl.src = it.src;
      imgEl.alt = it.alt || '';
      capEl.textContent = it.alt || '';
      const multi = items.length > 1;
      prevB.hidden = nextB.hidden = !multi;
      countEl.textContent = multi ? (idx + 1) + ' / ' + items.length : '';
    }

    function go(d) {
      if (items.length < 2) return;
      idx = (idx + d + items.length) % items.length;
      show();
    }

    function open(list, start) {
      build();
      items = list;
      idx = start || 0;
      lastFocus = document.activeElement;
      show();
      root.hidden = false;
      requestAnimationFrame(() => root.classList.add('open'));
      document.body.classList.add('no-scroll');
      closeB.focus();
    }

    function close() {
      if (!root || root.hidden) return;
      root.classList.remove('open');
      document.body.classList.remove('no-scroll');
      setTimeout(() => { root.hidden = true; imgEl.removeAttribute('src'); }, 220);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    return { open, isOpen: () => !!root && !root.hidden };
  })();

  const toItem = (img) => ({ src: img.currentSrc || img.src, alt: img.alt });

  // Foto dokumentasi: satu galeri per .photo-grid
  $$('.photo-grid').forEach((grid) => {
    const imgs = $$('img', grid);
    imgs.forEach((img, i) => {
      const item = img.closest('.photo-item');
      const openIt = () => Lightbox.open(imgs.map(toItem), i);
      item.tabIndex = 0;
      item.setAttribute('role', 'button');
      item.setAttribute('aria-label', 'View photo: ' + img.alt);
      item.addEventListener('click', openIt);
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openIt(); }
      });
    });
  });

  // Gambar tunggal (mis. banner)
  $$('.single-image').forEach((img) => {
    img.closest('.single-image-wrapper').addEventListener('click', () => Lightbox.open([toItem(img)], 0));
  });

  /* ==========================================================
     6. CAROUSEL: panah, dots, swipe/drag, keyboard, loop, autoplay
     ========================================================== */
  const AUTO_DELAY = 4000; // ms; isi 0 untuk mematikan autoplay

  function setupCarousel(container) {
    const track = $('.carousel-slides', container);
    const slides = $$('.slide', container);
    const prevBtn = $('.carousel-btn.prev', container);
    const nextBtn = $('.carousel-btn.next', container);
    const wrapper = container.closest('.carousel-wrapper') || container.parentElement;
    const dotsBox = $('.carousel-dots', wrapper);
    if (!track || !slides.length) return;

    const images = slides.map((s) => $('img', s)).filter(Boolean);
    const total = slides.length;
    let index = 0;
    let timer = null;
    let moved = false;
    const dots = [];

    const card = container.closest('.project-card');
    const title = card && $('h3', card);
    if (title) container.setAttribute('aria-label', title.textContent + ' screenshots');

    // Tombol perbesar
    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'carousel-zoom';
    zoomBtn.setAttribute('aria-label', 'View full size');
    zoomBtn.innerHTML = '<i class="fas fa-expand"></i>';
    container.appendChild(zoomBtn);

    const openZoom = () => Lightbox.open(images.map(toItem), index);
    zoomBtn.addEventListener('click', (e) => { e.stopPropagation(); openZoom(); });

    // Hanya 1 slide: tanpa panah, dots, dan autoplay
    if (total === 1) {
      container.classList.add('is-single');
      if (prevBtn) prevBtn.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
      if (dotsBox) dotsBox.hidden = true;
      container.addEventListener('click', (e) => {
        if (!e.target.closest('.carousel-zoom')) openZoom();
      });
      return;
    }

    container.setAttribute('tabindex', '0');
    container.setAttribute('role', 'region');
    container.setAttribute('aria-roledescription', 'carousel');

    if (dotsBox) {
      dotsBox.innerHTML = '';
      slides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'dot';
        dot.setAttribute('aria-label', 'Go to slide ' + (i + 1));
        dot.addEventListener('click', () => { goTo(i); restartAuto(); });
        dotsBox.appendChild(dot);
        dots.push(dot);
      });
    }

    function render(offsetPx, animate) {
      track.style.transition = animate === false ? 'none' : '';
      track.style.transform = 'translate3d(calc(' + (-index * 100) + '% + ' + (offsetPx || 0) + 'px), 0, 0)';
      slides.forEach((s, i) => s.setAttribute('aria-hidden', i === index ? 'false' : 'true'));
      dots.forEach((d, i) => {
        d.classList.toggle('active', i === index);
        if (i === index) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
    }

    function goTo(i) {
      index = (i + total) % total; // loop
      render(0, true);
    }

    // Autoplay
    const stopAuto = () => { if (timer) { clearInterval(timer); timer = null; } };
    const startAuto = () => {
      if (!AUTO_DELAY || reduceMotion || timer) return;
      timer = setInterval(() => { if (!Lightbox.isOpen()) goTo(index + 1); }, AUTO_DELAY);
    };
    const restartAuto = () => { stopAuto(); startAuto(); };

    if (prevBtn) prevBtn.addEventListener('click', () => { goTo(index - 1); restartAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { goTo(index + 1); restartAuto(); });

    container.addEventListener('mouseenter', stopAuto);
    container.addEventListener('mouseleave', startAuto);
    container.addEventListener('focusin', stopAuto);
    container.addEventListener('focusout', startAuto);

    // Autoplay hanya saat carousel terlihat dan tab aktif; gambar dimuat saat pertama terlihat
    let visible = false;
    if (hasIO) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) {
          images.forEach((img) => { img.loading = 'eager'; });
          startAuto();
        } else {
          stopAuto();
        }
      }, { threshold: 0.3 }).observe(container);
    } else {
      visible = true;
      startAuto();
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAuto(); else if (visible) startAuto();
    });

    // Keyboard
    container.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); }
    });

    // Swipe sentuh + drag mouse
    let startX = 0, startY = 0, dx = 0;
    let dragging = false, locked = false, pointerId = null;

    container.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.carousel-btn, .carousel-zoom')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true; locked = false; moved = false; dx = 0;
      startX = e.clientX; startY = e.clientY; pointerId = e.pointerId;
      stopAuto();
    });

    container.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!locked) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) { dragging = false; return; } // scroll vertikal
        locked = true;
        container.classList.add('is-dragging');
        try { container.setPointerCapture(pointerId); } catch (err) { /* abaikan */ }
      }
      render(dx, false);
    });

    function endDrag(e) {
      if (!dragging || (e && e.pointerId !== pointerId)) return;
      dragging = false;
      container.classList.remove('is-dragging');
      try { container.releasePointerCapture(pointerId); } catch (err) { /* abaikan */ }
      if (locked) {
        const threshold = Math.min(60, container.clientWidth * 0.15);
        if (dx <= -threshold) index = (index + 1) % total;
        else if (dx >= threshold) index = (index - 1 + total) % total;
      }
      moved = locked;
      locked = false;
      render(0, true);
      if (e && e.pointerType !== 'mouse') startAuto();
    }
    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);
    container.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') endDrag(e); });

    // Klik (tanpa geser) membuka lightbox
    container.addEventListener('click', (e) => {
      if (e.target.closest('.carousel-btn, .carousel-zoom')) return;
      if (moved) { moved = false; return; }
      openZoom();
    });

    render(0, false);
  }

  $$('.carousel-container').forEach(setupCarousel);
});