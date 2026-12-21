import { apiRequest } from './api.js';

const message = document.getElementById('admin-dashboard-message');

function text(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  return element;
}

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.status === 403
    ? 'Administrator permissions are required to view platform analytics.'
    : error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function renderDashboard(dashboard) {
  document.getElementById('admin-total-users').textContent = String(dashboard.totalUsers);
  document.getElementById('admin-active-users').textContent = `${dashboard.activeUsers} active accounts`;
  document.getElementById('admin-total-scans').textContent = String(dashboard.totalScans);
  document.getElementById('admin-published-lessons').textContent = String(dashboard.publishedLessons);
  document.getElementById('admin-published-quizzes').textContent = String(dashboard.publishedQuizzes);

  const distribution = [
    ['Low', dashboard.riskDistribution.low],
    ['Medium', dashboard.riskDistribution.medium],
    ['High', dashboard.riskDistribution.high]
  ].map(([label, count]) => {
    const item = document.createElement('li');
    item.append(text('span', '', `${label} risk`), text('strong', '', String(count)));
    return item;
  });
  document.getElementById('risk-distribution').replaceChildren(...distribution);

  document.getElementById('quiz-attempt-count').textContent =
    String(dashboard.quizParticipation.completedAttempts);
  document.getElementById('quiz-participant-count').textContent =
    String(dashboard.quizParticipation.participants);
  document.getElementById('quiz-average-score').textContent =
    dashboard.quizParticipation.averageScore === null
      ? 'No submitted attempts'
      : `${Number(dashboard.quizParticipation.averageScore).toFixed(2)}%`;
}

function renderAnalytics(analytics) {
  const indicators = analytics.mostCommonIndicators.map((indicator) => {
    const item = document.createElement('li');
    const details = document.createElement('div');
    details.append(
      text('span', 'dashboard-entry__title', indicator.title),
      text('span', 'dashboard-entry__detail', `Indicator: ${indicator.indicator_type}`)
    );
    item.append(details, text('span', 'badge badge--neutral', `${indicator.occurrence_count} occurrences`));
    return item;
  });
  document.getElementById('common-indicators').replaceChildren(...indicators);
  document.getElementById('indicators-empty').hidden = indicators.length > 0;

  const providers = analytics.providerOperationalStatus.map((provider) => {
    const item = document.createElement('li');
    const details = document.createElement('div');
    details.append(
      text('span', 'dashboard-entry__title', provider.provider),
      text('span', 'dashboard-entry__detail', `${provider.total_checks} recorded checks`)
    );
    const outcomes = text(
      'span',
      'dashboard-entry__detail',
      `Malicious: ${provider.malicious_count} · No match: ${provider.no_match_count} · Unknown: ${provider.unknown_count} · Errors: ${provider.error_count}`
    );
    details.append(outcomes);
    item.append(details);
    return item;
  });
  document.getElementById('provider-status').replaceChildren(...providers);
  document.getElementById('provider-empty').hidden = providers.length > 0;
}

async function load() {
  message.textContent = 'Loading platform analytics…';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
  try {
    const [dashboard, analytics] = await Promise.all([
      apiRequest('/admin/dashboard'),
      apiRequest('/admin/analytics')
    ]);
    renderDashboard(dashboard.dashboard);
    renderAnalytics(analytics.analytics);
    message.textContent = '';
  } catch (error) {
    showError(error);
  }
}

load();
