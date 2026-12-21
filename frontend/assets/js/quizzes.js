import { apiRequest } from './api.js';

const message = document.getElementById('quiz-list-message');
const quizList = document.getElementById('published-quizzes');
const historyList = document.getElementById('quiz-attempt-history');
const PAGE_SIZE = 20;
let historyOffset = 0;
let historyTotal = 0;

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function createText(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function renderQuizzes(quizzes) {
  const cards = quizzes.map((quiz) => {
    const card = document.createElement('article');
    card.className = 'bento-card quiz-card';
    card.append(
      createText('h3', '', quiz.title),
      createText('p', '', quiz.description || 'A short cybersecurity knowledge check.')
    );
    const meta = document.createElement('div');
    meta.className = 'quiz-card-meta';
    meta.append(
      createText('span', 'badge badge--info', quiz.difficulty),
      createText('span', '', `${quiz.questionCount} question${quiz.questionCount === 1 ? '' : 's'}`)
    );
    if (quiz.passingScore !== null) {
      meta.append(createText('span', '', `Passing score: ${quiz.passingScore}%`));
    }
    const link = document.createElement('a');
    link.className = 'btn btn-secondary quiz-card__action';
    link.href = `/quiz.html?id=${encodeURIComponent(quiz.quizId)}`;
    link.textContent = 'View quiz';
    card.append(meta, link);
    return card;
  });
  quizList.replaceChildren(...cards);
  document.getElementById('published-quizzes-empty').hidden = quizzes.length > 0;
}

function renderHistory(attempts) {
  const cards = attempts.map((attempt) => {
    const card = document.createElement('article');
    card.className = 'bento-card quiz-card';
    const title = document.createElement('h3');
    title.textContent = attempt.title;
    const meta = document.createElement('div');
    meta.className = 'quiz-history-meta';
    meta.append(
      createText('strong', 'quiz-result__score', `${Number(attempt.score).toFixed(2)}%`),
      createText('span', '', `${attempt.correctAnswers} of ${attempt.totalQuestions} correct`),
      createText('time', 'form-help', new Date(attempt.completedAt).toLocaleString())
    );
    const link = document.createElement('a');
    link.className = 'btn btn-secondary quiz-card__action';
    link.href = `/quiz.html?attemptId=${encodeURIComponent(attempt.attemptId)}`;
    link.textContent = 'Review submitted result';
    card.append(title, meta, link);
    return card;
  });
  historyList.replaceChildren(...cards);
  document.getElementById('quiz-history-empty').hidden = historyTotal > 0;
  document.getElementById('history-page').textContent = historyTotal
    ? `${historyOffset + 1}-${Math.min(historyOffset + attempts.length, historyTotal)} of ${historyTotal} attempts`
    : 'No submitted attempts';
  document.getElementById('history-previous').disabled = historyOffset === 0;
  document.getElementById('history-next').disabled = historyOffset + attempts.length >= historyTotal;
}

async function load() {
  message.textContent = 'Loading quizzes and attempt history…';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
  try {
    const [quizzes, history] = await Promise.all([
      apiRequest('/quizzes?limit=100&offset=0'),
      apiRequest(`/quiz-attempts?limit=${PAGE_SIZE}&offset=${historyOffset}`)
    ]);
    historyTotal = history.total;
    if (historyOffset >= historyTotal && historyOffset > 0) {
      historyOffset = Math.max(0, historyOffset - PAGE_SIZE);
      return load();
    }
    renderQuizzes(quizzes.quizzes);
    renderHistory(history.attempts);
    message.textContent = '';
  } catch (error) {
    showError(error);
  }
}

document.getElementById('history-previous').addEventListener('click', () => {
  historyOffset = Math.max(0, historyOffset - PAGE_SIZE);
  load();
});

document.getElementById('history-next').addEventListener('click', () => {
  if (historyOffset + PAGE_SIZE < historyTotal) {
    historyOffset += PAGE_SIZE;
    load();
  }
});

load();
