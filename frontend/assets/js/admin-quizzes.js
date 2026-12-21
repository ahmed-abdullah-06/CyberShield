import { apiRequest } from './api.js';

const message = document.getElementById('admin-quiz-message');
const quizForm = document.getElementById('quiz-form');
const questionForm = document.getElementById('question-form');
const quizList = document.getElementById('admin-quiz-list');
const questionList = document.getElementById('admin-question-list');
const questionManager = document.getElementById('question-manager');
const newQuestionOptions = document.getElementById('new-question-options');
let quizzes = [];
let selectedQuizId = '';

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.status === 403
    ? 'Administrator permissions are required to manage quizzes.'
    : error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function showSuccess(text) {
  message.textContent = text;
  message.className = 'auth-message alert alert--success';
  message.setAttribute('role', 'status');
}

function text(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  return element;
}

function makeButton(label, action, className = 'btn btn-secondary') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', action);
  return button;
}

function renderQuizzes() {
  const cards = quizzes.map((quiz) => {
    const card = document.createElement('article');
    card.className = 'bento-card quiz-card';
    const title = text('h3', '', quiz.title);
    const description = text('p', '', quiz.description || 'No description');
    const status = text('span', `badge ${quiz.isPublished ? 'badge--low' : 'badge--medium'}`,
      quiz.isPublished ? 'Published' : 'Draft');
    const meta = text('p', 'form-help', `${quiz.difficulty} · ${quiz.questionCount} questions`);
    const actions = document.createElement('div');
    actions.className = 'quiz-card-actions';
    actions.append(
      makeButton('Edit quiz', () => editQuiz(quiz)),
      makeButton('Manage questions', () => loadQuiz(quiz.quizId)),
      makeButton(quiz.isPublished ? 'Unpublish' : 'Publish', () => setPublished(quiz.quizId, !quiz.isPublished)),
      makeButton('Delete', () => deleteQuiz(quiz.quizId))
    );
    card.append(title, description, status, meta, actions);
    return card;
  });
  quizList.replaceChildren(...cards);
  document.getElementById('admin-quizzes-empty').hidden = quizzes.length > 0;
}

async function load() {
  const showLoading = !message.classList.contains('alert--success');
  if (showLoading) {
    message.textContent = 'Loading quiz library…';
    message.className = 'auth-message';
    message.setAttribute('role', 'status');
  }
  try {
    const data = await apiRequest('/admin/quizzes?limit=100&offset=0');
    quizzes = data.quizzes;
    renderQuizzes();
    if (showLoading) message.textContent = '';
  } catch (error) {
    showError(error);
  }
}

function resetQuizForm() {
  quizForm.reset();
  document.getElementById('quiz-id').value = '';
  document.getElementById('quiz-form-heading').textContent = 'Create quiz';
}

function editQuiz(quiz) {
  document.getElementById('quiz-id').value = quiz.quizId;
  document.getElementById('admin-quiz-title').value = quiz.title;
  document.getElementById('admin-quiz-description').value = quiz.description || '';
  document.getElementById('admin-quiz-difficulty').value = quiz.difficulty;
  document.getElementById('admin-passing-score').value =
    quiz.passingScore === null ? '' : String(quiz.passingScore);
  document.getElementById('quiz-form-heading').textContent = 'Edit quiz';
  document.getElementById('admin-quiz-title').focus();
}

quizForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const quizId = document.getElementById('quiz-id').value;
  const passingScore = document.getElementById('admin-passing-score').value;
  const data = {
    title: document.getElementById('admin-quiz-title').value,
    description: document.getElementById('admin-quiz-description').value,
    difficulty: document.getElementById('admin-quiz-difficulty').value,
    passingScore: passingScore === '' ? null : Number(passingScore)
  };
  try {
    await apiRequest(quizId ? `/admin/quizzes/${encodeURIComponent(quizId)}` : '/admin/quizzes', {
      method: quizId ? 'PATCH' : 'POST',
      body: data
    });
    resetQuizForm();
    showSuccess('Quiz saved as a draft or updated.');
    await load();
  } catch (error) {
    showError(error);
  }
});

document.getElementById('reset-quiz-form').addEventListener('click', resetQuizForm);

async function loadQuiz(quizId) {
  try {
    const { quiz } = await apiRequest(`/admin/quizzes/${encodeURIComponent(quizId)}`);
    selectedQuizId = quiz.quizId;
    questionManager.hidden = false;
    document.getElementById('selected-quiz-title').textContent = `Managing: ${quiz.title}`;
    renderQuestions(quiz.questions);
    questionManager.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    showError(error);
  }
}

function resetQuestionForm() {
  questionForm.reset();
  document.getElementById('question-id').value = '';
  document.getElementById('question-form-heading').textContent = 'Add a question';
  newQuestionOptions.hidden = false;
}

function beginEditQuestion(question) {
  document.getElementById('question-id').value = question.questionId;
  document.getElementById('admin-question-text').value = question.questionText;
  document.getElementById('admin-question-explanation').value = question.explanation || '';
  document.getElementById('admin-question-points').value = String(question.points);
  document.getElementById('admin-question-order').value = String(question.displayOrder);
  document.getElementById('question-form-heading').textContent = 'Edit question';
  newQuestionOptions.hidden = true;
  document.getElementById('admin-question-text').focus();
}

questionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selectedQuizId) {
    showError(new Error('Choose a quiz before adding questions.'));
    return;
  }
  const questionId = document.getElementById('question-id').value;
  const data = {
    questionText: document.getElementById('admin-question-text').value,
    explanation: document.getElementById('admin-question-explanation').value,
    points: Number(document.getElementById('admin-question-points').value),
    displayOrder: Number(document.getElementById('admin-question-order').value)
  };
  if (!questionId) {
    const selected = questionForm.querySelector('input[name="new-correct-option"]:checked');
    if (!selected) {
      showError(new Error('Select one correct option.'));
      return;
    }
    data.options = [0, 1].map((index) => ({
      optionText: document.getElementById(`new-option-${index + 1}`).value,
      isCorrect: Number(selected.value) === index
    }));
  }
  try {
    await apiRequest(questionId ? `/admin/questions/${encodeURIComponent(questionId)}` : `/admin/quizzes/${encodeURIComponent(selectedQuizId)}/questions`, {
      method: questionId ? 'PATCH' : 'POST',
      body: data
    });
    resetQuestionForm();
    showSuccess('Question saved.');
    await loadQuiz(selectedQuizId);
    await load();
  } catch (error) {
    showError(error);
  }
});

document.getElementById('reset-question-form').addEventListener('click', resetQuestionForm);

function renderQuestion(question, index) {
  const card = document.createElement('article');
  card.className = 'bento-card quiz-admin-question';
  const heading = document.createElement('div');
  heading.className = 'quiz-admin-question__head';
  heading.append(
    text('h3', '', `${index + 1}. ${question.questionText}`),
    text('span', 'badge badge--info', `${question.points} point${question.points === 1 ? '' : 's'}`)
  );
  const editQuestion = makeButton('Edit question', () => beginEditQuestion(question));
  const deleteQuestion = makeButton('Delete question', () => removeQuestion(question.questionId));
  const questionActions = document.createElement('div');
  questionActions.className = 'quiz-card-actions';
  questionActions.append(editQuestion, deleteQuestion);
  card.append(heading);
  if (question.explanation) card.append(text('p', 'form-help', `Explanation: ${question.explanation}`));
  card.append(questionActions);

  const optionList = document.createElement('div');
  optionList.className = 'quiz-admin-options';
  for (const option of question.options) {
    const form = document.createElement('form');
    form.className = 'quiz-admin-option';
    const input = document.createElement('input');
    input.className = 'form-control';
    input.type = 'text';
    input.maxLength = 500;
    input.value = option.optionText;
    input.setAttribute('aria-label', `Option text for ${question.questionText}`);
    input.required = true;
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'btn btn-secondary';
    save.textContent = 'Save text';
    const remove = makeButton('Delete', () => deleteOption(option.optionId));
    const correctAction = option.isCorrect
      ? text('span', 'badge badge--low', 'Correct answer')
      : makeButton('Mark correct', () => updateOption(option.optionId, { isCorrect: true }));
    form.append(input, correctAction, save, remove);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      await updateOption(option.optionId, { optionText: input.value });
    });
    optionList.append(form);
  }
  card.append(optionList);

  const addOptionForm = document.createElement('form');
  addOptionForm.className = 'quiz-admin-option';
  const addText = document.createElement('input');
  addText.className = 'form-control';
  addText.type = 'text';
  addText.maxLength = 500;
  addText.placeholder = 'Add another answer option';
  addText.setAttribute('aria-label', 'New option text');
  addText.required = true;
  const correctLabel = document.createElement('label');
  correctLabel.className = 'quiz-correct-choice';
  const correct = document.createElement('input');
  correct.type = 'checkbox';
  correctLabel.append(correct, document.createTextNode('Make correct'));
  const add = document.createElement('button');
  add.type = 'submit';
  add.className = 'btn btn-secondary';
  add.textContent = 'Add option';
  addOptionForm.append(addText, correctLabel, add);
  addOptionForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await apiRequest(`/admin/questions/${encodeURIComponent(question.questionId)}/options`, {
        method: 'POST',
        body: { optionText: addText.value, isCorrect: correct.checked }
      });
      showSuccess('Option added.');
      await loadQuiz(selectedQuizId);
    } catch (error) {
      showError(error);
    }
  });
  card.append(addOptionForm);
  return card;
}

function renderQuestions(questions) {
  questionList.replaceChildren(...questions.map(renderQuestion));
  if (!questions.length) {
    questionList.append(text('p', 'status-card', 'Add at least one complete question before publishing.'));
  }
}

async function updateOption(optionId, data) {
  try {
    await apiRequest(`/admin/options/${encodeURIComponent(optionId)}`, { method: 'PATCH', body: data });
    showSuccess('Option updated.');
    await loadQuiz(selectedQuizId);
  } catch (error) {
    showError(error);
  }
}

async function deleteOption(optionId) {
  if (!window.confirm('Delete this option? Questions must retain two options and one correct answer.')) return;
  try {
    await apiRequest(`/admin/options/${encodeURIComponent(optionId)}`, { method: 'DELETE' });
    showSuccess('Option deleted.');
    await loadQuiz(selectedQuizId);
  } catch (error) {
    showError(error);
  }
}

async function removeQuestion(questionId) {
  if (!window.confirm('Delete this question and its options?')) return;
  try {
    await apiRequest(`/admin/questions/${encodeURIComponent(questionId)}`, { method: 'DELETE' });
    showSuccess('Question deleted.');
    await loadQuiz(selectedQuizId);
    await load();
  } catch (error) {
    showError(error);
  }
}

async function setPublished(quizId, isPublished) {
  try {
    await apiRequest(`/admin/quizzes/${encodeURIComponent(quizId)}/${isPublished ? 'publish' : 'unpublish'}`, {
      method: 'PATCH'
    });
    showSuccess(isPublished ? 'Quiz published.' : 'Quiz unpublished.');
    await load();
  } catch (error) {
    showError(error);
  }
}

async function deleteQuiz(quizId) {
  if (!window.confirm('Delete this quiz? Quizzes with saved attempts cannot be deleted.')) return;
  try {
    await apiRequest(`/admin/quizzes/${encodeURIComponent(quizId)}`, { method: 'DELETE' });
    if (selectedQuizId === quizId) {
      selectedQuizId = '';
      questionManager.hidden = true;
      questionList.replaceChildren();
    }
    showSuccess('Quiz deleted.');
    await load();
  } catch (error) {
    showError(error);
  }
}

load();
