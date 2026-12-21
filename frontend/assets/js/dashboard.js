import { apiRequest } from './api.js';

const message = document.getElementById('dashboard-message');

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
  message.textContent = error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : '—';
}

function renderSummary(summary) {
  const metrics = summary.metrics;
  document.getElementById('total-scans').textContent = String(metrics.totalScans);
  document.getElementById('high-risk-scans').textContent = String(metrics.highRiskScans);
  document.getElementById('completed-lessons').textContent = String(metrics.completedLessons);
  document.getElementById('lessons-available').textContent = `of ${metrics.publishedLessons} published lessons`;

  const awarenessScore = document.getElementById('awareness-score');
  const awarenessNote = document.getElementById('awareness-note');
  if (metrics.awarenessState === 'not_enough_activity') {
    awarenessScore.textContent = 'Not enough activity yet';
    awarenessNote.textContent = 'Complete and submit a quiz to establish a score.';
  } else {
    awarenessScore.textContent = `${Number(metrics.awarenessScore).toFixed(2)}%`;
    awarenessNote.textContent = 'Based on quiz results and lesson progress.';
  }

  const progress = summary.learningProgress;
  document.getElementById('learning-summary').textContent =
    `${progress.completedLessons} of ${progress.totalLessons} published lessons completed`;
  document.getElementById('learning-percentage').textContent = `${progress.percentage}%`;
  document.getElementById('learning-progress-fill').style.width = `${progress.percentage}%`;
  const progressBar = document.getElementById('learning-progress-bar');
  progressBar.setAttribute('aria-valuenow', String(progress.percentage));
  document.getElementById('average-quiz-score').textContent = metrics.averageQuizScore === null
    ? 'Average quiz score: no submitted attempts yet'
    : `Average quiz score: ${Number(metrics.averageQuizScore).toFixed(2)}% across ${metrics.completedQuizAttempts} submitted attempts`;

  const categoryItems = progress.categories.map((category) => {
    const item = text('li', '', '');
    item.append(
      text('span', '', category.categoryName),
      text('strong', '', `${category.completedLessons}/${category.totalLessons}`)
    );
    return item;
  });
  document.getElementById('learning-categories').replaceChildren(...categoryItems);

  const achievements = summary.achievements.map((achievement) => {
    const item = document.createElement('li');
    const details = document.createElement('div');
    details.append(
      text('span', 'dashboard-achievement__title', achievement.title),
      text('span', 'dashboard-achievement__description', achievement.description || 'Achievement earned.')
    );
    item.append(details, text('span', 'badge badge--info', `${achievement.points} points`));
    return item;
  });
  document.getElementById('achievements-list').replaceChildren(...achievements);
  document.getElementById('achievements-empty').hidden = achievements.length > 0;
}

function renderActivity(activity) {
  const scans = activity.recentScans.map((scan) => {
    const row = document.createElement('tr');
    row.append(
      text('td', '', scan.hostname || 'Hostname unavailable'),
      text('td', '', scan.classification || 'Unclassified'),
      text('td', 'numeric', scan.riskScore === null ? '—' : String(scan.riskScore))
    );
    const dateCell = document.createElement('td');
    dateCell.append(text('time', '', formatDate(scan.createdAt)));
    row.append(dateCell);
    return row;
  });
  document.getElementById('recent-scans').replaceChildren(...scans);
  document.getElementById('recent-scans-empty').hidden = scans.length > 0;

  const attempts = activity.recentQuizAttempts.map((attempt) => {
    const item = document.createElement('li');
    const details = document.createElement('div');
    details.append(
      text('span', 'dashboard-entry__title', attempt.title || 'Quiz'),
      text('span', 'dashboard-entry__detail',
        `${attempt.correctAnswers} of ${attempt.totalQuestions} correct · ${formatDate(attempt.completedAt)}`)
    );
    item.append(details, text('span', 'badge badge--info', `${Number(attempt.score).toFixed(2)}%`));
    return item;
  });
  document.getElementById('recent-attempts').replaceChildren(...attempts);
  document.getElementById('recent-attempts-empty').hidden = attempts.length > 0;
}

async function load() {
  message.textContent = 'Loading your dashboard…';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
  try {
    const [summary, activity] = await Promise.all([
      apiRequest('/dashboard/summary'),
      apiRequest('/dashboard/activity')
    ]);
    renderSummary(summary.summary);
    renderActivity(activity.activity);
    message.textContent = '';
  } catch (error) {
    showError(error);
  }
}

load();
