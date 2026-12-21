import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import {
  ApiClient,
  createAdminAccount,
  deleteUser,
  pool,
  runLiveE2E,
  uniqueEmail
} from './e2e-support.js';

test('administrator publication, learner completion, and progress persist end to end', {
  skip: !runLiveE2E
}, async () => {
  const adminEmail = uniqueEmail();
  const userEmail = uniqueEmail();
  const categoryName = `E2E category ${randomUUID()}`;
  let categoryId;
  let lessonId;

  try {
    await createAdminAccount(adminEmail);
    const admin = new ApiClient();
    await admin.login(adminEmail);
    const learner = new ApiClient(admin.baseUrl);
    await learner.register({ name: 'E2E Learner', email: userEmail });

    await assert.rejects(
      () => learner.request('/admin/categories'),
      (error) => error.status === 403
    );

    const { category } = await admin.request('/admin/categories', {
      method: 'POST',
      body: { categoryName, description: 'Temporary integration-test category' }
    });
    categoryId = category.categoryId;

    const { lesson } = await admin.request('/admin/lessons', {
      method: 'POST',
      body: {
        categoryId,
        title: 'Temporary published lesson',
        description: 'An isolated end-to-end fixture.',
        content: 'This lesson exists only for a database-backed integration test.',
        difficulty: 'beginner',
        estimatedMinutes: 2
      }
    });
    lessonId = lesson.lessonId;
    assert.equal(lesson.isPublished, false);

    await assert.rejects(
      () => learner.request(`/lessons/${encodeURIComponent(lessonId)}`),
      (error) => error.status === 404
    );
    const hiddenLessons = await learner.request(`/lessons?categoryId=${categoryId}`);
    assert.equal(hiddenLessons.total, 0);

    await admin.request(`/admin/lessons/${encodeURIComponent(lessonId)}/publish`, { method: 'PATCH' });
    const { lesson: published } = await learner.request(`/lessons/${encodeURIComponent(lessonId)}`);
    assert.equal(published.content, 'This lesson exists only for a database-backed integration test.');

    const first = await learner.request(`/lessons/${encodeURIComponent(lessonId)}/complete`, {
      method: 'POST',
      body: {}
    });
    const duplicate = await learner.request(`/lessons/${encodeURIComponent(lessonId)}/complete`, {
      method: 'POST',
      body: {}
    });
    assert.equal(first.completion.alreadyCompleted, false);
    assert.equal(duplicate.completion.alreadyCompleted, true);

    const { progress } = await learner.request('/learning/progress');
    const categoryProgress = progress.categories.find((item) => item.categoryId === categoryId);
    assert.equal(categoryProgress.totalLessons, 1);
    assert.equal(categoryProgress.completedLessons, 1);

    await admin.request(`/admin/lessons/${encodeURIComponent(lessonId)}/unpublish`, { method: 'PATCH' });
    await assert.rejects(
      () => learner.request(`/lessons/${encodeURIComponent(lessonId)}`),
      (error) => error.status === 404
    );
  } finally {
    await deleteUser(userEmail);
    if (lessonId) await pool.query('DELETE FROM lessons WHERE lesson_id = $1', [lessonId]);
    if (categoryId) await pool.query('DELETE FROM categories WHERE category_id = $1', [categoryId]);
    await deleteUser(adminEmail);
  }
});
