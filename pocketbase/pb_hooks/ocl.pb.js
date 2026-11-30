/// <reference path="../pb_data/types.d.ts" />

// OffCourseLearn custom PocketBase routes.
//
// Note: PocketBase runs every handler in its own isolated context, so each
// handler must be self-contained (no shared top-level helpers/constants).

// GET /api/ocl/setup-status → { needsSetup: boolean }
// Public: tells the login page whether the first admin still has to be created.
routerAdd('GET', '/api/ocl/setup-status', (e) => {
  return e.json(200, { needsSetup: $app.countRecords('users') === 0 });
});

// POST /api/ocl/setup { email, password, passwordConfirm }
// Public, but only works while there are no users at all. Creates the first
// user as admin and adopts any pre-existing ownerless data.
routerAdd('POST', '/api/ocl/setup', (e) => {
  const body = e.requestInfo().body || {};
  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  const passwordConfirm = String(body.passwordConfirm || '');

  if (!email || !password) {
    throw new BadRequestError('Email and password are required.');
  }
  if (password.length < 8) {
    throw new BadRequestError('Password must be at least 8 characters.');
  }
  if (password !== passwordConfirm) {
    throw new BadRequestError('Passwords do not match.');
  }

  $app.runInTransaction((txApp) => {
    if (txApp.countRecords('users') > 0) {
      throw new ForbiddenError('Setup already completed.');
    }

    const record = new Record(txApp.findCollectionByNameOrId('users'));
    record.set('email', email);
    record.setPassword(password);
    record.set('verified', true);
    record.set('role', 'admin');
    txApp.save(record);

    const owned = ['progress', 'notes', 'bookmarks', 'activity', 'other_courses'];
    for (const name of owned) {
      txApp.db()
        .newQuery(`UPDATE ${name} SET user = {:uid} WHERE user = '' OR user IS NULL`)
        .bind({ uid: record.id })
        .execute();
    }
  });

  return e.json(200, { success: true });
});

// POST /api/ocl/lesson-annotations { lessonIds: string[] }
// → { notes: { [lessonId]: count }, bookmarks: { [lessonId]: count } }
// Admin only. Counts notes/bookmarks across ALL users (without exposing their
// contents) so destructive admin actions (rescan, course delete) can warn
// about other users' data.
routerAdd('POST', '/api/ocl/lesson-annotations', (e) => {
  const info = e.requestInfo();
  if (!info.auth || info.auth.getString('role') !== 'admin') {
    throw new ForbiddenError('Only administrators can do this.');
  }

  const raw = (info.body && info.body.lessonIds) || [];
  const ids = [];
  for (const id of raw) {
    if (typeof id === 'string' && /^[a-zA-Z0-9_]{1,50}$/.test(id)) ids.push(id);
  }

  const result = { notes: {}, bookmarks: {} };
  if (ids.length === 0) {
    return e.json(200, result);
  }

  for (const table of ['notes', 'bookmarks']) {
    const rows = arrayOf(new DynamicModel({ lesson: '', total: 0 }));
    $app.db()
      .select('lesson', 'COUNT(*) AS total')
      .from(table)
      .where($dbx.in('lesson', ...ids))
      .groupBy('lesson')
      .all(rows);
    for (const row of rows) {
      result[table][row.lesson] = row.total;
    }
  }

  return e.json(200, result);
}, $apis.requireAuth('users'));
