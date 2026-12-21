import { apiRequest } from './api.js';

function wireForm(form, endpoint, onSuccess) {
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = document.getElementById('auth-message');
    const submit = form.querySelector('button[type="submit"]');
    const body = {
      name: form.elements.name?.value,
      email: form.elements.email?.value,
      password: form.elements.password?.value
    };

    message.textContent = 'Submitting…';
    message.className = 'auth-message';
    message.setAttribute('role', 'status');
    submit.disabled = true;

    try {
      await apiRequest('/auth/csrf');
      const data = await apiRequest(endpoint, { method: 'POST', body });
      onSuccess(data);
    } catch (error) {
      message.textContent = error.message;
      message.classList.add('alert', 'alert--error');
      message.setAttribute('role', 'alert');
    } finally {
      submit.disabled = false;
    }
  });
}

wireForm(document.getElementById('login-form'), '/auth/login', () => {
  window.location.assign('/dashboard.html');
});

wireForm(document.getElementById('register-form'), '/auth/register', () => {
  window.location.assign('/dashboard.html');
});
