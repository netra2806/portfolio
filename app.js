/**
 * Netraa Ingale Portfolio
 * Scroll-Driven Cinematic Hero Animation & Interactive System
 */

(function () {
  'use strict';

  const navigationEntry = window.performance &&
    window.performance.getEntriesByType('navigation')[0];
  const isReload = navigationEntry && navigationEntry.type === 'reload';
  if (isReload) {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search
      );
    }
  }

  // --- Configuration ---
  const TOTAL_FRAMES = 80;
  const FRAME_PATH_PREFIX = 'frames/frame_';
  const FRAME_EXTENSION = '.jpg';
  const CONTACT_TERMINAL_CONFIG = Object.freeze({
    decodeDurationMs: 1200,
    typingDelayMs: 25,
    glitchMinDelayMs: 3000,
    glitchMaxDelayMs: 5000,
    glitchDurationMs: 200,
    copyGlitchDurationMs: 200,
    copyResetMs: 1500,
    transmitStepMs: 90,
    scrambleCharacters: '#@%&*/\\01'
  });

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

    if (isReload) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      updateScrollState();
    } else if (window.location.hash) {
      requestAnimationFrame(() => {
        const target = document.getElementById(window.location.hash.slice(1));
        if (target) {
          const y = target.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: y, behavior: 'instant' });
          target.classList.add('is-visible');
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
    // Phase 1 (frames 0 to ~16): Centered wide laptop framing, or width-based phone framing.
    // Phase 2 (frames 16 to ~44): Smoothly zooms into full-screen cover.
    // Phase 3 (frames 45 to 79): Full-screen immersion into the eye/pupil, ending in pure black.
    const docEl = document.documentElement;
    const isMobile = docEl.classList.contains('view-mode-mobile') ||
      (!docEl.classList.contains('view-mode-laptop') && window.innerWidth < 768);
    const currentProgressFrame = frameFloat !== undefined ? frameFloat : index;
    const imgW = img.naturalWidth || 1080;
    const imgH = img.naturalHeight || 1080;

    // Phase 1 keeps the portrait artwork contained with comfortable breathing room.
    // Phone view uses 0.90 of width so the initial frame remains prominent.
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
   * Scroll-linked frame rendering
   */
  function renderLoop() {
    if (Math.abs(targetFrame - currentFrame) > 0.003) {
      currentFrame = targetFrame;
      const frameIndex = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)));

      renderFrame(frameIndex, currentFrame);

      if (hudFrameNum) {
        hudFrameNum.textContent = `${String(frameIndex + 1).padStart(2, '0')} / ${TOTAL_FRAMES}`;
      }
    }

    requestAnimationFrame(renderLoop);
  }

  function initPageExperience() {
    const pages = Array.from(document.querySelectorAll('.portfolio-page'));
    const intro = document.getElementById('overview');
    const systemText = document.getElementById('intro-system-text');
    const greetingText = document.getElementById('intro-greeting-text');
    const systemLine = systemText ? systemText.closest('.intro-screen-line') : null;
    const greetingLine = greetingText ? greetingText.closest('.intro-screen-line') : null;
    const aboutPage = document.getElementById('about-card');
    const aboutHeading = document.getElementById('about-heading');
    const aboutHeadingText = document.getElementById('about-heading-text');
    const summaryPage = document.getElementById('summary-card');
    const summaryHeading = document.getElementById('summary-heading');
    const summaryHeadingText = document.getElementById('summary-heading-text');
    let introStarted = false;
    let aboutHeadingStarted = false;
    let summaryHeadingStarted = false;
    let autoAdvanceTimer = null;

    function cancelAutoAdvance() {
      if (autoAdvanceTimer === null) return;
      window.clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
      window.removeEventListener('wheel', cancelAutoAdvance);
      window.removeEventListener('touchstart', cancelAutoAdvance);
      window.removeEventListener('pointerdown', cancelAutoAdvance);
      window.removeEventListener('keydown', cancelAutoAdvance);
    }

    function scheduleAutoAdvance() {
      cancelAutoAdvance();
      autoAdvanceTimer = window.setTimeout(() => {
        autoAdvanceTimer = null;
        window.removeEventListener('wheel', cancelAutoAdvance);
        window.removeEventListener('touchstart', cancelAutoAdvance);
        window.removeEventListener('pointerdown', cancelAutoAdvance);
        window.removeEventListener('keydown', cancelAutoAdvance);
        const aboutPage = document.getElementById('about-card');
        if (aboutPage) {
          const reducedMotion = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          aboutPage.scrollIntoView({
            behavior: reducedMotion ? 'auto' : 'smooth',
            block: 'start'
          });
        }
      }, 1000);
      window.addEventListener('wheel', cancelAutoAdvance, { passive: true });
      window.addEventListener('touchstart', cancelAutoAdvance, { passive: true });
      window.addEventListener('pointerdown', cancelAutoAdvance, { passive: true });
      window.addEventListener('keydown', cancelAutoAdvance);
    }

    function typeLine(target, line, text, delay) {
      if (!target || !line) return Promise.resolve();
      line.classList.add('is-typing', 'has-cursor');

      return new Promise((resolve) => {
        let index = 0;
        function typeNextCharacter() {
          target.textContent = text.slice(0, index + 1);
          index += 1;
          if (index >= text.length) {
            line.classList.remove('is-typing');
            line.classList.add('is-complete');
            resolve();
            return;
          }
          window.setTimeout(typeNextCharacter, delay);
        }
        typeNextCharacter();
      });
    }

    function startIntro() {
      if (introStarted || !systemText || !greetingText) return;
      introStarted = true;

      const reducedMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        systemText.textContent = '> system online';
        greetingText.textContent = "Hey there, I'm Netraa!";
        if (systemLine) systemLine.classList.add('is-complete');
        if (greetingLine) greetingLine.classList.add('is-complete', 'has-cursor');
        scheduleAutoAdvance();
        return;
      }

      typeLine(systemText, systemLine, '> system online', 60)
        .then(() => new Promise((resolve) => window.setTimeout(resolve, 350)))
        .then(() => {
          if (systemLine) systemLine.classList.remove('has-cursor');
          return typeLine(greetingText, greetingLine, "Hey there, I'm Netraa!", 60);
        })
        .then(scheduleAutoAdvance);
    }

    function startSummaryHeading() {
      if (summaryHeadingStarted || !summaryHeading || !summaryHeadingText) return;
      summaryHeadingStarted = true;

      const reducedMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        summaryHeadingText.textContent = 'Engineering & Technical Focus';
        summaryHeading.classList.add('has-cursor');
        return;
      }

      typeLine(summaryHeadingText, summaryHeading, 'Engineering & Technical Focus', 60);
    }

    function renderAboutHeadingHighlight() {
      if (!aboutHeadingText) return;
      const creative = document.createElement('span');
      creative.className = 'editorial-italic';
      creative.textContent = 'Creative';
      aboutHeadingText.replaceChildren(
        document.createTextNode('Personality & '),
        creative,
        document.createTextNode(' Side')
      );
    }

    function startAboutHeading() {
      if (aboutHeadingStarted || !aboutHeading || !aboutHeadingText) return;
      aboutHeadingStarted = true;

      const reducedMotion = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        aboutHeadingText.textContent = 'Personality & Creative Side';
        renderAboutHeadingHighlight();
        aboutHeading.classList.add('is-complete', 'has-cursor');
        return;
      }

      typeLine(aboutHeadingText, aboutHeading, 'Personality & Creative Side', 60)
        .then(renderAboutHeadingHighlight);
    }

    if (!pages.length) return;

    if (!('IntersectionObserver' in window)) {
      function updateVisiblePage() {
        let activePage = pages[0];
        let activeRatio = 0;

        pages.forEach((page) => {
          const rect = page.getBoundingClientRect();
          const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
          const ratio = visibleHeight / Math.max(1, Math.min(rect.height, window.innerHeight));
          if (ratio >= 0.3) page.classList.add('is-visible');
          if (ratio > activeRatio) {
            activePage = page;
            activeRatio = ratio;
          }
          if (page === intro && ratio >= 0.4) startIntro();
          if (page === aboutPage && ratio >= 0.3) startAboutHeading();
          if (page === summaryPage && ratio >= 0.3) startSummaryHeading();
        });

        const isContentPage = activePage !== intro && activeRatio >= 0.3;
        document.body.classList.toggle('content-active', isContentPage);
        document.body.classList.toggle('terminal-active', isContentPage);
      }

      window.addEventListener('scroll', updateVisiblePage, { passive: true });
      window.addEventListener('resize', updateVisiblePage);
      updateVisiblePage();
      return;
    }

    const visibility = new Map(pages.map((page) => [page, 0]));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visibility.set(entry.target, entry.intersectionRatio);
        if (entry.intersectionRatio >= 0.3) {
          entry.target.classList.add('is-visible');
        }
        if (entry.target === summaryPage && entry.intersectionRatio >= 0.3) {
          startSummaryHeading();
        }
        if (entry.target === aboutPage && entry.intersectionRatio >= 0.3) {
          startAboutHeading();
        }
      });

      const activePage = pages.reduce((best, page) =>
        visibility.get(page) > visibility.get(best) ? page : best
      , pages[0]);
      const isContentPage = activePage !== intro && visibility.get(activePage) >= 0.3;
      document.body.classList.toggle('content-active', isContentPage);
      document.body.classList.toggle('terminal-active', isContentPage);

      if (intro && visibility.get(intro) >= 0.4) {
        startIntro();
      }
    }, { threshold: [0, 0.3, 0.4, 0.65] });

    pages.forEach((page) => observer.observe(page));
  }

  function initResponsiveLayout() {
    const docEl = document.documentElement;
    const STORAGE_KEY = 'netraa_view_mode';

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {}

    function updateResponsiveLayout() {
      docEl.classList.remove('view-mode-mobile', 'view-mode-laptop');
      resizeCanvas();
      updateScrollState();
    }

    updateResponsiveLayout();
    window.addEventListener('resize', updateResponsiveLayout);
  }

  // Section 04 terminal effects: decode, type, glitch, HUD clock, and form status.
  function initContactTerminalEffects() {
    const contactPage = document.querySelector('.contact-page');
    if (!contactPage) return null;

    const heading = document.getElementById('contact-heading');
    const headingPrefix = document.getElementById('contact-heading-scramble-prefix');
    const headingWord = document.getElementById('contact-heading-scramble-word');
    const glitchWord = heading
      ? heading.querySelector('.contact-heading-real .gradient-text')
      : null;
    const typedLines = contactPage.querySelectorAll('.contact-typed-line');
    const statusOutput = document.getElementById('contact-status-output');
    const statusAccessible = document.getElementById('contact-status-accessible');
    const contactForm = document.getElementById('contact-form');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let hasStarted = false;
    let isVisible = false;
    let isSending = false;
    let statusRevision = 0;
    let glitchTimer = null;
    let glitchEndTimer = null;

    const wait = (duration) => new Promise((resolve) => window.setTimeout(resolve, duration));

    function publishStatus(text) {
      if (statusAccessible) statusAccessible.textContent = text;
    }

    function setStatus(text) {
      if (!statusOutput || isSending) return;
      statusRevision += 1;
      statusOutput.textContent = text;
      publishStatus(text);
    }

    async function typeStatus(text, revision) {
      if (!statusOutput || revision !== statusRevision) return;
      if (prefersReducedMotion) {
        statusOutput.textContent = text;
        publishStatus(text);
        return;
      }

      statusOutput.textContent = '';
      for (let index = 0; index < text.length; index += 1) {
        if (revision !== statusRevision) return;
        statusOutput.textContent = text.slice(0, index + 1);
        await wait(CONTACT_TERMINAL_CONFIG.typingDelayMs);
      }
      if (revision === statusRevision) publishStatus(text);
    }

    async function startSendSequence() {
      isSending = true;
      const revision = ++statusRevision;

      if (prefersReducedMotion) {
        const progress = `> transmitting ${'▓'.repeat(6)}`;
        if (statusOutput) statusOutput.textContent = progress;
        publishStatus(progress);
        return revision;
      }

      await typeStatus('> encrypting...', revision);
      await wait(180);
      if (revision !== statusRevision) return revision;

      const prefix = '> transmitting ';
      await typeStatus(prefix, revision);
      for (let filled = 1; filled <= 6; filled += 1) {
        if (revision !== statusRevision) return revision;
        const bar = `${'▓'.repeat(filled)}${'░'.repeat(6 - filled)}`;
        if (statusOutput) statusOutput.textContent = `${prefix}${bar}`;
        await wait(CONTACT_TERMINAL_CONFIG.transmitStepMs);
      }
      if (revision === statusRevision) publishStatus(`${prefix}${'▓'.repeat(6)}`);
      return revision;
    }

    async function finishSendSequence(revision, message) {
      if (revision === statusRevision) await typeStatus(message, revision);
    }

    function endSendSequence(revision) {
      if (revision === statusRevision) isSending = false;
    }

    function typeReservedLine(line, keepCursor) {
      const reserve = line.querySelector('.contact-typed-reserve');
      const output = line.querySelector('.contact-typed-output');
      if (!reserve || !output || prefersReducedMotion) return Promise.resolve();

      const text = reserve.textContent;
      output.textContent = '';
      line.classList.remove('is-typed', 'has-cursor');
      line.classList.add('is-typing');

      return (async () => {
        for (const character of text) {
          output.textContent += character;
          await wait(CONTACT_TERMINAL_CONFIG.typingDelayMs);
        }
        line.classList.remove('is-typing');
        line.classList.add('is-typed');
        if (keepCursor) line.classList.add('has-cursor');
      })();
    }

    function renderScrambledPart(text, offset, revealedCount) {
      return Array.from(text, (character, index) => {
        if (character === ' ' || offset + index < revealedCount) return character;
        const chars = CONTACT_TERMINAL_CONFIG.scrambleCharacters;
        return chars[Math.floor(Math.random() * chars.length)];
      }).join('');
    }

    function decodeHeading() {
      if (!heading || !headingPrefix || !headingWord || prefersReducedMotion) return;

      const prefixText = "Let's Build Something ";
      const wordText = 'Meaningful';
      const totalCharacters = prefixText.length + wordText.length;
      const startTime = performance.now();
      heading.classList.add('is-decoding');

      function update(now) {
        const progress = Math.min(1, (now - startTime) / CONTACT_TERMINAL_CONFIG.decodeDurationMs);
        const revealedCount = Math.floor(progress * totalCharacters);
        headingPrefix.textContent = renderScrambledPart(prefixText, 0, revealedCount);
        headingWord.textContent = renderScrambledPart(wordText, prefixText.length, revealedCount);

        if (progress < 1) {
          window.requestAnimationFrame(update);
        } else {
          heading.classList.remove('is-decoding');
          headingPrefix.textContent = '';
          headingWord.textContent = '';
        }
      }

      window.requestAnimationFrame(update);
    }

    function stopGlitch() {
      if (glitchTimer !== null) window.clearTimeout(glitchTimer);
      if (glitchEndTimer !== null) window.clearTimeout(glitchEndTimer);
      glitchTimer = null;
      glitchEndTimer = null;
      if (glitchWord) glitchWord.classList.remove('is-glitching');
    }

    function scheduleGlitch() {
      if (!isVisible || prefersReducedMotion || !glitchWord || glitchTimer !== null) return;
      const delayRange = CONTACT_TERMINAL_CONFIG.glitchMaxDelayMs -
        CONTACT_TERMINAL_CONFIG.glitchMinDelayMs;
      const delay = CONTACT_TERMINAL_CONFIG.glitchMinDelayMs +
        Math.random() * delayRange;

      glitchTimer = window.setTimeout(() => {
        glitchTimer = null;
        if (!isVisible) return;
        glitchWord.classList.add('is-glitching');
        glitchEndTimer = window.setTimeout(() => {
          glitchWord.classList.remove('is-glitching');
          glitchEndTimer = null;
          scheduleGlitch();
        }, CONTACT_TERMINAL_CONFIG.glitchDurationMs);
      }, delay);
    }

    function startEffects() {
      if (hasStarted) return;
      hasStarted = true;
      decodeHeading();
      if (typedLines.length > 0) {
        void (async () => {
          await typeReservedLine(typedLines[0], false);
          if (typedLines[1]) await typeReservedLine(typedLines[1], true);
        })();
      }
    }

    if ('IntersectionObserver' in window) {
      const contactObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const nowVisible = entry.isIntersecting && entry.intersectionRatio >= 0.3;
          if (nowVisible && !isVisible) {
            isVisible = true;
            startEffects();
            scheduleGlitch();
          } else if (!nowVisible && isVisible) {
            isVisible = false;
            stopGlitch();
          }
        });
      }, { threshold: [0, 0.3] });
      contactObserver.observe(contactPage);
    } else {
      isVisible = true;
      startEffects();
      scheduleGlitch();
    }

    if (contactForm) {
      const editableFieldSelector = 'input:not([type="hidden"]), textarea';
      contactForm.addEventListener('focusin', (event) => {
        if (event.target instanceof HTMLElement && event.target.matches(editableFieldSelector)) {
          setStatus('> awaiting input_');
        }
      });
      contactForm.addEventListener('focusout', (event) => {
        if (event.relatedTarget instanceof HTMLElement &&
            event.relatedTarget.matches(editableFieldSelector)) return;
        setStatus('> SYS.READY_');
      });
    }

    return {
      prefersReducedMotion,
      setStatus,
      startSendSequence,
      finishSendSequence,
      endSendSequence
    };
  }

  /**
   * Interactive Features (Reveal, Copy Email, Cursor Glow & Greeting Eyes)
   */
  function initInteractiveFeatures() {
    initPageExperience();
    const contactTerminal = initContactTerminalEffects();

    // Copy Email to Clipboard
    const copyBtn = document.getElementById('btn-copy-email');
    const copyText = document.getElementById('copy-text');
    const emailElem = document.getElementById('email-address');

    if (copyBtn && emailElem) {
      let copyResetTimer = null;
      let copyGlitchTimer = null;
      const defaultCopyAriaLabel = copyBtn.getAttribute('aria-label') || 'Copy email address';

      function fallbackCopy(text) {
        const temporaryInput = document.createElement('textarea');
        temporaryInput.value = text;
        temporaryInput.setAttribute('readonly', '');
        temporaryInput.style.position = 'fixed';
        temporaryInput.style.opacity = '0';
        document.body.appendChild(temporaryInput);
        temporaryInput.select();
        const copied = document.execCommand('copy');
        temporaryInput.remove();
        if (!copied) throw new Error('Clipboard access is unavailable.');
      }

      async function copyEmail(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try {
            await navigator.clipboard.writeText(text);
            return;
          } catch {
            fallbackCopy(text);
            return;
          }
        }
        fallbackCopy(text);
      }

      function scrambleCopyFeedback() {
        if (!copyText) return;
        const finalText = 'COPIED ✓';
        if (!contactTerminal || contactTerminal.prefersReducedMotion) {
          copyText.textContent = finalText;
          return;
        }

        const chars = CONTACT_TERMINAL_CONFIG.scrambleCharacters;
        const startedAt = performance.now();
        const render = (now) => {
          const progress = Math.min(1, (now - startedAt) /
            CONTACT_TERMINAL_CONFIG.copyGlitchDurationMs);
          const resolved = Math.floor(progress * finalText.length);
          copyText.textContent = Array.from(finalText, (character, index) => {
            if (character === ' ' || index < resolved) return character;
            return chars[Math.floor(Math.random() * chars.length)];
          }).join('');
          if (progress < 1) {
            window.requestAnimationFrame(render);
          } else {
            copyText.textContent = finalText;
          }
        };
        copyBtn.classList.add('is-copy-glitch');
        window.requestAnimationFrame(render);
        copyGlitchTimer = window.setTimeout(() => {
          copyBtn.classList.remove('is-copy-glitch');
        }, CONTACT_TERMINAL_CONFIG.copyGlitchDurationMs);
      }

      copyBtn.addEventListener('click', async () => {
        const email = emailElem.textContent.trim();
        try {
          await copyEmail(email);
          showToast('Email copied to clipboard!');
          copyBtn.setAttribute('aria-label', 'Email copied to clipboard');
          if (copyResetTimer !== null) window.clearTimeout(copyResetTimer);
          if (copyGlitchTimer !== null) window.clearTimeout(copyGlitchTimer);
          scrambleCopyFeedback();
          copyResetTimer = window.setTimeout(() => {
            if (copyText) copyText.textContent = 'Copy';
            copyBtn.classList.remove('is-copy-glitch');
            copyBtn.setAttribute('aria-label', defaultCopyAriaLabel);
          }, CONTACT_TERMINAL_CONFIG.copyResetMs);
        } catch (err) {
          console.error('Email copy failed:', err);
          showToast(`Could not copy email. ${email}`);
          if (contactTerminal) contactTerminal.setStatus('> copy failed_');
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
      if (contactTerminal) contactTerminal.setStatus('> sent ✓');
      showToast('Message sent successfully!');
      try {
        window.history.replaceState({}, document.title, window.location.pathname + '#overview');
      } catch (err) {}
    }

    if (contactForm) {
      let isSubmitting = false;
      const FETCH_TIMEOUT_MS = 180000;
<<<<<<< HEAD
      const defaultBtnHTML = submitBtn ? submitBtn.innerHTML : '<span>Send Message &rarr;</span>';
=======
      const defaultBtnHTML = submitBtn ? submitBtn.innerHTML : '<span>Send</span>';
>>>>>>> 58daa68 (Updated portfolio)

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
          submitBtn.innerHTML = '<span>Send</span>';
        }

        if (formToast) {
          formToast.style.display = 'none';
          formToast.className = 'form-toast';
        }

        let terminalSequence = null;
        const sequencePromise = contactTerminal
          ? contactTerminal.startSendSequence()
          : null;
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
            if (sequencePromise) {
              terminalSequence = await sequencePromise;
              await contactTerminal.finishSendSequence(terminalSequence, '> sent ✓');
            }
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
          if (sequencePromise) {
            terminalSequence = await sequencePromise;
            await contactTerminal.finishSendSequence(terminalSequence, '> transmission failed');
          }

          let detail = 'Could not send message. ';
          if (err && err.name === 'AbortError') {
            detail = 'We could not confirm delivery after 3 minutes. Your message may still arrive; please check your inbox before trying again. ';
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
          showToast(err && err.name === 'AbortError' ? 'Delivery unconfirmed. Check your inbox before retrying.' : 'Message could not be sent.');
        } finally {
          if (timeoutId) {
            clearTimeout(timeoutId);
          }
          if (contactTerminal && terminalSequence !== null) {
            contactTerminal.endSendSequence(terminalSequence);
          }
          // Always reset loading state & button after every submission (success, error, or timeout)
          resetSubmitState();
        }
      });
    }

    // View Mode Toggle (Mobile Version <-> Laptop Version)
    initResponsiveLayout();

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
