(() => {
  'use strict';

  gsap.registerPlugin(ScrollTrigger);

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  /* ========== BACKGROUND VIDEOS: SCROLL-REACTIVE ========== */
  function initBackgroundVideos() {
    const videos = $$('.bg-video');

    videos.forEach((video) => {
      const markReady = () => video.classList.add('is-ready');
      video.addEventListener('loadeddata', markReady, { once: true });
      if (video.readyState >= 2) markReady();
    });
    if (reduceMotion) return;

    // Play only while visible to save battery and bandwidth
    const visibility = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) target.play().catch(() => {});
        else target.pause();
      });
    }, { threshold: 0.05 });
    videos.forEach((video) => visibility.observe(video));

    // Scroll velocity speeds the footage up; it eases back to normal when you stop
    let boost = 1;
    let rate = 1;
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        boost = Math.min(1 + Math.abs(self.getVelocity()) / 500, 6);
      }
    });
    gsap.ticker.add(() => {
      boost += (1 - boost) * 0.04;
      rate += (boost - rate) * 0.12;
      const value = Math.max(0.5, rate);
      videos.forEach((video) => { video.playbackRate = value; });
    });

    // Hero footage zooms and brightens as you leave it
    gsap.fromTo('.hero .bg-video', { scale: 1 }, {
      scale: 1.25, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });

    // Technology footage drifts upward and the overlay lifts while the section is in view
    gsap.fromTo('.technology .bg-media', { filter: 'saturate(.6) brightness(.7)' }, {
      filter: 'saturate(.9) brightness(.9)', ease: 'none',
      scrollTrigger: { trigger: '.technology', start: 'top 80%', end: 'center center', scrub: true }
    });
  }

  /* ========== HEADER: PROGRESS, HIDE ON SCROLL, MOBILE MENU ========== */
  function initHeader() {
    const header = $('#siteHeader');
    const toggle = $('#menuToggle');
    const nav = $('#mainNav');

    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        header.style.setProperty('--progress', self.progress.toFixed(4));
        header.classList.toggle('is-solid', self.scroll() > 40);
        const hide = self.direction === 1 && self.scroll() > 400 && !nav.classList.contains('is-open');
        header.classList.toggle('is-hidden', hide);
      }
    });

    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open);
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    const closeMenu = () => {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
    };
    $$('a, button', nav).forEach((item) => item.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    document.addEventListener('click', (e) => {
      if (!nav.classList.contains('is-open')) return;
      if (!nav.contains(e.target) && !toggle.contains(e.target)) closeMenu();
    });
    window.matchMedia('(min-width: 1001px)').addEventListener('change', closeMenu);

    // Exactly one nav link is active: the section that crosses the middle of the screen
    const sections = $$('main section[id]');
    const links = $$('.main-nav a[href^="#"]');
    const setActiveLink = () => {
      const line = window.innerHeight * 0.55;
      let current = sections[0].id;
      sections.forEach((section) => {
        const box = section.getBoundingClientRect();
        if (box.top <= line && box.bottom > line) current = section.dataset.nav || section.id;
      });
      links.forEach((link) => link.classList.toggle('is-active', link.getAttribute('href') === `#${current}`));
    };
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: setActiveLink });
    setActiveLink();
  }

  /* ========== HERO INTRO (WORD MASK REVEAL) ========== */
  function splitWords(title) {
    const accents = [];
    $$('.line', title).forEach((line) => {
      const nodes = [...line.childNodes];
      line.textContent = '';
      nodes.forEach((node) => {
        if (node.nodeType !== 3) {
          accents.push(node);
          line.append(node, ' ');
          return;
        }
        node.textContent.split(/\s+/).filter(Boolean).forEach((text) => {
          const mask = document.createElement('i');
          const inner = document.createElement('i');
          mask.className = 'word';
          inner.textContent = text;
          mask.append(inner);
          line.append(mask, ' ');
        });
      });
    });
    return { words: $$('.word > i', title), accents };
  }

  function initHeroIntro() {
    const { words, accents } = splitWords($('[data-split]'));
    if (reduceMotion) return;

    const underline = $('.hero-title .underline path');
    gsap.set(underline, { strokeDasharray: 1, strokeDashoffset: 1 });

    const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, paused: true });
    document.addEventListener('siteready', () => intro.play(0));
    intro
      .from('.hero .eyebrow', { y: 20, opacity: 0, duration: 0.8 })
      .from(words, { yPercent: 115, duration: 1.2, stagger: 0.09 }, '-=0.5')
      .from(accents, { y: 40, opacity: 0, duration: 1.1 }, '-=0.7')
      .to(underline, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' }, '-=0.5')
      .from('.hero-fade', { y: 24, opacity: 0, duration: 0.9, stagger: 0.12 }, '-=1')
      .from('.site-header .logo, .site-header .menu-toggle, .site-header > .btn, .main-nav li', { y: -20, opacity: 0, duration: 0.8, stagger: 0.06, clearProps: 'transform,opacity' }, 0)
      .from('.hero-tagline, .scroll-cue', { opacity: 0, x: 20, duration: 1, stagger: 0.15 }, '-=0.6');

    // Replay the intro every time the visitor returns to the top
    ScrollTrigger.create({
      trigger: '.hero',
      start: 'top top',
      end: 'bottom top',
      onEnterBack: () => { if (window.scrollY < 80) intro.restart(); }
    });

    // Hero copy drifts away as the page scrolls
    gsap.to('.hero-copy', {
      yPercent: -12, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
  }

  /* ========== SCROLL REVEALS (REPLAY EVERY TIME) ========== */
  // Plays when a block enters from the top and resets once it is scrolled back above the viewport
  const replay = (trigger, start = 'top 85%') => ({ trigger, start, toggleActions: 'play none none reset' });

  function initScrollSections() {
    if (reduceMotion) return;

    $$('[data-reveal]').forEach((block) => {
      gsap.from(block.children, {
        y: 36, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.12,
        scrollTrigger: replay(block, 'top 82%')
      });
    });

    gsap.from('.treat-tabs li', {
      y: 50, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08,
      scrollTrigger: replay('.treat-tabs', 'top 85%')
    });
    gsap.from('.treat-pane:not([hidden]) .pane-intro, .treat-pane:not([hidden]) .treat-item', {
      y: 60, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.09, delay: 0.15,
      scrollTrigger: replay('.treat-pane:not([hidden])', 'top 88%')
    });

    // Banner photography drifts slower than the page for depth
    gsap.fromTo('.pane-bg', { yPercent: -2 }, {
      yPercent: 2, ease: 'none',
      scrollTrigger: { trigger: '.treat-hub', start: 'top bottom', end: 'bottom top', scrub: true }
    });

    gsap.from('.tech-list li', {
      x: 50, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.15,
      scrollTrigger: replay('.tech-list', 'top 80%')
    });

    gsap.from('.stats li', {
      y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: replay('.stats')
    });

    gsap.from('.review-card', {
      y: 50, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.14,
      scrollTrigger: replay('.reviews-carousel')
    });

    gsap.from('.cta', {
      scale: 0.94, opacity: 0, borderRadius: 60, duration: 1.2, ease: 'power3.out',
      scrollTrigger: replay('.cta', 'top 90%')
    });
    gsap.from('.cta-card', {
      y: 40, opacity: 0, duration: 1, delay: 0.3, ease: 'power3.out',
      scrollTrigger: replay('.cta')
    });
    gsap.from('.site-footer > *', {
      y: 24, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: replay('.site-footer', 'top 95%')
    });

    // Scrubbed parallax is reversible by nature
    gsap.to('.cta-mark', {
      yPercent: -20, rotate: 8, ease: 'none',
      scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom top', scrub: true }
    });
  }

  /* ========== TREATMENT CATEGORY HUB ========== */
  function initTreatmentTabs() {
    const hub = $('.treat-hub');
    const tabs = $$('.treat-tab');
    const panes = $$('.treat-pane');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let cycle = null;
    // Automatic switching only on mouse devices; on touch screens the visitor controls the panels
    let autoplay = !reduceMotion && finePointer;
    let inView = false;

    // Hide any photo that has not been added yet so the gradient fallback shows
    $$('.pane-bg img, .item-media img').forEach((img) => {
      const drop = () => img.remove();
      img.addEventListener('error', drop, { once: true });
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) drop();
    });

    // Auto-advance through categories with a progress bar until the visitor takes control
    const startCycle = (tab) => {
      if (cycle) cycle.kill();
      gsap.set('.tab-progress', { scaleX: 0 });
      if (!autoplay) return;
      cycle = gsap.fromTo($('.tab-progress', tab), { scaleX: 0 }, {
        scaleX: 1, duration: 8, ease: 'none',
        onComplete: () => show(tabs[(tabs.indexOf(tab) + 1) % tabs.length], { auto: true })
      });
      if (!inView) cycle.pause();
    };

    function show(tab, { focus = false, auto = false } = {}) {
      if (!auto) autoplay = false;
      const target = document.getElementById(tab.getAttribute('aria-controls'));
      tabs.forEach((item) => {
        const on = item === tab;
        item.classList.toggle('is-active', on);
        item.setAttribute('aria-selected', on);
        item.tabIndex = on ? 0 : -1;
      });
      panes.forEach((pane) => { pane.hidden = pane !== target; });
      $$('.swipe-hint').forEach((hint) => hint.classList.remove('is-gone'));
      ScrollTrigger.refresh();
      if (focus) tab.focus();
      startCycle(tab);
      if (reduceMotion) return;

      gsap.fromTo([$('.pane-intro', target), ...$$('.treat-item', target)], { y: 36, opacity: 0 }, {
        y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity'
      });
      gsap.fromTo($$('.pane-bg > *', target), { scale: 1.14 }, { scale: 1, duration: 1.6, ease: 'expo.out' });
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => show(tab));
      tab.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        show(tabs[(index + step + tabs.length) % tabs.length], { focus: true });
      });
    });

    // Any touch on the treatments area stops the automatic switching for good
    hub.addEventListener('touchstart', () => { autoplay = false; if (cycle) cycle.kill(); }, { passive: true });

    ScrollTrigger.create({
      trigger: hub, start: 'top 75%', end: 'bottom 25%',
      onToggle: (self) => {
        inView = self.isActive;
        if (cycle && autoplay) inView ? cycle.resume() : cycle.pause();
      }
    });
    startCycle(tabs[0]);

    if (!finePointer || reduceMotion) return;

    // Pause the cycle on hover, parallax the photo with the cursor
    hub.addEventListener('pointerenter', () => { if (cycle && autoplay) cycle.pause(); });
    hub.addEventListener('pointerleave', () => { if (cycle && autoplay && inView) cycle.resume(); });

    hub.addEventListener('pointermove', (e) => {
      const pane = $('.treat-pane:not([hidden])', hub);
      const box = pane.getBoundingClientRect();
      const nx = (e.clientX - box.left) / box.width - 0.5;
      const ny = (e.clientY - box.top) / box.height - 0.5;
      gsap.to($$('.pane-bg > *', pane), { x: nx * -26, y: ny * -18, duration: 1.2, ease: 'power3.out', overwrite: 'auto' });
    });

    // Card tilt + light spotlight that follows the cursor
    $$('.treat-item').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const box = card.getBoundingClientRect();
        const x = e.clientX - box.left;
        const y = e.clientY - box.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        gsap.to(card, {
          rotateY: (x / box.width - 0.5) * 4, rotateX: (0.5 - y / box.height) * 4, y: -4,
          transformPerspective: 1000, duration: 0.7, ease: 'power2.out', overwrite: 'auto'
        });
      });
      card.addEventListener('pointerleave', () => {
        gsap.to(card, { rotateX: 0, rotateY: 0, y: 0, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
      });
    });
  }

  /* ========== ANIMATED COUNTERS (REPLAY EVERY TIME) ========== */
  function initCounters() {
    if (reduceMotion) return;

    $$('b[data-count]').forEach((counter) => {
      const target = Number(counter.dataset.count);
      const suffix = counter.dataset.suffix || '';
      const state = { value: 0 };
      const show = () => { counter.textContent = `${Math.round(state.value).toLocaleString()}${suffix}`; };

      const tween = gsap.to(state, { value: target, duration: 2, ease: 'power2.out', paused: true, onUpdate: show });
      show();

      ScrollTrigger.create({
        trigger: counter,
        start: 'top 90%',
        onEnter: () => tween.restart(),
        onLeaveBack: () => { tween.pause(0); show(); }
      });
    });
  }

  /* ========== CAROUSELS ========== */
  function initCarousels() {
    const move = (id, direction) => {
      const track = document.getElementById(id);
      const card = track.firstElementChild;
      const step = card.getBoundingClientRect().width + 18;
      track.scrollBy({ left: direction * step, behavior: 'smooth' });
    };
    $$('[data-carousel-prev]').forEach((btn) => btn.addEventListener('click', () => move(btn.dataset.carouselPrev, -1)));
    $$('[data-carousel-next]').forEach((btn) => btn.addEventListener('click', () => move(btn.dataset.carouselNext, 1)));
  }

  /* ========== DIALOGS & BOOKING FORM ========== */
  function initDialogs() {
    $$('[data-open]').forEach((btn) => btn.addEventListener('click', () => {
      if (btn.dataset.treatment !== undefined) $('select[name="treatment"]').value = btn.dataset.treatment;
      if (btn.dataset.doctor !== undefined) $('select[name="doctor"]').value = btn.dataset.doctor;
      document.getElementById(btn.dataset.open).showModal();
    }));

    $$('dialog').forEach((dialog) => {
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
      });
    });

    const story = $('#storyDialog');
    story.addEventListener('close', () => $('#storyVideo').pause());

    const form = $('#bookingForm');
    const note = $('#formNote');
    const submit = $('#bookingSubmit');
    const date = $('input[type="date"]', form);
    date.min = new Date().toISOString().split('T')[0];

    // Booking connection. Leave BOOKING_ENDPOINT empty to email requests (FormSubmit).
    // Paste the Google Apps Script web app URL (see apps-script/booking.gs) to save requests
    // to a Google Sheet, block double bookings and send each request to the clinic.
    const BOOKING_ENDPOINT = '';

    // The clinic is closed on Sundays
    date.addEventListener('change', () => {
      if (!date.value) return;
      if (new Date(`${date.value}T00:00:00`).getDay() === 0) {
        date.value = '';
        note.textContent = 'We are closed on Sundays. Please choose another day.';
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      if (data.get('_honey')) return;

      submit.disabled = true;
      note.textContent = 'Sending your request...';
      try {
        if (BOOKING_ENDPOINT) {
          const response = await fetch(BOOKING_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(Object.fromEntries(data.entries()))
          });
          const result = await response.json();
          if (!result.ok) throw new Error(result.message || 'That time is not available. Please choose another.');
          const doctor = result.doctor ? ` with ${result.doctor}` : '';
          note.textContent = `Thank you, ${data.get('name')}. Your visit is requested for ${data.get('date')} at ${data.get('time')}${doctor}. We will confirm shortly.`;
        } else {
          const response = await fetch(`${form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/')}`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: data
          });
          const result = await response.json();
          if (!response.ok || String(result.success) !== 'true') throw new Error(result.message || 'Request failed');
          note.textContent = `Thank you, ${data.get('name')}. Our team will call you shortly to confirm your visit.`;
        }
        form.reset();
      } catch (error) {
        if (BOOKING_ENDPOINT && !(error instanceof TypeError) && !(error instanceof SyntaxError)) {
          note.textContent = error.message;
        } else {
          // Connection problem: open the visitor's email app with the request filled in
          note.textContent = 'We could not send this automatically. Your email app will open so you can send it directly.';
          const body = [
            `Name: ${data.get('name')}`,
            `Phone: ${data.get('phone')}`,
            `Treatment: ${data.get('treatment')}`,
            `Doctor: ${data.get('doctor')}`,
            `Date: ${data.get('date')}`,
            `Time: ${data.get('time')}`
          ].join('\n');
          window.location.href = `mailto:pravaldesign@gmail.com?subject=${encodeURIComponent('Appointment request')}&body=${encodeURIComponent(body)}`;
        }
      } finally {
        submit.disabled = false;
      }
    });
  }

  /* ========== PRELOADER (ABOUT 3 SECONDS) ========== */
  function initPreloader() {
    const loader = $('#preloader');
    const finish = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      loader.remove();
      document.body.classList.remove('is-loading');
      document.dispatchEvent(new Event('siteready'));
    };
    document.body.classList.add('is-loading');
    if (reduceMotion) { finish(); return; }

    const tl = gsap.timeline({ onComplete: finish });
    tl.fromTo('.loader-glow', { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out' })
      .to('.ring-fill', { strokeDashoffset: 0, duration: 1.9, ease: 'sine.inOut' }, 0.1)
      .fromTo('.loader-logo',
        { opacity: 0, scale: 0.86, filter: 'blur(8px)' },
        { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.9, ease: 'expo.out' }, 0.4)
      .to('.loader-glow', { scale: 1.12, opacity: 0.55, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.2)
      .to('.loader-text', { opacity: 1, duration: 0.5, ease: 'power2.out' }, 1.0)
      .to('.preloader', { opacity: 0, duration: 0.9, ease: 'power2.inOut' }, 2.3);
  }

  /* ========== TECHNOLOGY GALLERY (AUTOPLAY + MANUAL) ========== */
  function initGallery() {
    const stage = $('.gal-stage');
    if (!stage) return;

    const cards = $$('.gal-card');
    const thumbs = $$('.gal-thumb');
    const total = cards.length;
    const count = $('.gal-count');
    const progress = $('.gal-progress');
    const playBtn = $('#galPlay');
    const playIcon = $('use', playBtn);
    const strip = $('.gal-thumbs');
    const DELAY = 3;

    let index = 0;
    let playing = !reduceMotion;
    let hovering = false;
    let inView = false;
    let cycle = null;

    const pad = (n) => String(n).padStart(2, '0');
    const wrap = (d) => {
      let x = d;
      if (x > total / 2) x -= total;
      if (x < -total / 2) x += total;
      return x;
    };

    // Every card is placed relative to the active one: centre, two sides, the rest hidden
    function layout() {
      const narrow = window.innerWidth < 860;
      const maxShow = narrow ? 1 : 2;
      const wide = window.innerWidth >= 1100;
      const spread = narrow ? 62 : (wide ? 84 : 58);
      const speed = reduceMotion ? 0.01 : 1;

      cards.forEach((card, i) => {
        const d = wrap(i - index);
        const abs = Math.abs(d);
        const shown = abs <= maxShow;
        gsap.to(card, {
          xPercent: -50 + d * spread,
          yPercent: -50,
          scale: 1 - abs * 0.16,
          rotateY: -d * 20,
          z: -abs * 140,
          autoAlpha: shown ? 1 - abs * 0.3 : 0,
          filter: `blur(${abs * 1.6}px)`,
          zIndex: 20 - abs,
          duration: speed * 0.75,
          ease: 'expo.out',
          overwrite: 'auto'
        });
      });

      count.innerHTML = `<strong>${pad(index + 1)}</strong> / ${pad(total)}`;
      thumbs.forEach((t, i) => t.classList.toggle('is-active', i === index));

      const active = thumbs[index];
      if (active && strip) {
        const r = active.getBoundingClientRect();
        const s = strip.getBoundingClientRect();
        strip.scrollBy({ left: r.left - s.left - s.width / 2 + r.width / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }

    function restartCycle() {
      if (cycle) cycle.kill();
      gsap.set(progress, { scaleX: 0 });
      if (!playing || hovering || !inView) return;
      cycle = gsap.to(progress, { scaleX: 1, duration: DELAY, ease: 'none', onComplete: () => go(index + 1) });
    }

    function go(next) {
      index = (next % total + total) % total;
      layout();
      restartCycle();
    }

    $('#galPrev').addEventListener('click', () => go(index - 1));
    $('#galNext').addEventListener('click', () => go(index + 1));
    thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => go(i)));

    playBtn.addEventListener('click', () => {
      playing = !playing;
      playBtn.setAttribute('aria-pressed', String(!playing));
      playBtn.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
      playIcon.setAttribute('href', playing ? '#i-pause' : '#i-play');
      restartCycle();
    });

    // Pause while the visitor is interacting with the photos
    stage.addEventListener('pointerenter', () => { hovering = true; restartCycle(); });
    stage.addEventListener('pointerleave', () => { hovering = false; restartCycle(); });

    // Swipe on touch screens and drag on desktop
    let startX = null;
    stage.addEventListener('pointerdown', (e) => { startX = e.clientX; });
    stage.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
    });

    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    });

    // Autoplay only runs while the gallery is on screen
    ScrollTrigger.create({
      trigger: stage, start: 'top 80%', end: 'bottom 20%',
      onToggle: (self) => { inView = self.isActive; restartCycle(); }
    });

    if (!reduceMotion) {
      gsap.from('.gal-controls, .gal-progress-track, .gal-thumbs', {
        y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1,
        scrollTrigger: { trigger: '.gal-controls', start: 'top 88%', toggleActions: 'play none none reset' }
      });
    }

    window.addEventListener('resize', layout);
    layout();
  }

  /* ========== SWIPE HINTS (TABLET & PHONE) ========== */
  function initSwipeHints() {
    const hints = $$('.swipe-hint');
    if (!hints.length) return;

    if (!reduceMotion) {
      gsap.to('.swipe-hint svg', { x: 5, duration: 0.6, ease: 'sine.inOut', repeat: -1, yoyo: true });
    }

    const showHints = () => $$('.swipe-hint').forEach((hint) => hint.classList.remove('is-gone'));
    ScrollTrigger.create({ trigger: '.treat-hub', start: 'top 80%', end: 'bottom 20%', onToggle: (self) => { if (self.isActive) showHints(); } });

    // Each row starts at its first item; the hint hides only after a real swipe on that row
    $$('.treat-tabs, .treat-list').forEach((row) => {
      const hint = row.classList.contains('treat-tabs') ? row.nextElementSibling : row.previousElementSibling;
      if (!hint || !hint.classList.contains('swipe-hint')) return;
      row.scrollLeft = 0;

      let startX = 0;
      let startScroll = 0;
      row.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        startScroll = row.scrollLeft;
      }, { passive: true });
      row.addEventListener('touchend', (e) => {
        const moved = Math.abs(e.changedTouches[0].clientX - startX);
        if (moved > 30 && Math.abs(row.scrollLeft - startScroll) > 16) hint.classList.add('is-gone');
      }, { passive: true });
    });
  }

  /* ========== ABOUT: SPLIT SCROLL STORY ========== */
  function initAboutStory() {
    const story = $('.about-story');
    if (!story) return;

    const photos = $$('.story-img');
    const chapters = $$('.chapter[data-photo]');
    const jumps = $$('.jump-btn');
    const title = $('.story-caption strong');
    const role = $('.story-caption small');
    const labels = [
      ['Dr. Chirag Raval & Dr. Priyanka Patel', 'Founders'],
      ['Dr. Chirag Raval', 'Oral & Maxillofacial Surgeon'],
      ['Dr. Priyanka Patel', 'Endodontist']
    ];

    $$('.about-story img').forEach((img) => img.addEventListener('error', () => img.remove(), { once: true }));

    // The photo, caption and quick-jump button follow the doctor being read
    let current = -1;
    const show = (i, force = false) => {
      if (i === current && !force) return;
      current = i;
      photos.forEach((img, n) => {
        gsap.to(img, {
          opacity: n === i ? 1 : 0,
          scale: n === i ? 1 : 1.05,
          duration: reduceMotion ? 0.01 : 0.9,
          ease: 'power2.inOut',
          overwrite: 'auto'
        });
      });
      title.textContent = labels[i][0];
      role.textContent = labels[i][1];
      jumps.forEach((btn, n) => {
        const on = n === i;
        btn.classList.toggle('is-active', on);
        if (on) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    };

    // Which doctor is being read is worked out from the live positions of the sections,
    // on every scroll, and again whenever the window is resized, focused or shown again
    const pickFromPosition = (force = false) => {
      const line = window.innerHeight * 0.5;
      let index = 0;
      chapters.forEach((chapter) => {
        if (chapter.getBoundingClientRect().top <= line) index = Number(chapter.dataset.photo);
      });
      show(index, force);
    };
    let frame = null;
    const queue = (force = false) => {
      if (force) { if (frame) cancelAnimationFrame(frame); frame = null; pickFromPosition(true); return; }
      if (!frame) frame = requestAnimationFrame(() => { frame = null; pickFromPosition(false); });
    };
    window.addEventListener('scroll', () => queue(false), { passive: true });
    window.addEventListener('resize', () => queue(true));
    window.addEventListener('focus', () => queue(true));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) queue(true); });
    pickFromPosition(true);

    // Quick-jump buttons scroll straight to a doctor
    jumps.forEach((btn) => btn.addEventListener('click', () => {
      const target = chapters[Number(btn.dataset.jump)];
      if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }));

    if (!reduceMotion) {
      // Soft drifting glows
      gsap.to('.story-orb-a', { x: 70, y: -40, duration: 10, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      gsap.to('.story-orb-b', { x: -60, y: 50, duration: 12, ease: 'sine.inOut', yoyo: true, repeat: -1 });

      // Slow light sheen passing across the section
      gsap.fromTo('.about-sweep', { xPercent: -140 }, {
        xPercent: 340, duration: 14, ease: 'sine.inOut', repeat: -1, repeatDelay: 3
      });

      // Small floating dots drifting upward
      const field = $('.about-particles');
      if (field) {
        const count = window.innerWidth < 860 ? 10 : 22;
        for (let n = 0; n < count; n++) {
          const dot = document.createElement('i');
          dot.className = 'about-dot';
          field.append(dot);
          const size = 4 + Math.random() * 7;
          gsap.set(dot, { width: size, height: size, left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, opacity: 0 });
          const d = 7 + Math.random() * 6;
          gsap.timeline({ repeat: -1, delay: Math.random() * 6 })
            .fromTo(dot, { y: 0, opacity: 0 }, { y: -140, opacity: 0.6, duration: d * 0.5, ease: 'sine.out' })
            .to(dot, { opacity: 0, duration: d * 0.5, ease: 'sine.in' });
        }
      }

      gsap.from('.chapter > *, .choose-note > *', {
        y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08,
        scrollTrigger: { trigger: '.story-chapters', start: 'top 85%', toggleActions: 'play none none reset' }
      });
    }
  }

  /* ========== INIT ========== */
  initHeader();
  initHeroIntro();
  initPreloader();
  initBackgroundVideos();
  initScrollSections();
  initTreatmentTabs();
  initGallery();
  initSwipeHints();
  initAboutStory();
  // Recalculate scroll positions once fonts, images and the loader have settled
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
  document.addEventListener('siteready', () => setTimeout(() => ScrollTrigger.refresh(), 60));
  initCounters();
  initCarousels();
  initDialogs();
})();
