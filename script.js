(() => {
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));
  const main = document.querySelector('main');

  if (!tabs.length) return;

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeTransitionHandler = null;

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

  const posts = Array.from(document.querySelectorAll('.blog-post'));

  function setPostOpen(post, isOpen) {
    const toggle = post.querySelector('.post-toggle');
    const body = post.querySelector('.post-body');
    if (!toggle || !body) return;

    clearHeightTransition();
    post.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    body.inert = !isOpen;
  }

  posts.forEach((post) => {
    const toggle = post.querySelector('.post-toggle');
    const body = post.querySelector('.post-body');
    if (!toggle || !body) return;

    body.inert = !post.classList.contains('is-open');

    toggle.addEventListener('click', () => {
      setPostOpen(post, !post.classList.contains('is-open'));
    });
  });

  const syncFromUrl = (animate) =>
    activateTab(getTabFromHash(), { updateHash: false, animate });

  window.addEventListener('hashchange', () => syncFromUrl(true));
  window.addEventListener('popstate', () => syncFromUrl(true));

  syncFromUrl(false);
})();
