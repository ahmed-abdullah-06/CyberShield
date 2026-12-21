import { apiRequest } from './api.js';

const message = document.getElementById('profile-message');
const form = document.getElementById('profile-form');

function report(text, kind) {
  message.textContent = text;
  message.className = `auth-message alert alert--${kind}`;
  message.setAttribute('role', kind === 'error' ? 'alert' : 'status');
}

try {
  report('Loading your profile…', 'info');
  const { user } = await apiRequest('/auth/me');
  document.getElementById('profile-name').textContent = user.name;
  document.getElementById('profile-email').textContent = user.email;
  document.getElementById('profile-role').textContent = user.role || user.role_name;
  document.getElementById('profile-status').textContent = user.isActive ? 'Active' : 'Suspended';
  document.getElementById('profile-id').textContent = user.id || user.user_id;
  document.getElementById('profile-joined').textContent = new Date(user.created_at).toLocaleDateString();
  form.elements.name.value = user.name;
  form.elements.email.value = user.email;
  message.textContent = '';
} catch (error) {
  if (error.status === 401 || error.status === 403) {
    window.location.assign('/login.html');
  } else {
    report(error.message, 'error');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;

  try {
    const { user } = await apiRequest('/users/me/profile', {
      method: 'PATCH',
      body: {
        name: form.elements.name.value,
        email: form.elements.email.value
      }
    });
    document.getElementById('profile-name').textContent = user.name;
    document.getElementById('profile-email').textContent = user.email;
    report('Profile updated.', 'success');
  } catch (error) {
    report(error.message, 'error');
  } finally {
    submit.disabled = false;
  }
});

document.getElementById('logout-button')?.addEventListener('click', async () => {
  try {
    await apiRequest('/auth/logout', { method: 'POST', body: {} });
    window.location.assign('/login.html');
  } catch (error) {
    report(error.message, 'error');
  }
});
