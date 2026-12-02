(() => {
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const panels = Array.from(document.querySelectorAll('[role="tabpanel"]'));

  if (!tabs.length) return;

  function activateTab(tabName, { updateHash = true, focus = false } = {}) {
    const targetTab = tabs.find((tab) => tab.dataset.tab === tabName) || tabs[0];
    const targetPanelId = targetTab.getAttribute('aria-controls');

    tabs.forEach((tab) => {
      const isSelected = tab === targetTab;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
    });

    panels.forEach((panel) => {
      panel.hidden = panel.id !== targetPanelId;
    });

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

  const syncFromUrl = () => activateTab(getTabFromHash(), { updateHash: false });
  window.addEventListener('hashchange', syncFromUrl);
  window.addEventListener('popstate', syncFromUrl);

  syncFromUrl();
})();
