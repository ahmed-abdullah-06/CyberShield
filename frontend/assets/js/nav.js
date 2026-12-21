// Shared progressive enhancement: mobile navigation and the style-guide modal.
// Vanilla JS only; no framework and no innerHTML.

document.addEventListener('DOMContentLoaded', () => {
  const navList = document.querySelector('.nav-list');
  if (navList) {
    const hasLearningLink = [...navList.querySelectorAll('a')].some((link) => {
      return new URL(link.href, window.location.href).pathname === '/learning.html';
    });
    if (!hasLearningLink) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'nav-link';
      link.href = '/learning.html';
      link.textContent = 'Learning';
      if (['/learning.html', '/lesson.html'].includes(window.location.pathname)) {
        link.setAttribute('aria-current', 'page');
      }
      item.append(link);
      const analyzerLink = [...navList.querySelectorAll('a')].find((anchor) => {
        return new URL(anchor.href, window.location.href).pathname === '/analyzer.html';
      });
      if (analyzerLink?.parentElement) {
        analyzerLink.parentElement.after(item);
      } else {
        navList.prepend(item);
      }
    }
  }

  const toggle = document.querySelector('.nav-toggle');
  const panel = document.getElementById('primary-nav');

  if (toggle && panel) {
    const setExpanded = (expanded) => {
      toggle.setAttribute('aria-expanded', String(expanded));
      panel.classList.toggle('nav-panel--open', expanded);
    };

    toggle.addEventListener('click', () => {
      setExpanded(toggle.getAttribute('aria-expanded') !== 'true');
    });

    panel.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        setExpanded(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setExpanded(false);
        toggle.focus();
      }
    });
  }

  const dialog = document.getElementById('demo-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    let opener = null;

    document.querySelectorAll('[data-modal-open]').forEach((button) => {
      button.addEventListener('click', () => {
        opener = button;
        dialog.showModal();
      });
    });

    dialog.querySelectorAll('[data-modal-close]').forEach((button) => {
      button.addEventListener('click', () => dialog.close());
    });

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });

    dialog.addEventListener('close', () => {
      if (opener) opener.focus();
    });
  }
});
