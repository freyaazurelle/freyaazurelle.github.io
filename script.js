(() => {
  const tabList = document.querySelector('.tabs');
  const tabIndicator = document.querySelector('.tab-indicator');
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));
  const main = document.querySelector('main');

  if (!tabs.length) return;

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const bounceAnims = new WeakMap();

  function bounceElement(
    el,
    {
      squashX = 1.045,
      squashY = 0.94,
      stretchX = 0.985,
      stretchY = 1.025,
      duration = 440,
    } = {}
  ) {
    if (!el || prefersReducedMotion()) return;
    const existing = bounceAnims.get(el);
    if (existing) {
      existing.cancel();
    }

    const anim = el.animate(
      [
        { transform: 'scale(1, 1)', offset: 0, easing: 'cubic-bezier(0.25, 0.8, 0.4, 1)' },
        {
          transform: `scale(${squashX}, ${squashY})`,
          offset: 0.28,
          easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
        },
        {
          transform: `scale(${stretchX}, ${stretchY})`,
          offset: 0.64,
          easing: 'cubic-bezier(0.35, 0, 0.45, 1)',
        },
        { transform: 'scale(1, 1)', offset: 1 },
      ],
      { duration }
    );

    bounceAnims.set(el, anim);
    anim.onfinish = () => {
      if (bounceAnims.get(el) === anim) {
        bounceAnims.delete(el);
      }
    };
  }

  let activeTransitionHandler = null;
  let activeIndicatorAnim = null;
  let currentActiveTab = null;

  function clearHeightTransition() {
    if (!main) return;
    if (activeTransitionHandler) {
      main.removeEventListener('transitionend', activeTransitionHandler);
      activeTransitionHandler = null;
    }
    main.style.height = '';
    main.style.overflow = '';
    main.style.transition = '';
  }

  function moveTabIndicator(targetTab, animate) {
    if (!tabList || !tabIndicator || !targetTab) return;

    const listRect = tabList.getBoundingClientRect();
    const targetRect = targetTab.getBoundingClientRect();
    const toLeft = targetRect.left - listRect.left;
    const toTop = targetRect.top - listRect.top;
    const toWidth = targetRect.width;
    const toHeight = targetRect.height;

    const isInitialized = tabList.classList.contains('has-indicator');
    let fromLeft = toLeft;
    let fromWidth = toWidth;

    if (isInitialized) {
      const currentRect = tabIndicator.getBoundingClientRect();
      fromLeft = currentRect.left - listRect.left;
      fromWidth = currentRect.width;
    }

    if (activeIndicatorAnim) {
      activeIndicatorAnim.cancel();
      activeIndicatorAnim = null;
    }

    tabIndicator.style.top = `${toTop}px`;
    tabIndicator.style.height = `${toHeight}px`;
    tabIndicator.style.width = `${toWidth}px`;
    tabIndicator.style.transform = `translateX(${toLeft}px) scaleY(1)`;
    tabList.classList.add('has-indicator');

    const distance = Math.abs(toLeft - fromLeft);
    if (!animate || !isInitialized || distance < 1 || prefersReducedMotion()) {
      return;
    }

    const movingRight = toLeft > fromLeft;
    const fromRight = fromLeft + fromWidth;
    const toRight = toLeft + toWidth;

    // Stretch horizontally across the jump while squashing vertically
    let stretchLeft;
    let stretchRight;
    if (movingRight) {
      stretchLeft = fromLeft + (toLeft - fromLeft) * 0.22;
      stretchRight = fromRight + (toRight - fromRight) * 0.94;
    } else {
      stretchLeft = fromLeft + (toLeft - fromLeft) * 0.94;
      stretchRight = fromRight + (toRight - fromRight) * 0.22;
    }
    const stretchWidth = Math.max(toWidth, stretchRight - stretchLeft);

    // Subtle landing squash & vertical rebound
    const landWidth = toWidth * 0.94;
    const landShift = movingRight ? toWidth - landWidth : 0;
    const landLeft = toLeft + landShift;

    const duration = Math.min(430, 320 + distance * 0.35);

    activeIndicatorAnim = tabIndicator.animate(
      [
        {
          transform: `translateX(${fromLeft}px) scaleY(1)`,
          width: `${fromWidth}px`,
          offset: 0,
        },
        {
          transform: `translateX(${stretchLeft}px) scaleY(0.83)`,
          width: `${stretchWidth}px`,
          offset: 0.38,
        },
        {
          transform: `translateX(${landLeft}px) scaleY(1.07)`,
          width: `${landWidth}px`,
          offset: 0.76,
        },
        {
          transform: `translateX(${toLeft}px) scaleY(1)`,
          width: `${toWidth}px`,
          offset: 1,
        },
      ],
      {
        duration,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }
    );

    activeIndicatorAnim.onfinish = () => {
      activeIndicatorAnim = null;
    };
  }

  function activateTab(
    tabName,
    { updateHash = true, focus = false, animate = true } = {}
  ) {
    const targetTab = tabs.find((tab) => tab.dataset.tab === tabName) || tabs[0];
    const targetPanelId = targetTab.getAttribute('aria-controls');
    const targetPanel = panels.find((panel) => panel.id === targetPanelId);
    const shouldAnimate = animate && main && targetPanel && !prefersReducedMotion();

    let startHeight = null;
    if (shouldAnimate) {
      startHeight = main.getBoundingClientRect().height;
      if (activeTransitionHandler) {
        main.removeEventListener('transitionend', activeTransitionHandler);
        activeTransitionHandler = null;
      }
      main.style.transition = 'none';
      main.style.height = `${startHeight}px`;
      main.style.overflow = 'hidden';
    } else {
      clearHeightTransition();
    }

    tabs.forEach((tab) => {
      const isSelected = tab === targetTab;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
    });

    currentActiveTab = targetTab;
    moveTabIndicator(targetTab, animate);

    panels.forEach((panel) => {
      panel.hidden = panel.id !== targetPanelId;
    });

    if (shouldAnimate) {
      const targetHeight = targetPanel.getBoundingClientRect().height;

      if (Math.abs(targetHeight - startHeight) < 0.5) {
        clearHeightTransition();
      } else {
        void main.offsetHeight;
        main.style.transition = '';
        main.style.height = `${targetHeight}px`;

        activeTransitionHandler = (event) => {
          if (event.target === main && event.propertyName === 'height') {
            clearHeightTransition();
          }
        };
        main.addEventListener('transitionend', activeTransitionHandler);
      }
    }

    if (focus) {
      targetTab.focus();
    }

    if (updateHash) {
      const nextHash = `#${targetTab.dataset.tab}`;
      if (window.location.hash !== nextHash) {
        history.pushState(null, '', nextHash);
      }
    }
  }

  function getTabFromHash() {
    const hash = window.location.hash.replace(/^#/, '').toLowerCase();
    return tabs.some((tab) => tab.dataset.tab === hash) ? hash : tabs[0].dataset.tab;
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      activateTab(tab.dataset.tab);
    });

    tab.addEventListener('keydown', (event) => {
      let nextIndex = null;

      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabs.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        activateTab(tabs[nextIndex].dataset.tab, { focus: true });
      }
    });
  });

  window.addEventListener('resize', () => {
    if (currentActiveTab) {
      moveTabIndicator(currentActiveTab, false);
    }
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (currentActiveTab) {
        moveTabIndicator(currentActiveTab, false);
      }
    });
  }

  const container = document.querySelector('.container');
  const posts = Array.from(document.querySelectorAll('.blog-post'));
  let activeScrollCleanup = null;

  function cancelPendingPostScroll() {
    if (activeScrollCleanup) {
      activeScrollCleanup();
      activeScrollCleanup = null;
    }
  }

  function getPostScrollTarget(post) {
    const toggle = post.querySelector('.post-toggle');
    if (!container || !toggle) return null;

    const viewportH = window.innerHeight;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - viewportH);
    if (maxScroll <= 0) return 0;

    const containerRect = container.getBoundingClientRect();
    const postRect = post.getBoundingClientRect();
    const toggleRect = toggle.getBoundingClientRect();

    const containerCenterY =
      containerRect.top + window.scrollY + containerRect.height / 2 - viewportH / 2;
    const postCenterY =
      postRect.top + window.scrollY + postRect.height / 2 - viewportH / 2;

    const topPadding = window.innerWidth <= 1040 ? 72 : 28;
    const titleTop = toggleRect.top + window.scrollY;
    const maxYForTitle = titleTop - topPadding;

    // Center the main frame; if the opened post extends past the viewport bottom,
    // center the post instead while keeping its title visible.
    let targetY = containerCenterY;
    const postBottomAtContainerCenter = postRect.bottom + window.scrollY - targetY;
    if (postBottomAtContainerCenter > viewportH - 24) {
      targetY = postCenterY;
    }

    targetY = Math.min(targetY, maxYForTitle);
    return Math.max(0, Math.min(maxScroll, targetY));
  }

  function animatePostScroll(post) {
    cancelPendingPostScroll();

    if (prefersReducedMotion()) {
      const targetY = getPostScrollTarget(post);
      if (targetY !== null) {
        window.scrollTo(0, targetY);
      }
      return;
    }

    const startY = window.scrollY;
    const duration = 320;
    let startTime = null;
    let rafId = null;

    const stopOnUserInput = () => cancelPendingPostScroll();
    window.addEventListener('wheel', stopOnUserInput, { passive: true });
    window.addEventListener('touchstart', stopOnUserInput, { passive: true });

    const cleanup = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('wheel', stopOnUserInput);
      window.removeEventListener('touchstart', stopOnUserInput);
    };
    activeScrollCleanup = cleanup;

    const step = (now) => {
      if (!post.classList.contains('is-open')) {
        cancelPendingPostScroll();
        return;
      }

      if (startTime === null) {
        startTime = now;
      }

      const progress = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - progress, 3);
      const desiredY = getPostScrollTarget(post);

      if (desiredY !== null) {
        const nextY = startY + (desiredY - startY) * ease;
        window.scrollTo(0, nextY);
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        cancelPendingPostScroll();
      }
    };

    rafId = requestAnimationFrame(step);
  }

  function setPostOpen(post, isOpen) {
    const toggle = post.querySelector('.post-toggle');
    const body = post.querySelector('.post-body');
    if (!toggle || !body) return;

    cancelPendingPostScroll();
    clearHeightTransition();
    post.classList.toggle('is-open', isOpen);
    post.classList.toggle('just-closed', !isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    body.inert = !isOpen;

    if (isOpen) {
      animatePostScroll(post);
    }
  }

  posts.forEach((post) => {
    const toggle = post.querySelector('.post-toggle');
    const body = post.querySelector('.post-body');
    if (!toggle || !body) return;

    body.inert = !post.classList.contains('is-open');

    toggle.addEventListener('click', () => {
      setPostOpen(post, !post.classList.contains('is-open'));
    });

    toggle.addEventListener('mouseleave', () => {
      post.classList.remove('just-closed');
    });
  });

  // Profile picture lightbox with unified FLIP spring open + ease-out close
  const avatarTrigger = document.getElementById('avatar-trigger');
  const avatarImg = avatarTrigger ? avatarTrigger.querySelector('.profile-avatar') : null;
  const avatarLightbox = document.getElementById('avatar-lightbox');
  const avatarBackdrop = document.getElementById('avatar-lightbox-backdrop');
  const avatarCard = document.getElementById('avatar-lightbox-card');
  const avatarClose = document.getElementById('avatar-lightbox-close');

  let closeAvatarLightbox = () => {};

  if (
    avatarTrigger &&
    avatarImg &&
    avatarLightbox &&
    avatarBackdrop &&
    avatarCard &&
    avatarClose
  ) {
    let lightboxOpen = false;
    let lightboxAnim = null;

    function getNumericRadius(el, fallback) {
      const value = parseFloat(getComputedStyle(el).borderTopLeftRadius);
      return Number.isFinite(value) ? value : fallback;
    }

    function cancelLightboxAnim() {
      if (lightboxAnim) {
        lightboxAnim.onfinish = null;
        lightboxAnim.cancel();
        lightboxAnim = null;
      }
    }

    function finishCloseLightbox(restoreFocus) {
      cancelLightboxAnim();
      avatarLightbox.hidden = true;
      avatarLightbox.classList.remove('is-backdrop-visible', 'is-close-visible');
      avatarTrigger.classList.remove('is-expanded');
      if (restoreFocus && !avatarTrigger.closest('[hidden]')) {
        avatarTrigger.focus({ preventScroll: true });
      }
    }

    function openAvatarLightbox() {
      if (lightboxOpen) return;
      lightboxOpen = true;
      cancelLightboxAnim();

      const fromRect = avatarImg.getBoundingClientRect();
      const fromRadius = getNumericRadius(avatarImg, 13.5);

      avatarLightbox.classList.remove('is-backdrop-visible', 'is-close-visible');
      avatarLightbox.hidden = false;
      avatarTrigger.classList.add('is-expanded');

      const toRect = avatarCard.getBoundingClientRect();
      const toRadius = getNumericRadius(avatarCard, 36);

      if (prefersReducedMotion() || fromRect.width <= 0 || toRect.width <= 0) {
        avatarLightbox.classList.add('is-backdrop-visible', 'is-close-visible');
        avatarClose.focus({ preventScroll: true });
        return;
      }

      const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
      const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
      const scale = fromRect.width / toRect.width;
      const startRadius = fromRadius / scale;

      void avatarLightbox.offsetHeight;
      avatarLightbox.classList.add('is-backdrop-visible');

      const anim = avatarCard.animate(
        [
          {
            transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
            borderRadius: `${startRadius}px`,
          },
          {
            transform: 'translate(0px, 0px) scale(1)',
            borderRadius: `${toRadius}px`,
          },
        ],
        {
          duration: 440,
          easing: 'cubic-bezier(0.18, 1.32, 0.34, 1)',
        }
      );

      lightboxAnim = anim;
      anim.onfinish = () => {
        if (lightboxAnim !== anim) return;
        lightboxAnim = null;
        if (lightboxOpen) {
          avatarLightbox.classList.add('is-close-visible');
          avatarClose.focus({ preventScroll: true });
        }
      };
    }

    closeAvatarLightbox = ({ restoreFocus = true } = {}) => {
      if (!lightboxOpen) return;
      lightboxOpen = false;

      const liveRect = avatarCard.getBoundingClientRect();
      const liveRadius = getNumericRadius(avatarCard, 36);
      cancelLightboxAnim();

      avatarLightbox.classList.remove('is-close-visible', 'is-backdrop-visible');

      const baseRect = avatarCard.getBoundingClientRect();
      const targetRect = avatarImg.getBoundingClientRect();
      const targetRadius = getNumericRadius(avatarImg, 13.5);

      if (prefersReducedMotion() || targetRect.width <= 0 || baseRect.width <= 0) {
        finishCloseLightbox(restoreFocus);
        return;
      }

      const startDx =
        liveRect.left + liveRect.width / 2 - (baseRect.left + baseRect.width / 2);
      const startDy =
        liveRect.top + liveRect.height / 2 - (baseRect.top + baseRect.height / 2);
      const startScale = liveRect.width / baseRect.width;

      const endDx =
        targetRect.left + targetRect.width / 2 - (baseRect.left + baseRect.width / 2);
      const endDy =
        targetRect.top + targetRect.height / 2 - (baseRect.top + baseRect.height / 2);
      const endScale = targetRect.width / baseRect.width;
      const endRadius = targetRadius / endScale;

      const anim = avatarCard.animate(
        [
          {
            transform: `translate(${startDx}px, ${startDy}px) scale(${startScale})`,
            borderRadius: `${liveRadius}px`,
          },
          {
            transform: `translate(${endDx}px, ${endDy}px) scale(${endScale})`,
            borderRadius: `${endRadius}px`,
          },
        ],
        {
          duration: 340,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }
      );

      lightboxAnim = anim;
      anim.onfinish = () => {
        if (lightboxAnim !== anim) return;
        finishCloseLightbox(restoreFocus);
      };
    };

    avatarTrigger.addEventListener('click', () => {
      openAvatarLightbox();
    });

    avatarClose.addEventListener('click', () => {
      closeAvatarLightbox({ restoreFocus: true });
    });

    avatarBackdrop.addEventListener('click', () => {
      closeAvatarLightbox({ restoreFocus: false });
    });

    document.addEventListener('keydown', (event) => {
      if (!lightboxOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAvatarLightbox({ restoreFocus: true });
      } else if (event.key === 'Tab') {
        event.preventDefault();
        avatarClose.focus({ preventScroll: true });
      }
    });
  }

  const syncFromUrl = (animate) => {
    closeAvatarLightbox({ restoreFocus: false });
    activateTab(getTabFromHash(), { updateHash: false, animate });
  };

  window.addEventListener('hashchange', () => syncFromUrl(true));
  window.addEventListener('popstate', () => syncFromUrl(true));

  syncFromUrl(false);

  // Background terracotta gas-lamp metaballs (compact-support Wyvill kernel)
  const lampLayer = document.getElementById('lamp-layer');
  const lampCanvas = document.getElementById('lamp-bg');
  const lampToggle = document.getElementById('lamp-toggle');

  if (lampLayer && lampCanvas && lampToggle) {
    const ctx = lampCanvas.getContext('2d');
    const STORAGE_KEY = 'lamp-enabled';

    function parseHexColor(hex, fallback) {
      const clean = hex.trim().replace(/^#/, '');
      if (clean.length === 3) {
        return [
          parseInt(clean[0] + clean[0], 16),
          parseInt(clean[1] + clean[1], 16),
          parseInt(clean[2] + clean[2], 16),
        ];
      }
      if (clean.length === 6) {
        return [
          parseInt(clean.slice(0, 2), 16),
          parseInt(clean.slice(2, 4), 16),
          parseInt(clean.slice(4, 6), 16),
        ];
      }
      return fallback;
    }

    const rootStyles = getComputedStyle(document.documentElement);
    const [baseR, baseG, baseB] = parseHexColor(
      rootStyles.getPropertyValue('--accent'),
      [209, 109, 82]
    );
    const [lightR, lightG, lightB] = parseHexColor(
      rootStyles.getPropertyValue('--accent-light'),
      [240, 181, 153]
    );

    let width = 0;
    let height = 0;
    let imageData = null;
    let data = null;
    let rafId = null;
    let lastTime = 0;
    let elapsed = 0;
    let lampFadeTimer = null;

    const INFLUENCE_MULT = 2.5;

    const risingSpecs = [
      { x: 0.08, y: 0.85, r: 0.125, speed: 0.028, amp: 0.035, freq: 0.28, phase: 0.2 },
      { x: 0.16, y: 0.35, r: 0.095, speed: 0.038, amp: 0.04, freq: 0.34, phase: 1.7 },
      { x: 0.26, y: 0.65, r: 0.145, speed: 0.022, amp: 0.03, freq: 0.22, phase: 3.1 },
      { x: 0.42, y: 0.18, r: 0.105, speed: 0.034, amp: 0.045, freq: 0.26, phase: 4.5 },
      { x: 0.58, y: 0.78, r: 0.135, speed: 0.025, amp: 0.04, freq: 0.24, phase: 2.3 },
      { x: 0.74, y: 0.45, r: 0.115, speed: 0.031, amp: 0.035, freq: 0.3, phase: 5.2 },
      { x: 0.86, y: 0.92, r: 0.14, speed: 0.024, amp: 0.03, freq: 0.21, phase: 0.9 },
      { x: 0.93, y: 0.22, r: 0.09, speed: 0.041, amp: 0.035, freq: 0.36, phase: 3.9 },
    ];

    const baseSpecs = [
      { x: 0.15, r: 0.17, bob: 0.03, freq: 0.25, phase: 0.4 },
      { x: 0.5, r: 0.19, bob: 0.025, freq: 0.2, phase: 2.1 },
      { x: 0.85, r: 0.17, bob: 0.03, freq: 0.23, phase: 4.2 },
    ];

    const totalBlobs = risingSpecs.length + baseSpecs.length;
    const bx = new Float32Array(totalBlobs);
    const by = new Float32Array(totalBlobs);
    const bR = new Float32Array(totalBlobs);
    const bR2 = new Float32Array(totalBlobs);
    const bInvR2 = new Float32Array(totalBlobs);
    const rowIndices = new Int32Array(totalBlobs);
    const rowDy2 = new Float32Array(totalBlobs);

    function resizeLamp() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(0.28, 320 / Math.max(vw, vh, 1));
      width = Math.max(1, Math.round(vw * scale));
      height = Math.max(1, Math.round(vh * scale));
      lampCanvas.width = width;
      lampCanvas.height = height;

      imageData = ctx.createImageData(width, height);
      data = imageData.data;

      // Vertical gradient: regular terracotta at the bottom to lighter terracotta at the top
      const denom = Math.max(1, height - 1);
      for (let y = 0; y < height; y++) {
        const t = 1 - y / denom;
        const r = Math.round(baseR + (lightR - baseR) * t);
        const g = Math.round(baseG + (lightG - baseG) * t);
        const b = Math.round(baseB + (lightB - baseB) * t);

        let idx = y * width * 4;
        for (let x = 0; x < width; x++) {
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 0;
          idx += 4;
        }
      }
    }

    function renderLamp(dt) {
      if (!imageData) return;

      elapsed += dt;
      const baseDim = Math.min(width, height);
      let bIdx = 0;

      for (let i = 0; i < risingSpecs.length; i++) {
        const blob = risingSpecs[i];
        blob.y -= blob.speed * dt;
        const r = blob.r * baseDim;
        const influenceR = r * INFLUENCE_MULT;
        const margin = (influenceR + 2) / height;

        if (blob.y < -margin) {
          blob.y = 1 + margin;
          blob.x = 0.06 + Math.random() * 0.88;
        }

        const sway = Math.sin(elapsed * blob.freq + blob.phase) * blob.amp;
        bx[bIdx] = (blob.x + sway) * width;
        by[bIdx] = blob.y * height;
        bR[bIdx] = influenceR;
        bR2[bIdx] = influenceR * influenceR;
        bInvR2[bIdx] = 1 / bR2[bIdx];
        bIdx++;
      }

      for (let i = 0; i < baseSpecs.length; i++) {
        const pool = baseSpecs[i];
        const r = pool.r * baseDim;
        const influenceR = r * INFLUENCE_MULT;
        const bob = Math.sin(elapsed * pool.freq + pool.phase) * pool.bob;
        bx[bIdx] = pool.x * width;
        by[bIdx] = height + r * 0.55 + bob * height;
        bR[bIdx] = influenceR;
        bR2[bIdx] = influenceR * influenceR;
        bInvR2[bIdx] = 1 / bR2[bIdx];
        bIdx++;
      }

      const low = 0.54;
      const high = 0.64;
      const invSpan = 1 / (high - low);
      let p = 3;

      for (let y = 0; y < height; y++) {
        let activeCount = 0;
        for (let i = 0; i < totalBlobs; i++) {
          const dy = y - by[i];
          if (Math.abs(dy) < bR[i]) {
            rowIndices[activeCount] = i;
            rowDy2[activeCount] = dy * dy;
            activeCount++;
          }
        }

        if (activeCount === 0) {
          for (let x = 0; x < width; x++) {
            data[p] = 0;
            p += 4;
          }
          continue;
        }

        for (let x = 0; x < width; x++) {
          let sum = 0;
          for (let j = 0; j < activeCount; j++) {
            const idx = rowIndices[j];
            const dx = x - bx[idx];
            const d2 = dx * dx + rowDy2[j];
            if (d2 < bR2[idx]) {
              const u = 1 - d2 * bInvR2[idx];
              sum += u * u * u;
            }
          }

          if (sum <= low) {
            data[p] = 0;
          } else if (sum >= high) {
            data[p] = 255;
          } else {
            const t = (sum - low) * invSpan;
            data[p] = (t * t * (3 - 2 * t) * 255) | 0;
          }
          p += 4;
        }
      }

      ctx.putImageData(imageData, 0, 0);
    }

    function stepLamp(now) {
      if (document.hidden || (!lampEnabled && lampFadeTimer === null)) {
        rafId = null;
        return;
      }

      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
      lastTime = now;
      renderLamp(dt);
      rafId = requestAnimationFrame(stepLamp);
    }

    function startLamp() {
      if (rafId !== null || document.hidden) return;
      lastTime = 0;
      rafId = requestAnimationFrame(stepLamp);
    }

    function stopLamp() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    let lampEnabled = true;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'false') {
        lampEnabled = false;
      }
    } catch {
      // Ignore storage errors
    }

    function clearLampFadeTimer() {
      if (lampFadeTimer !== null) {
        window.clearTimeout(lampFadeTimer);
        lampFadeTimer = null;
      }
    }

    function applyLampState(enabled, { animate = true } = {}) {
      lampEnabled = enabled;
      lampToggle.setAttribute('aria-pressed', String(enabled));
      clearLampFadeTimer();

      try {
        localStorage.setItem(STORAGE_KEY, String(enabled));
      } catch {
        // Ignore storage errors
      }

      const useTransition = animate && !prefersReducedMotion();

      if (!useTransition) {
        lampLayer.classList.add('no-transition');
        lampLayer.classList.toggle('is-off', !enabled);
        void lampLayer.offsetHeight;
        lampLayer.classList.remove('no-transition');
        if (enabled) {
          startLamp();
        } else {
          stopLamp();
        }
        return;
      }

      if (enabled) {
        startLamp();
        lampLayer.classList.remove('is-off');
      } else {
        lampLayer.classList.add('is-off');
        lampFadeTimer = window.setTimeout(() => {
          lampFadeTimer = null;
          if (!lampEnabled) {
            stopLamp();
          }
        }, 780);
      }
    }

    resizeLamp();
    renderLamp(0);
    applyLampState(lampEnabled, { animate: false });

    lampToggle.addEventListener('click', () => {
      bounceElement(lampToggle);
      applyLampState(!lampEnabled, { animate: true });
    });

    window.addEventListener('resize', () => {
      resizeLamp();
      if (lampEnabled) {
        renderLamp(0);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopLamp();
      } else if (lampEnabled) {
        startLamp();
      }
    });
  }
})();
