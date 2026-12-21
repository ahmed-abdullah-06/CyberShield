import { apiRequest } from './api.js';

const message = document.getElementById('lesson-message');
const contentCard = document.getElementById('lesson-content-card');
const completeButton = document.getElementById('complete-lesson');
const lessonId = new URLSearchParams(window.location.search).get('id');

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.status === 404
    ? 'This lesson is unavailable or has not been published.'
    : error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function markCompleted(completedAt) {
  completeButton.disabled = true;
  completeButton.textContent = 'Lesson completed';
  message.textContent = completedAt
    ? `Completion saved on ${new Date(completedAt).toLocaleString()}.`
    : 'Completion saved to your account.';
  message.className = 'auth-message alert alert--success';
}

completeButton.addEventListener('click', async () => {
  completeButton.disabled = true;
  message.textContent = 'Saving your progress...';
  try {
    const { completion } = await apiRequest(`/lessons/${encodeURIComponent(lessonId)}/complete`, {
      method: 'POST',
      body: {}
    });
    markCompleted(completion.completedAt);
  } catch (error) {
    completeButton.disabled = false;
    showError(error);
  }
});

async function loadLesson() {
  if (!lessonId) {
    showError({ status: 404 });
    return;
  }
  message.textContent = 'Loading lesson…';
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
  try {
    const { lesson } = await apiRequest(`/lessons/${encodeURIComponent(lessonId)}`);
    document.title = `${lesson.title} — CyberShield`;
    document.getElementById('lesson-category').textContent = lesson.categoryName;
    document.getElementById('lesson-title').textContent = lesson.title;
    document.getElementById('lesson-description').textContent = lesson.description || '';
    document.getElementById('lesson-difficulty').textContent = lesson.difficulty;
    document.getElementById('lesson-reading-time').textContent = `${lesson.estimatedMinutes} min read`;
    document.getElementById('lesson-content').textContent = lesson.content;
    document.getElementById('back-to-category').href =
      `/learning.html?categoryId=${encodeURIComponent(lesson.categoryId)}`;
    contentCard.hidden = false;
    if (lesson.completed) {
      markCompleted(lesson.completedAt);
    } else {
      message.textContent = '';
    }
  } catch (error) {
    showError(error);
  }
}

loadLesson();
