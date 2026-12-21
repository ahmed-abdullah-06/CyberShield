import test from 'node:test';
import assert from 'node:assert/strict';
import { createLearningRepository } from '../src/repositories/learning.repository.js';

test('published lesson lists are filtered and progress joins are user-scoped', async () => {
  const calls = [];
  const pool = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('COUNT(*)')) return { rows: [{ total_count: '1' }] };
      return { rows: [{ lesson_id: 'lesson-1', completed: false }] };
    }
  };
  const repository = createLearningRepository({ pool });

  const result = await repository.listPublishedLessons({
    userId: 'user-1',
    categoryId: 2,
    limit: 10,
    offset: 0
  });

  assert.equal(result.total, 1);
  assert.match(calls[0].sql, /l\.is_published = TRUE/);
  assert.match(calls[1].sql, /l\.is_published = TRUE/);
  assert.match(calls[1].sql, /lp\.user_id = \$1/);
  assert.deepEqual(calls[0].params, [2]);
  assert.deepEqual(calls[1].params, ['user-1', 2, 10, 0]);
});

test('completion insert is unique per user and duplicate requests return the existing completion', async () => {
  const calls = [];
  let inserted = null;
  const pool = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('INSERT INTO lesson_progress')) {
        if (inserted) return { rows: [] };
        inserted = { progress_id: 'progress-1', completed_at: '2026-01-02T00:00:00Z' };
        return { rows: [inserted] };
      }
      if (sql.includes('FROM lesson_progress')) {
        return { rows: inserted ? [inserted] : [] };
      }
      throw new Error('Unexpected SQL');
    }
  };
  const repository = createLearningRepository({ pool });

  const first = await repository.completePublishedLesson('lesson-1', 'user-1');
  const duplicate = await repository.completePublishedLesson('lesson-1', 'user-1');

  assert.equal(first.created, true);
  assert.equal(duplicate.created, false);
  assert.equal(calls.filter((call) => call.sql.includes('INSERT INTO lesson_progress')).length, 2);
  assert.match(calls[0].sql, /ON CONFLICT \(user_id, lesson_id\) DO NOTHING/);
  assert.deepEqual(calls[0].params, ['user-1', 'lesson-1']);
  assert.deepEqual(calls[2].params, ['user-1', 'lesson-1']);
});

test('progress totals count published lessons only', async () => {
  let call;
  const repository = createLearningRepository({
    pool: {
      async query(sql, params) {
        call = { sql, params };
        return { rows: [{ category_id: 1, total_lessons: 2, completed_lessons: 1 }] };
      }
    }
  });
  await repository.getProgressForUser('user-1');
  assert.match(call.sql, /l\.is_published = TRUE/);
  assert.deepEqual(call.params, ['user-1']);
});

test('lesson detail query excludes drafts and scopes completion to the current user', async () => {
  let call;
  const repository = createLearningRepository({
    pool: {
      async query(sql, params) {
        call = { sql, params };
        return { rows: [] };
      }
    }
  });
  const lesson = await repository.findPublishedLessonForUser('lesson-1', 'user-1');

  assert.equal(lesson, null);
  assert.match(call.sql, /l\.is_published = TRUE/);
  assert.match(call.sql, /lp\.user_id = \$2/);
  assert.deepEqual(call.params, ['lesson-1', 'user-1']);
});
