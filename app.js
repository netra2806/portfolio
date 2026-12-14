/**
 * Netraa Ingale Portfolio
 * Scroll-Driven Cinematic Hero Animation & Interactive System
 */

(function () {
  'use strict';

  // --- Configuration ---
  const TOTAL_FRAMES = 80;
  const FRAME_PATH_PREFIX = 'frames/frame_';
  const FRAME_EXTENSION = '.jpg';

  // Precomputed edge/background colors for each of the 80 frames
  // Seamlessly transitions from studio off-white (243,243,243) -> warm gaze -> deep pupil black (0,0,0)
  const FRAME_COLORS = [
    [243, 243, 243], [242, 241, 241], [242, 241, 241], [242, 241, 241], [242, 241, 241],
    [242, 240, 241], [242, 241, 241], [243, 242, 243], [243, 242, 243], [243, 242, 243],
    [243, 242, 243], [243, 242, 243], [243, 242, 243], [244, 242, 243], [244, 242, 243],
    [244, 242, 243], [244, 242, 243], [244, 242, 243], [244, 242, 243], [244, 242, 243],
    [244, 242, 243], [245, 243, 244], [214, 210, 210], [179, 174, 172], [177, 172, 171],
    [176, 171, 171], [173, 168, 167], [180, 173, 173], [177, 172, 172], [174, 168, 167],
    [178, 172, 172], [151, 134, 139], [158, 141, 142], [148, 125, 119], [144, 120, 109],
    [143, 110, 93],  [119, 98, 84],   [139, 110, 92],  [112, 68, 41],   [120, 76, 47],
    [132, 82, 49],   [173, 113, 65],  [171, 112, 64],  [166, 114, 73],  [132, 79, 49],
    [184, 111, 62],  [193, 122, 68],  [207, 129, 73],  [193, 112, 60],  [156, 93, 53],
    [167, 97, 54],   [181, 108, 62],  [169, 102, 57],  [168, 97, 49],   [220, 138, 78],
    [208, 120, 65],  [185, 109, 62],  [193, 115, 67],  [211, 126, 71],  [202, 121, 69],
    [162, 92, 53],   [162, 95, 56],   [168, 98, 59],   [149, 83, 45],   [139, 78, 44],
    [128, 73, 43],   [124, 71, 42],   [122, 73, 45],   [115, 67, 41],   [104, 60, 38],
    [88, 51, 31],    [78, 44, 27],    [66, 38, 22],    [51, 29, 16],    [33, 18, 11],
    [13, 6, 1],      [2, 0, 0],       [0, 0, 0],       [0, 0, 0],       [0, 0, 0]
  ];

  // DOM Elements
  const preloader = document.getElementById('preloader');
  const preloaderBar = document.getElementById('preloader-bar');
  const preloaderCounter = document.getElementById('preloader-counter');

  const heroTrack = document.getElementById('hero-track');
  const heroSticky = document.getElementById('hero-sticky');
  const canvas = document.getElementById('hero-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const heroAura = document.getElementById('hero-aura');
  const heroGreeting = document.getElementById('hero-greeting');
  const heroScrollCue = document.getElementById('hero-scroll-cue');

  const hudFrameNum = document.getElementById('hud-frame-num');
  const hudProgressBar = document.getElementById('hud-progress-bar');

  const cursorGlow = document.getElementById('cursor-glow');
  const toastPopup = document.getElementById('toast-popup');

  // Animation & Frame State
  const images = [];
  let loadedCount = 0;
  let targetFrame = 0;
  let currentFrame = 0;
  let isCanvasReady = false;
  let lastDrawnIndex = -1;

  /**
   * Helper: Format frame file path
   * frame_000.jpg to frame_079.jpg
   */
  function getFrameSrc(index) {
    const padIndex = String(index).padStart(3, '0');
    return `${FRAME_PATH_PREFIX}${padIndex}${FRAME_EXTENSION}`;
  }

  /**
   * Helper: Calculate smoothly interpolated background color
   */
  function getInterpolatedBgColor(frameFloat) {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, frameFloat));
    const idx1 = Math.floor(clamped);
    const idx2 = Math.min(TOTAL_FRAMES - 1, idx1 + 1);
    const ratio = clamped - idx1;

    const c1 = FRAME_COLORS[idx1] || [243, 243, 243];
    const c2 = FRAME_COLORS[idx2] || [0, 0, 0];

    const r = Math.round(c1[0] + (c2[0] - c1[0]) * ratio);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * ratio);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * ratio);

    return { r, g, b, css: `rgb(${r}, ${g}, ${b})` };
  }

  /**
   * Preload all frames sequentially with priority on frame 0
   */
  function preloadImages() {
    return new Promise((resolve) => {
      // 1. First priority: Load Frame 0 immediately
      const firstImg = new Image();
      firstImg.src = getFrameSrc(0);
      firstImg.onload = () => {
        images[0] = firstImg;
        loadedCount++;
        renderFrame(0, 0);
        isCanvasReady = true;

        // 2. Preload remaining 79 frames in parallel
        for (let i = 1; i < TOTAL_FRAMES; i++) {
          const img = new Image();
          img.src = getFrameSrc(i);
          img.onload = () => {
            loadedCount++;
            onImageLoaded();
            if (loadedCount >= TOTAL_FRAMES) {
              resolve();
            }
          };
          img.onerror = () => {
            console.warn(`Fallback for frame ${i}`);
            loadedCount++;
            images[i] = images[0];
            if (loadedCount >= TOTAL_FRAMES) {
              resolve();
            }
          };
          images[i] = img;
        }
      };

      firstImg.onerror = (err) => {
        console.error('Error loading initial frame:', err);
        resolve();
      };
    });
  }

  /**
   * Preload Progress handler
   */
  function onImageLoaded() {
    const percent = Math.min(100, Math.round((loadedCount / TOTAL_FRAMES) * 100));
    if (preloaderBar) preloaderBar.style.width = `${percent}%`;
    if (preloaderCounter) preloaderCounter.textContent = `${percent}%`;

    if (percent === 100) {
      setTimeout(dismissPreloader, 300);
    }
  }

  /**
   * Smoothly hide the preloader
   */
  function dismissPreloader() {
    if (!preloader) return;
    document.body.classList.remove('is-loading');
    preloader.classList.add('fade-out');

    if (window.location.hash === '#overview' || window.location.hash === '#contact') {
      requestAnimationFrame(() => {
        const target = document.getElementById('overview');
        if (target) {
          const y = target.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: y, behavior: 'instant' });
          target.classList.add('is-visible');
          document.body.classList.add('terminal-active');
          updateScrollState();
        }
      });
    }

    setTimeout(() => {
      preloader.style.display = 'none';
    }, 800);
  }

  /**
   * Resize Canvas for crisp High-DPI display
   */
  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    ctx.scale(dpr, dpr);
    lastDrawnIndex = -1; // Force redraw on resize
    renderFrame(Math.round(currentFrame), currentFrame);
  }

  /**
   * Render a specific frame on canvas
   * Fully visible 1:1 square, nicely zoomed out, perfectly centered,
   * with dynamically matched background seamlessly filling the surrounding space.
   */
  function renderFrame(index, frameFloat) {
    if (!canvas || !ctx) return;
    const img = images[index];
    if (!img || !img.complete) return;

    const canvasW = canvas.clientWidth || window.innerWidth;
    const canvasH = canvas.clientHeight || window.innerHeight;

    // 1. Get smoothly interpolated background color
    const bgColor = getInterpolatedBgColor(frameFloat !== undefined ? frameFloat : index);

    // 2. Synchronize viewport container background
    if (heroSticky) {
      heroSticky.style.backgroundColor = bgColor.css;
    }

    // 3. Clear and fill the canvas with the matching background color
    ctx.fillStyle = bgColor.css;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // 4. Subtle ambient lighting around the character in early frames
    if (bgColor.r > 150) {
      const auraGrad = ctx.createRadialGradient(
        canvasW * 0.5, canvasH * 0.5, 50,
        canvasW * 0.5, canvasH * 0.5, Math.max(canvasW, canvasH) * 0.7
      );
      auraGrad.addColorStop(0, 'rgba(235, 215, 240, 0.35)');
      auraGrad.addColorStop(0.5, 'rgba(244, 235, 245, 0.15)');
      auraGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    // 5. Dynamic Zoom Progression:
    // User requested: "as we go further zoom those images instead of adding background for them"
    // Phase 1 (frames 0 to ~16): Centered 1:1 containment with comfortable breathing room.
    // Phase 2 (frames 16 to ~44): Smoothly zooms up from 1:1 containment to 100% full-screen cover.
    // Phase 3 (frames 45 to 79): Full-screen immersion into the eye/pupil, ending in pure black.
    const docEl = document.documentElement;
    const isMobile = docEl.classList.contains('view-mode-mobile') ||
      (!docEl.classList.contains('view-mode-laptop') && window.innerWidth < 768);
    const currentProgressFrame = frameFloat !== undefined ? frameFloat : index;
    const imgW = img.naturalWidth || 1080;
    const imgH = img.naturalHeight || 1080;

    // Centered contain scale (Phase 1):
    // Desktop Web remains untouched at 0.78.
    // Phone view uses 0.90 of width so initial frame 0 is prominent, balanced, and not shrunken.
    const containDim = isMobile ? (canvasW * 0.90) : (Math.min(canvasW, canvasH) * 0.78);
    const containScale = containDim / imgW;

    // Full-screen cover scale (Phase 3)
    const coverScale = Math.max(canvasW / imgW, canvasH / imgH) * 1.02;

    // Wisely adjusted zoom progression:
    // On mobile, starting subtle zoom earlier (frame 6) provides immediate, satisfying responsiveness on scroll down
    const zoomStart = isMobile ? 6 : 16;
    const zoomEnd = isMobile ? 46 : 44;
    let t = Math.max(0, Math.min(1, (currentProgressFrame - zoomStart) / (zoomEnd - zoomStart)));
    // Smoothstep easing for cinematic fluid motion
    const easeT = t * t * (3 - 2 * t);

    const currentScale = containScale + (coverScale - containScale) * easeT;

    const drawW = Math.round(imgW * currentScale);
    const drawH = Math.round(imgH * currentScale);
    const offsetX = Math.round((canvasW - drawW) * 0.5);
    const offsetY = Math.round((canvasH - drawH) * 0.5);

    // 6. Draw image centered
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    lastDrawnIndex = index;
  }

  /**
   * Scroll Progress & Frame Target Calculation
   */
  function updateScrollState() {
    if (!heroTrack) return;

    const trackRect = heroTrack.getBoundingClientRect();
    const trackHeight = heroTrack.offsetHeight;
    const viewportHeight = window.innerHeight;
    const maxScroll = trackHeight - viewportHeight;

    // Track scroll progress: 0.0 at top of track, 1.0 at bottom
    const scrolled = -trackRect.top;
    const progress = Math.max(0, Math.min(1, scrolled / maxScroll));

    // Target frame based on progress (0 to 79)
    targetFrame = progress * (TOTAL_FRAMES - 1);

    // Update HUD indicator
    if (hudProgressBar) {
      hudProgressBar.style.width = `${progress * 100}%`;
    }

    // Hide greeting & scroll-down cue once the scroll animation starts
    if (heroGreeting) {
      heroGreeting.classList.toggle('is-hidden', progress > 0.015);
    }
    if (heroScrollCue) {
      heroScrollCue.classList.toggle('is-hidden', progress > 0.015);
    }

    // Dynamic aura opacity
    if (heroAura) {
      if (progress > 0.5) {
        heroAura.style.opacity = Math.max(0, 1 - (progress - 0.5) / 0.3).toFixed(2);
      } else {
        heroAura.style.opacity = '1';
      }
    }
  }

  /**
   * Buttery Smooth RAF (RequestAnimationFrame) LERP Loop
   */
  function renderLoop() {
    const delta = targetFrame - currentFrame;
    if (Math.abs(delta) > 0.003) {
      currentFrame += delta * 0.15; // smooth lag
      const frameIndex = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)));

      renderFrame(frameIndex, currentFrame);

      if (hudFrameNum) {
        hudFrameNum.textContent = `${String(frameIndex + 1).padStart(2, '0')} / ${TOTAL_FRAMES}`;
      }
    }

    requestAnimationFrame(renderLoop);
  }

  /**
   * Smooth Entrance Observer for the Single-Screen Portfolio
   */
  function initOverviewReveal() {
    const overview = document.getElementById('overview');
    if (!overview) return;

    function setActive(active) {
      if (active) {
        overview.classList.add('is-visible');
      }
      document.body.classList.toggle('terminal-active', active);
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          setActive(entry.isIntersecting);
        });
      }, { threshold: 0.08 });
      observer.observe(overview);
    } else {
      setActive(true);
    }

    // Reveal immediately if loaded scrolled down or anchored to #overview / #contact
    if (window.location.hash === '#overview' || window.location.hash === '#contact') {
      requestAnimationFrame(() => setActive(true));
    }
  }

  /**
   * Repeating Typewriter Effect (~80ms/char, repeats every 5 seconds)
   * Applied to: "Hey there, I'm Netraa!", "Personality & Creative Side",
   * "Engineering & Technical Focus", and "Let's Build Something Meaningful".
   */
  function initHeadingTypewriter() {
    const headings = document.querySelectorAll('.js-typewriter-heading');
    if (!headings.length) return;

    const CHAR_DELAY_MS = 80;
    const REPEAT_INTERVAL_MS = 5000;
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function extractSegments(el) {
      const segments = [];
      Array.from(el.childNodes).forEach((node) => {
        const raw = (node.textContent || '').replace(/\s+/g, ' ');
        if (!raw) return;
        segments.push({
          text: raw,
          className: node.nodeType === 1 ? node.className : ''
        });
      });
      if (segments.length) {
        segments[0].text = segments[0].text.replace(/^\s+/, '');
        const last = segments[segments.length - 1];
        last.text = last.text.replace(/\s+$/, '');
      }
      return segments.filter((seg) => seg.text.length > 0);
    }

    function createHeadingController(el) {
      const segments = extractSegments(el);
      if (!segments.length) return null;

      if (prefersReducedMotion) {
        return {
          play() {}
        };
      }

      // Build invisible sizer + live overlay inside the heading to reserve layout height
      el.textContent = '';
      el.classList.add('is-tw-ready');

      const sizer = document.createElement('span');
      sizer.className = 'tw-sizer';
      sizer.setAttribute('aria-hidden', 'true');

      const live = document.createElement('span');
      live.className = 'tw-live';
      live.setAttribute('aria-hidden', 'true');

      const liveSpans = segments.map((seg) => {
        const sizerSpan = document.createElement('span');
        if (seg.className) sizerSpan.className = seg.className;
        sizerSpan.textContent = seg.text;
        sizer.appendChild(sizerSpan);

        const liveSpan = document.createElement('span');
        if (seg.className) liveSpan.className = seg.className;
        live.appendChild(liveSpan);
        return { target: liveSpan, full: seg.text };
      });

      const sizerCursor = document.createElement('span');
      sizerCursor.className = 'typewriter-block-cursor is-sizer';
      sizer.appendChild(sizerCursor);

      const liveCursor = document.createElement('span');
      liveCursor.className = 'typewriter-block-cursor';
      live.appendChild(liveCursor);

      el.appendChild(sizer);
      el.appendChild(live);

      const totalChars = liveSpans.reduce((sum, item) => sum + item.full.length, 0);
      let charTimer = null;

      return {
        play() {
          if (charTimer) {
            clearInterval(charTimer);
            charTimer = null;
          }

          let typed = 0;
          liveSpans.forEach((item) => {
            item.target.textContent = '';
          });

          charTimer = setInterval(() => {
            typed += 1;
            let remaining = typed;
            liveSpans.forEach((item) => {
              if (remaining <= 0) {
                item.target.textContent = '';
              } else if (remaining >= item.full.length) {
                item.target.textContent = item.full;
                remaining -= item.full.length;
              } else {
                item.target.textContent = item.full.slice(0, remaining);
                remaining = 0;
              }
            });

            if (typed >= totalChars) {
              clearInterval(charTimer);
              charTimer = null;
            }
          }, CHAR_DELAY_MS);
        }
      };
    }

    const controllers = Array.from(headings)
      .map(createHeadingController)
      .filter(Boolean);

    if (!controllers.length || prefersReducedMotion) return;

    function playAll() {
      controllers.forEach((ctrl) => ctrl.play());
    }

    playAll();
    setInterval(playAll, REPEAT_INTERVAL_MS);
  }

  /**
   * Single-Button View Mode Switcher (Mobile Version <-> Laptop Version)
   */
  function initViewModeSwitcher() {
    const toggleBtn = document.getElementById('btn-view-toggle');
    const toggleLabel = document.getElementById('view-toggle-label');
    const docEl = document.documentElement;
    const STORAGE_KEY = 'netraa_view_mode';

    let savedOverride = null;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'mobile' || stored === 'laptop') {
        savedOverride = stored;
      }
    } catch (err) {}

    function getViewportDefault() {
      return window.innerWidth <= 960 ? 'mobile' : 'laptop';
    }

    function getActiveMode() {
      return savedOverride || getViewportDefault();
    }

    function applyMode(mode, isExplicitOverride) {
      docEl.classList.remove('view-mode-mobile', 'view-mode-laptop');
      if (isExplicitOverride) {
        docEl.classList.add(mode === 'mobile' ? 'view-mode-mobile' : 'view-mode-laptop');
      }

      if (toggleBtn && toggleLabel) {
        const nextLabel = mode === 'mobile' ? 'Laptop View' : 'Mobile View';
        toggleLabel.textContent = nextLabel;
        toggleBtn.setAttribute('aria-pressed', String(isExplicitOverride));
        toggleBtn.setAttribute('aria-label', `Switch to ${nextLabel}`);
      }

      resizeCanvas();
      updateScrollState();
    }

    applyMode(getActiveMode(), savedOverride !== null);

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const current = getActiveMode();
        const next = current === 'mobile' ? 'laptop' : 'mobile';
        savedOverride = next;
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch (err) {}
        applyMode(next, true);
        showToast(next === 'mobile' ? 'Switched to Mobile Version' : 'Switched to Laptop Version');
      });
    }

    window.addEventListener('resize', () => {
      if (savedOverride === null) {
        applyMode(getViewportDefault(), false);
      }
    });
  }

  /**
   * Interactive Features (Reveal, Copy Email, Cursor Glow & Greeting Eyes)
   */
  function initInteractiveFeatures() {
    initOverviewReveal();
    initHeadingTypewriter();

    // Copy Email to Clipboard
    const copyBtn = document.getElementById('btn-copy-email');
    const copyText = document.getElementById('copy-text');
    const emailElem = document.getElementById('email-address');

    if (copyBtn && emailElem) {
      copyBtn.addEventListener('click', () => {
        const email = emailElem.textContent.trim();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(email).then(() => {
            showToast('Email copied to clipboard! ✨');
            if (copyText) copyText.textContent = 'Copied!';
            setTimeout(() => {
              if (copyText) copyText.textContent = 'Copy';
            }, 2500);
          }).catch(() => {
            showToast(`Email: ${email}`);
          });
        } else {
          showToast(`Email: ${email}`);
        }
      });
    }

    // Contact Form Delivery (FormSubmit.co -> supports Vercel & custom domain)
    const contactForm = document.getElementById('contact-form');
    const formToast = document.getElementById('form-toast');
    const submitBtn = document.getElementById('btn-submit');
    const redirectInput = document.getElementById('form-redirect-url');
    const pageUrlInput = document.getElementById('form-page-url');
    const formAction = contactForm ? (contactForm.getAttribute('action') || '') : '';
    const formEndpoint = formAction.replace(/^(https:\/\/formsubmit\.co\/)(?!ajax\/)/i, '$1ajax/');
    const fallbackEmail = emailElem ? emailElem.textContent.trim() : '';

    if (window.location.protocol.startsWith('http')) {
      const currentBaseUrl = window.location.origin + window.location.pathname;
      if (redirectInput) {
        redirectInput.value = `${currentBaseUrl}?status=success#overview`;
      }
      if (pageUrlInput) {
        pageUrlInput.value = window.location.href;
      }
    }

    // Show confirmation only after redirect back from FormSubmit (?status=success)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('status') === 'success') {
      if (formToast) {
        formToast.textContent = 'Thank you! Your message was sent successfully.';
        formToast.className = 'form-toast success';
        formToast.style.display = 'block';
      }
      showToast('Message sent successfully!');
      try {
        window.history.replaceState({}, document.title, window.location.pathname + '#overview');
      } catch (err) {}
    }

    if (contactForm) {
      let isSubmitting = false;
      const FETCH_TIMEOUT_MS = 10000;
      const defaultBtnHTML = submitBtn ? submitBtn.innerHTML : '<span>Send Message &rarr;</span>';

      function resetSubmitState() {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = defaultBtnHTML;
        }
      }

      // Ensure button state is clean if user returns via browser back/forward cache
      window.addEventListener('pageshow', resetSubmitState);

      contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Prevent accidental duplicate submissions while a request is processing
        if (isSubmitting) return;

        const nameInput = document.getElementById('form-name');
        const emailInput = document.getElementById('form-email');
        const messageInput = document.getElementById('form-message');
        const honeyInput = contactForm.querySelector('input[name="_honey"]');
        const subjectInput = contactForm.querySelector('input[name="_subject"]');

        const name = nameInput ? nameInput.value.trim() : '';
        const email = emailInput ? emailInput.value.trim() : '';
        const message = messageInput ? messageInput.value.trim() : '';
        const honey = honeyInput ? honeyInput.value.trim() : '';
        const subject = subjectInput ? subjectInput.value.trim() : 'New Portfolio Message';

        if (honey) return;

        if (!name || !email || !message || !contactForm.checkValidity()) {
          contactForm.reportValidity();
          showToast('Please enter a valid name, email, and message.');
          return;
        }

        isSubmitting = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '<span>Sending...</span>';
        }

        if (formToast) {
          formToast.style.display = 'none';
          formToast.className = 'form-toast';
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

        try {
          if (window.location.protocol === 'file:') {
            throw new Error('FormSubmit requires a live http/https host (Vercel or your custom domain).');
          }

          if (!formEndpoint) {
            throw new Error('Contact form endpoint is not configured.');
          }

          const response = await fetch(formEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            signal: controller ? controller.signal : undefined,
            body: JSON.stringify({
              name,
              email,
              message,
              _replyto: email,
              _subject: subject,
              _template: 'table',
              _captcha: 'false',
              _url: window.location.href
            })
          });

          const rawText = await response.text();
          let result = {};
          try {
            result = rawText ? JSON.parse(rawText) : {};
          } catch (parseErr) {
            result = {};
          }

          const isSuccess = response.ok && (result.success === true || result.success === 'true');
          if (isSuccess) {
            if (formToast) {
              formToast.textContent = `Thank you, ${name}! Your message has been sent.`;
              formToast.className = 'form-toast success';
              formToast.style.display = 'block';
            }
            showToast('Message delivered successfully!');
            contactForm.reset();
            setTimeout(() => {
              if (formToast && formToast.classList.contains('success')) {
                formToast.style.display = 'none';
              }
            }, 8000);
            return;
          }

          const serverMsg = typeof result.message === 'string' ? result.message.trim() : '';
          if (serverMsg && /activat|confirm|verify/i.test(serverMsg)) {
            throw new Error(`${serverMsg} Open your inbox (${fallbackEmail || 'your email'}) to activate FormSubmit, or `);
          }

          throw new Error(serverMsg || `Delivery failed (HTTP ${response.status}). Please try again.`);
        } catch (err) {
          console.error('Contact form submission error:', err);

          let detail = 'Could not send message. ';
          if (err && err.name === 'AbortError') {
            detail = 'Request timed out after 10 seconds. Please check your connection and try again. ';
          } else if (err && (err.name === 'TypeError' || err.message === 'Failed to fetch')) {
            detail = 'Network error or blocked request. Please check your connection or ';
          } else if (err && err.message) {
            detail = `${err.message} `;
          }

          if (formToast) {
            formToast.textContent = '';
            formToast.appendChild(document.createTextNode(detail));
            if (fallbackEmail) {
              const mailLink = document.createElement('a');
              mailLink.href = `mailto:${fallbackEmail}?subject=${encodeURIComponent(`Portfolio Inquiry from ${name}`)}&body=${encodeURIComponent(`From: ${name} (${email})\n\n${message}`)}`;
              mailLink.textContent = 'send directly via email';
              mailLink.style.color = '#FF4FA3';
              mailLink.style.textDecoration = 'underline';
              mailLink.style.fontWeight = '700';
              formToast.appendChild(mailLink);
            }
            formToast.className = 'form-toast error';
            formToast.style.display = 'block';
          }
          showToast(err && err.name === 'AbortError' ? 'Request timed out. Try again.' : 'Message could not be sent.');
        } finally {
          if (timeoutId) {
            clearTimeout(timeoutId);
          }
          // Always reset loading state & button after every submission (success, error, or timeout)
          resetSubmitState();
        }
      });
    }

    // View Mode Toggle (Mobile Version <-> Laptop Version)
    initViewModeSwitcher();

    // Mouse Glow Follower & Greeting Eyes Cursor Tracking
    window.addEventListener('pointermove', (e) => {
      if (cursorGlow) {
        cursorGlow.style.left = `${e.clientX}px`;
        cursorGlow.style.top = `${e.clientY}px`;
      }

      const greetingEyes = document.querySelectorAll('.hello .eye');
      if (greetingEyes.length && (!heroGreeting || !heroGreeting.classList.contains('is-hidden'))) {
        greetingEyes.forEach((eye) => {
          const r = eye.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2);
          const dy = e.clientY - (r.top + r.height / 2);
          const d = Math.hypot(dx, dy) || 1;
          const k = Math.min(d / 60, 1) * 6;
          const sx = eye.classList.contains('flip') ? -1 : 1;
          const iris = eye.querySelector('.iris');
          if (iris) {
            iris.style.transform = `translate(${(sx * dx / d) * k}px, ${(dy / d) * k}px)`;
          }
        });
      }
    }, { passive: true });
  }

  /**
   * Show Toast Notification
   */
  function showToast(message) {
    if (!toastPopup) return;
    toastPopup.textContent = message;
    toastPopup.classList.add('show');
    setTimeout(() => {
      toastPopup.classList.remove('show');
    }, 3200);
  }

  // --- Initialization ---
  window.addEventListener('DOMContentLoaded', () => {
    resizeCanvas();
    initInteractiveFeatures();

    // Start preloading images
    preloadImages().then(() => {
      dismissPreloader();
    });

    // Start RAF rendering loop
    renderLoop();

    // Event Listeners
    window.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', () => {
      resizeCanvas();
      updateScrollState();
    });

    // Initial scroll position sync
    updateScrollState();
  });

})();
