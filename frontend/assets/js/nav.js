import { apiRequest } from './api.js';

function createAnchor(label, href, className = 'nav-link') {
  const link = document.createElement('a');
  const target = new URL(href, window.location.origin);

  link.className = className;
  link.href = href;
  link.textContent = label;
  if (!target.hash && target.pathname === window.location.pathname) {
    link.setAttribute('aria-current', 'page');
  }

  return link;
}

function createLink(label, href, className = 'nav-link') {
  const item = document.createElement('li');
  item.append(createAnchor(label, href, className));
  return item;
}

function createActions(user) {
  const item = document.createElement('li');
  item.className = 'nav-actions';

  if (!user) {
    item.append(
      createAnchor('Log In', '/login.html', 'btn btn-ghost'),
      createAnchor('Get Started', '/register.html', 'btn btn-primary')
    );
    return item;
  }

  item.append(createAnchor('Profile', '/profile.html', 'btn btn-ghost'));

  const logout = document.createElement('button');
  logout.className = 'btn btn-secondary';
  logout.type = 'button';
  logout.textContent = 'Log Out';

  const feedback = document.createElement('span');
  feedback.className = 'nav-feedback';
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');

  logout.addEventListener('click', async () => {
    logout.disabled = true;
    logout.textContent = 'Signing out…';
    feedback.textContent = '';

    try {
      await apiRequest('/auth/csrf');
      await apiRequest('/auth/logout', { method: 'POST' });
      window.location.assign('/');
    } catch (error) {
      feedback.textContent = error.message || 'Could not log out. Please try again.';
      logout.disabled = false;
      logout.textContent = 'Log Out';
    }
  });

  item.append(logout, feedback);
  return item;
}

function renderNavigation(navList, user) {
  const publicLinks = [
    ['Features', '/#features'],
    ['How It Works', '/#how-it-works'],
    ['Security', '/#security']
  ];
  const learnerLinks = [
    ['Dashboard', '/dashboard.html'],
    ['URL Analyzer', '/analyzer.html'],
    ['History', '/scans.html'],
    ['Learning', '/learning.html'],
    ['Quizzes', '/quizzes.html']
  ];
  const links = user
    ? [...learnerLinks, ...(user.role === 'admin' ? [['Admin', '/admin/dashboard.html']] : [])]
    : publicLinks;

  navList.replaceChildren();
  for (const [label, href] of links) {
    navList.append(createLink(label, href));
  }
  navList.append(createActions(user));
}

document.addEventListener('DOMContentLoaded', () => {
  const navList = document.querySelector('.nav-list');
  const toggle = document.querySelector('.nav-toggle');
  const panel = document.getElementById('primary-nav');
  if (!navList) return;

  renderNavigation(navList, null);

  const setExpanded = (expanded) => {
    if (!toggle || !panel) return;
    toggle.setAttribute('aria-expanded', String(expanded));
    panel.classList.toggle('nav-panel--open', expanded);
  };

  toggle?.addEventListener('click', () => {
    setExpanded(toggle.getAttribute('aria-expanded') !== 'true');
  });

  panel?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setExpanded(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle?.getAttribute('aria-expanded') === 'true') {
      setExpanded(false);
      toggle.focus();
    }
  });

  apiRequest('/auth/me')
    .then(({ user }) => {
      if (!user || typeof user.role !== 'string') {
        throw new Error('The current-user response was incomplete.');
      }
      renderNavigation(navList, user);
    })
    .catch((error) => {
      if (error.status !== 401) {
        console.warn('Could not verify the current user for navigation.', error);
      }
    });
});
