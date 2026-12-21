import { apiRequest } from './api.js';

const message = document.getElementById('learning-message');
const categoryFilter = document.getElementById('category-filter');
const categoriesList = document.getElementById('categories-list');
const lessonsList = document.getElementById('lessons-list');
const progressList = document.getElementById('category-progress');
const LESSON_PAGE_SIZE = 20;
let lessonOffset = 0;
let lessonTotal = 0;

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function showLoading(text) {
  message.textContent = text;
  message.className = 'auth-message';
  message.setAttribute('role', 'status');
}

function renderCategories(categories) {
  const options = categories.map((category) => {
    const option = document.createElement('option');
    option.value = String(category.categoryId);
    option.textContent = category.categoryName;
    return option;
  });
  categoryFilter.replaceChildren(categoryFilter.options[0], ...options);

  const cards = categories.map((category) => {
    const card = document.createElement('article');
    card.className = 'bento-card learning-card';
    const heading = document.createElement('h3');
    heading.textContent = category.categoryName;
    const description = document.createElement('p');
    description.textContent = category.description || 'Explore lessons in this topic.';
    const count = document.createElement('p');
    count.className = 'form-help';
    count.textContent = `${category.lessonCount} published lesson${category.lessonCount === 1 ? '' : 's'}`;
    const button = document.createElement('button');
    button.className = 'btn btn-secondary learning-card__action';
    button.type = 'button';
    button.textContent = 'View lessons';
    button.addEventListener('click', () => {
      categoryFilter.value = String(category.categoryId);
      lessonOffset = 0;
      loadLessons();
    });
    card.append(heading, description, count, button);
    return card;
  });
  categoriesList.replaceChildren(...cards);
  document.getElementById('categories-empty').hidden = categories.length !== 0;
  const requestedCategory = new URLSearchParams(window.location.search).get('categoryId');
  if (requestedCategory && categories.some((category) => String(category.categoryId) === requestedCategory)) {
    categoryFilter.value = requestedCategory;
  }
}

function renderLessons(lessons, total) {
  const cards = lessons.map((lesson) => {
    const card = document.createElement('article');
    card.className = 'bento-card learning-card';
    const heading = document.createElement('h3');
    heading.textContent = lesson.title;
    const description = document.createElement('p');
    description.textContent = lesson.description || 'Open this lesson to read the content.';
    const category = document.createElement('p');
    category.className = 'form-help';
    category.textContent = lesson.categoryName;
    const meta = document.createElement('div');
    meta.className = 'learning-card__meta';
    const difficulty = document.createElement('span');
    difficulty.className = 'badge badge--info';
    difficulty.textContent = lesson.difficulty;
    const duration = document.createElement('span');
    duration.className = 'badge badge--info';
    duration.textContent = `${lesson.estimatedMinutes} min read`;
    meta.append(difficulty, duration);
    if (lesson.completed) {
      const completed = document.createElement('span');
      completed.className = 'badge badge--low';
      completed.textContent = 'Completed';
      meta.append(completed);
    }
    const link = document.createElement('a');
    link.className = 'btn btn-secondary learning-card__action';
    link.href = `/lesson.html?id=${encodeURIComponent(lesson.lessonId)}`;
    link.textContent = lesson.completed ? 'Review lesson' : 'Read lesson';
    card.append(heading, description, category, meta, link);
    return card;
  });
  lessonsList.replaceChildren(...cards);
  document.getElementById('lessons-empty').hidden = lessons.length !== 0;
  const first = total ? lessonOffset + 1 : 0;
  const last = Math.min(lessonOffset + lessons.length, total);
  document.getElementById('lesson-count').textContent = `${first}-${last} of ${total} published lessons`;
  document.getElementById('lessons-page').textContent = total
    ? `Page ${Math.floor(lessonOffset / LESSON_PAGE_SIZE) + 1}`
    : 'No lessons';
  document.getElementById('lessons-previous').disabled = lessonOffset === 0;
  document.getElementById('lessons-next').disabled = lessonOffset + lessons.length >= total;
}

function renderProgress(progress) {
  document.getElementById('progress-summary').textContent =
    `${progress.completedLessons} of ${progress.totalLessons} published lessons completed`;
  document.getElementById('progress-percentage').textContent = `${progress.percentage}%`;
  const bar = document.getElementById('progress-bar');
  bar.setAttribute('aria-valuenow', String(progress.percentage));
  document.getElementById('progress-fill').style.width = `${progress.percentage}%`;

  const rows = progress.categories.map((category) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = category.categoryName;
    const count = document.createElement('strong');
    count.textContent = `${category.completedLessons}/${category.totalLessons}`;
    item.append(name, count);
    return item;
  });
  progressList.replaceChildren(...rows);
}

async function loadLessons() {
  showLoading('Loading published lessons…');
  const params = new URLSearchParams({ limit: String(LESSON_PAGE_SIZE), offset: String(lessonOffset) });
  if (categoryFilter.value) params.set('categoryId', categoryFilter.value);
  const result = await apiRequest(`/lessons?${params.toString()}`);
  lessonTotal = result.total;
  if (lessonOffset >= lessonTotal && lessonOffset > 0) {
    lessonOffset = Math.max(0, lessonOffset - LESSON_PAGE_SIZE);
    return loadLessons();
  }
  renderLessons(result.lessons, lessonTotal);
  message.textContent = '';
}

async function load() {
  showLoading('Loading the learning center…');
  try {
    const [categoryData, progressData] = await Promise.all([
      apiRequest('/categories'),
      apiRequest('/learning/progress')
    ]);
    renderCategories(categoryData.categories);
    renderProgress(progressData.progress);
    await loadLessons();
  } catch (error) {
    showError(error);
  }
}

categoryFilter.addEventListener('change', () => {
  lessonOffset = 0;
  loadLessons().catch(showError);
});

document.getElementById('lessons-previous').addEventListener('click', () => {
  lessonOffset = Math.max(0, lessonOffset - LESSON_PAGE_SIZE);
  loadLessons().catch(showError);
});

document.getElementById('lessons-next').addEventListener('click', () => {
  if (lessonOffset + LESSON_PAGE_SIZE < lessonTotal) {
    lessonOffset += LESSON_PAGE_SIZE;
    loadLessons().catch(showError);
  }
});

load();
