import { apiRequest } from './api.js';

const message = document.getElementById('admin-learning-message');
const categoryForm = document.getElementById('category-form');
const lessonForm = document.getElementById('lesson-form');
const categoryList = document.getElementById('admin-categories-list');
const lessonList = document.getElementById('admin-lessons-list');
const categorySelect = document.getElementById('lesson-category-select');
let categories = [];
let lessons = [];
const LESSON_PAGE_SIZE = 20;
let lessonOffset = 0;
let lessonTotal = 0;

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.status === 403
    ? 'Administrator permissions are required to manage learning content.'
    : error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function showSuccess(text) {
  message.textContent = text;
  message.className = 'auth-message alert alert--success';
  message.setAttribute('role', 'status');
}

function renderCategories() {
  const options = categories.map((category) => {
    const option = document.createElement('option');
    option.value = String(category.categoryId);
    option.textContent = category.categoryName;
    return option;
  });
  categorySelect.replaceChildren(...options);

  const cards = categories.map((category) => {
    const card = document.createElement('article');
    card.className = 'bento-card admin-list-item';
    const title = document.createElement('h3');
    title.textContent = category.categoryName;
    const description = document.createElement('p');
    description.textContent = category.description || 'No description';
    const count = document.createElement('p');
    count.className = 'form-help';
    count.textContent = `${category.lessonCount} lesson${category.lessonCount === 1 ? '' : 's'}`;
    const actions = document.createElement('div');
    actions.className = 'admin-list-item__actions';
    const edit = document.createElement('button');
    edit.className = 'btn btn-secondary';
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => {
      document.getElementById('category-id').value = String(category.categoryId);
      document.getElementById('category-name').value = category.categoryName;
      document.getElementById('category-description').value = category.description || '';
      document.getElementById('category-form-heading').textContent = 'Edit category';
      document.getElementById('category-name').focus();
    });
    const remove = document.createElement('button');
    remove.className = 'btn btn-secondary';
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteCategory(category.categoryId));
    actions.append(edit, remove);
    card.append(title, description, count, actions);
    return card;
  });
  categoryList.replaceChildren(...cards);
}

function renderLessons() {
  const cards = lessons.map((lesson) => {
    const card = document.createElement('article');
    card.className = 'bento-card admin-list-item';
    const title = document.createElement('h3');
    title.textContent = lesson.title;
    const description = document.createElement('p');
    description.textContent = `${lesson.categoryName} · ${lesson.difficulty} · ${lesson.estimatedMinutes} min`;
    const status = document.createElement('span');
    status.className = `badge ${lesson.isPublished ? 'badge--low' : 'badge--medium'}`;
    status.textContent = lesson.isPublished ? 'Published' : 'Draft';
    const actions = document.createElement('div');
    actions.className = 'admin-list-item__actions';
    const edit = document.createElement('button');
    edit.className = 'btn btn-secondary';
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => editLesson(lesson.lessonId));
    const publish = document.createElement('button');
    publish.className = 'btn btn-secondary';
    publish.type = 'button';
    publish.textContent = lesson.isPublished ? 'Unpublish' : 'Publish';
    publish.addEventListener('click', () => setPublished(lesson.lessonId, !lesson.isPublished));
    const remove = document.createElement('button');
    remove.className = 'btn btn-secondary';
    remove.type = 'button';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteLesson(lesson.lessonId));
    actions.append(edit, publish, remove);
    card.append(title, description, status, actions);
    return card;
  });
  lessonList.replaceChildren(...cards);
  document.getElementById('admin-lessons-empty').hidden = lessons.length !== 0;
  const first = lessonTotal ? lessonOffset + 1 : 0;
  const last = Math.min(lessonOffset + lessons.length, lessonTotal);
  document.getElementById('admin-lessons-page').textContent = lessonTotal
    ? `${first}-${last} of ${lessonTotal} lessons`
    : 'No lessons';
  document.getElementById('admin-lessons-previous').disabled = lessonOffset === 0;
  document.getElementById('admin-lessons-next').disabled = lessonOffset + lessons.length >= lessonTotal;
}

async function load() {
  const showLoading = !message.classList.contains('alert--success');
  if (showLoading) {
    message.textContent = 'Loading learning content…';
    message.className = 'auth-message';
    message.setAttribute('role', 'status');
  }
  try {
    const [categoryData, lessonData] = await Promise.all([
      apiRequest('/admin/categories'),
      apiRequest(`/admin/lessons?limit=${LESSON_PAGE_SIZE}&offset=${lessonOffset}`)
    ]);
    categories = categoryData.categories;
    lessons = lessonData.lessons;
    lessonTotal = lessonData.total;
    if (lessonOffset >= lessonTotal && lessonOffset > 0) {
      lessonOffset = Math.max(0, lessonOffset - LESSON_PAGE_SIZE);
      return load();
    }
    renderCategories();
    renderLessons();
    if (showLoading) message.textContent = '';
  } catch (error) {
    showError(error);
  }
}

categoryForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const categoryId = document.getElementById('category-id').value;
  const data = {
    categoryName: document.getElementById('category-name').value,
    description: document.getElementById('category-description').value
  };
  try {
    await apiRequest(categoryId ? `/admin/categories/${encodeURIComponent(categoryId)}` : '/admin/categories', {
      method: categoryId ? 'PATCH' : 'POST',
      body: data
    });
    categoryForm.reset();
    document.getElementById('category-id').value = '';
    document.getElementById('category-form-heading').textContent = 'Create or edit category';
    showSuccess('Category saved.');
    await load();
  } catch (error) {
    showError(error);
  }
});

lessonForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const lessonId = document.getElementById('lesson-id').value;
  const data = {
    categoryId: Number(categorySelect.value),
    title: document.getElementById('admin-lesson-title').value,
    description: document.getElementById('admin-lesson-description').value,
    content: document.getElementById('admin-lesson-content').value,
    difficulty: document.getElementById('lesson-difficulty-select').value,
    estimatedMinutes: Number(document.getElementById('lesson-reading-minutes').value)
  };
  try {
    await apiRequest(lessonId ? `/admin/lessons/${encodeURIComponent(lessonId)}` : '/admin/lessons', {
      method: lessonId ? 'PATCH' : 'POST',
      body: data
    });
    resetLessonForm();
    showSuccess('Lesson saved as a draft or updated without changing its publication state.');
    lessonOffset = 0;
    await load();
  } catch (error) {
    showError(error);
  }
});

function resetLessonForm() {
  lessonForm.reset();
  document.getElementById('lesson-id').value = '';
}

document.getElementById('reset-category').addEventListener('click', () => {
  categoryForm.reset();
  document.getElementById('category-id').value = '';
  document.getElementById('category-form-heading').textContent = 'Create or edit category';
});

document.getElementById('reset-lesson').addEventListener('click', resetLessonForm);

document.getElementById('admin-lessons-previous').addEventListener('click', () => {
  lessonOffset = Math.max(0, lessonOffset - LESSON_PAGE_SIZE);
  load();
});

document.getElementById('admin-lessons-next').addEventListener('click', () => {
  if (lessonOffset + LESSON_PAGE_SIZE < lessonTotal) {
    lessonOffset += LESSON_PAGE_SIZE;
    load();
  }
});

async function deleteCategory(categoryId) {
  if (!window.confirm('Delete this category? Categories with lessons cannot be deleted.')) return;
  try {
    await apiRequest(`/admin/categories/${encodeURIComponent(categoryId)}`, { method: 'DELETE' });
    showSuccess('Category deleted.');
    await load();
  } catch (error) {
    showError(error);
  }
}

async function editLesson(lessonId) {
  try {
    const { lesson } = await apiRequest(`/admin/lessons/${encodeURIComponent(lessonId)}`);
    document.getElementById('lesson-id').value = lesson.lessonId;
    categorySelect.value = String(lesson.categoryId);
    document.getElementById('admin-lesson-title').value = lesson.title;
    document.getElementById('admin-lesson-description').value = lesson.description || '';
    document.getElementById('admin-lesson-content').value = lesson.content;
    document.getElementById('lesson-difficulty-select').value = lesson.difficulty;
    document.getElementById('lesson-reading-minutes').value = String(lesson.estimatedMinutes);
    document.getElementById('lesson-form-heading').textContent = 'Edit lesson';
    document.getElementById('admin-lesson-title').focus();
  } catch (error) {
    showError(error);
  }
}

async function setPublished(lessonId, publish) {
  try {
    await apiRequest(`/admin/lessons/${encodeURIComponent(lessonId)}/${publish ? 'publish' : 'unpublish'}`, {
      method: 'PATCH'
    });
    showSuccess(publish ? 'Lesson published.' : 'Lesson unpublished.');
    await load();
  } catch (error) {
    showError(error);
  }
}

async function deleteLesson(lessonId) {
  if (!window.confirm('Delete this lesson and its saved completion records?')) return;
  try {
    await apiRequest(`/admin/lessons/${encodeURIComponent(lessonId)}`, { method: 'DELETE' });
    showSuccess('Lesson deleted.');
    await load();
  } catch (error) {
    showError(error);
  }
}

load();
