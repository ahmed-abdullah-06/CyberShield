import { apiRequest } from './api.js';

const params = new URLSearchParams(window.location.search);
const quizId = params.get('id');
const attemptId = params.get('attemptId');
const message = document.getElementById('quiz-message');
const startCard = document.getElementById('quiz-start-card');
const startButton = document.getElementById('start-quiz');
const quizForm = document.getElementById('quiz-form');
const questionList = document.getElementById('quiz-questions');
const resultPanel = document.getElementById('quiz-result');
let activeAttempt = null;
let activeQuiz = null;

function showError(error) {
  if (error.status === 401) {
    window.location.assign('/login.html');
    return;
  }
  message.textContent = error.message;
  message.className = 'auth-message alert alert--error';
  message.setAttribute('role', 'alert');
}

function setMessage(text, kind = 'info') {
  message.textContent = text;
  message.className = `auth-message alert alert--${kind}`;
  message.setAttribute('role', kind === 'error' ? 'alert' : 'status');
}

function createText(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function renderQuiz(quiz) {
  activeQuiz = quiz;
  document.getElementById('quiz-title').textContent = quiz.title;
  document.getElementById('quiz-description').textContent = quiz.description || 'Choose one answer for every question.';
  document.getElementById('quiz-difficulty').textContent = quiz.difficulty;
  document.getElementById('quiz-question-count').textContent =
    `${quiz.questionCount} question${quiz.questionCount === 1 ? '' : 's'} · single answer per question`;
  startCard.hidden = false;
}

function renderAttemptQuestions(quiz) {
  activeQuiz = quiz;
  const fieldsets = quiz.questions.map((question, index) => {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'quiz-question';
    const legend = document.createElement('legend');
    legend.textContent = `${index + 1}. ${question.questionText}`;
    const points = createText('p', 'quiz-question__points', `${question.points} point${question.points === 1 ? '' : 's'}`);
    const options = document.createElement('div');
    options.className = 'quiz-option-list';

    for (const option of question.options) {
      const label = document.createElement('label');
      label.className = 'quiz-option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = question.questionId;
      input.value = option.optionId;
      input.required = true;
      input.addEventListener('change', () => {
        for (const sibling of options.querySelectorAll('.quiz-option')) {
          sibling.classList.remove('quiz-option--selected');
        }
        label.classList.add('quiz-option--selected');
      });
      label.append(input, createText('span', '', option.optionText));
      options.append(label);
    }

    fieldset.append(legend, points, options);
    return fieldset;
  });
  questionList.replaceChildren(...fieldsets);
  startCard.hidden = true;
  quizForm.hidden = false;
}

function renderResult(result) {
  activeAttempt = null;
  startCard.hidden = true;
  quizForm.hidden = true;
  resultPanel.hidden = false;
  document.getElementById('quiz-title').textContent = result.title;
  document.getElementById('quiz-description').textContent = 'Submitted result and answer explanations';
  document.getElementById('quiz-difficulty').textContent = result.difficulty;
  const passText = result.passed === null ? '' : result.passed ? ' Passed.' : ' Not passed.';
  document.getElementById('quiz-result-summary').textContent =
    `${result.score.toFixed(2)}% — ${result.correctAnswers} of ${result.totalQuestions} correct.${passText}`;

  const cards = result.questions.map((question, index) => {
    const card = document.createElement('section');
    card.className = 'quiz-question';
    const heading = document.createElement('h3');
    heading.textContent = `${index + 1}. ${question.questionText}`;
    const options = document.createElement('div');
    options.className = 'quiz-option-list';

    for (const option of question.options) {
      const choice = document.createElement('div');
      const selected = option.optionId === question.selectedOptionId;
      choice.className = `quiz-option${option.isCorrect ? ' quiz-option--correct' : ''}${selected && !question.isCorrect ? ' quiz-option--incorrect' : ''}`;
      const text = document.createElement('span');
      text.textContent = option.optionText;
      const status = document.createElement('span');
      status.className = 'quiz-option-status';
      if (selected && question.isCorrect) {
        status.textContent = 'Your selection — correct answer';
      } else if (selected) {
        status.textContent = 'Your selection — incorrect';
      } else if (option.isCorrect) {
        status.textContent = 'Correct answer';
      } else {
        status.textContent = 'Not selected';
      }
      choice.append(text, status);
      options.append(choice);
    }

    card.append(heading, options);
    if (question.explanation) {
      card.append(createText('p', 'quiz-feedback', question.explanation));
    }
    return card;
  });
  document.getElementById('quiz-result-questions').replaceChildren(...cards);
}

async function startQuiz() {
  startButton.disabled = true;
  setMessage('Starting quiz…', 'info');
  try {
    const data = await apiRequest(`/quizzes/${encodeURIComponent(quizId)}/attempts`, {
      method: 'POST',
      body: {}
    });
    activeAttempt = data.attempt;
    renderAttemptQuestions(data.attempt.quiz);
    setMessage('Select one answer for every question, then submit.', 'info');
  } catch (error) {
    showError(error);
  } finally {
    startButton.disabled = false;
  }
}

quizForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!activeAttempt || !activeQuiz) return;
  const answers = activeQuiz.questions.map((question) => {
    const selected = quizForm.querySelector(`input[name="${CSS.escape(question.questionId)}"]:checked`);
    return selected ? { questionId: question.questionId, selectedOptionId: selected.value } : null;
  });
  if (answers.some((answer) => answer === null)) {
    setMessage('Select one answer for every question before submitting.', 'error');
    return;
  }

  const submitButton = quizForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setMessage('Submitting your answers…', 'info');
  try {
    const data = await apiRequest(`/quiz-attempts/${encodeURIComponent(activeAttempt.attemptId)}/submit`, {
      method: 'POST',
      body: { answers }
    });
    renderResult(data.result);
    window.history.replaceState(null, '', `/quiz.html?attemptId=${encodeURIComponent(data.result.attemptId)}`);
    setMessage('Your score was calculated and saved by the server.', 'success');
  } catch (error) {
    if (error.code === 'ATTEMPT_ALREADY_SUBMITTED') {
      try {
        const data = await apiRequest(`/quiz-attempts/${encodeURIComponent(activeAttempt.attemptId)}`);
        renderResult(data.result);
        window.history.replaceState(null, '', `/quiz.html?attemptId=${encodeURIComponent(data.result.attemptId)}`);
        setMessage('This attempt was already submitted. The saved result is shown below.', 'info');
        return;
      } catch (loadError) {
        showError(loadError);
      }
    } else {
      showError(error);
    }
  } finally {
    submitButton.disabled = false;
  }
});

startButton.addEventListener('click', startQuiz);

async function load() {
  setMessage('Loading quiz…', 'info');
  try {
    if (attemptId) {
      const data = await apiRequest(`/quiz-attempts/${encodeURIComponent(attemptId)}`);
      renderResult(data.result);
      message.textContent = '';
      return;
    }
    if (!quizId) {
      setMessage('Choose a quiz from the quiz list to continue.', 'error');
      return;
    }
    const data = await apiRequest(`/quizzes/${encodeURIComponent(quizId)}`);
    renderQuiz(data.quiz);
    message.textContent = '';
  } catch (error) {
    showError(error);
  }
}

load();
