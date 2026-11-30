/// <reference path="../pb_data/types.d.ts" />

// Multi-user support.
//
// - users: adds `role` (user | admin), `avatar` and per-user `settings` (JSON).
//   The first user (oldest) becomes admin; any others become regular users.
// - Per-user collections (progress, notes, bookmarks, activity, other_courses)
//   get an owner `user` relation. Existing rows are assigned to the first user.
// - Course status moves from `courses.status` (global) into a new per-user
//   `course_states` collection; `courses.status` is removed.
// - API rules are locked down:
//     * shared catalogue (courses/modules/lessons, currencies): read = any
//       signed-in user, write = admin
//     * tags/sources: read + create = any signed-in user, edit/delete = admin
//     * per-user data: only the owner can see or change it
//     * users: self or admin can view; only admins create/delete users or
//       change roles, and an admin can never change their own role (so there
//       is always at least one admin left).

const AUTH = '@request.auth.id != ""';
const ADMIN = '@request.auth.role = "admin"';
const OWN = 'user = @request.auth.id';
const OWN_CREATE = '@request.auth.id != "" && @request.body.user = @request.auth.id';
const OWN_UPDATE =
  'user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id)';

const OWNED_COLLECTIONS = ['progress', 'notes', 'bookmarks', 'activity', 'other_courses'];

function setRules(collection, rules) {
  collection.listRule = rules.list;
  collection.viewRule = rules.view;
  collection.createRule = rules.create;
  collection.updateRule = rules.update;
  collection.deleteRule = rules.delete;
}

const SHARED_ADMIN_WRITE = { list: AUTH, view: AUTH, create: ADMIN, update: ADMIN, delete: ADMIN };
const SHARED_USER_CREATE = { list: AUTH, view: AUTH, create: AUTH, update: ADMIN, delete: ADMIN };
const OWNED = { list: OWN, view: OWN, create: OWN_CREATE, update: OWN_UPDATE, delete: OWN };
const OPEN = { list: '', view: '', create: '', update: '', delete: '' };

migrate((app) => {
  // ── users ────────────────────────────────────────────────────────────────
  const users = app.findCollectionByNameOrId('users');

  if (!users.fields.getByName('role')) {
    users.fields.add(new Field({
      name: 'role',
      type: 'select',
      required: false,
      maxSelect: 1,
      values: ['user', 'admin'],
    }));
  }
  if (!users.fields.getByName('avatar')) {
    users.fields.add(new Field({
      name: 'avatar',
      type: 'file',
      required: false,
      maxSelect: 1,
      maxSize: 5 * 1024 * 1024,
      mimeTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      thumbs: ['64x64', '256x256'],
    }));
  }
  if (!users.fields.getByName('settings')) {
    users.fields.add(new Field({
      name: 'settings',
      type: 'json',
      required: false,
      maxSize: 0,
    }));
  }

  users.listRule = `id = @request.auth.id || ${ADMIN}`;
  users.viewRule = `id = @request.auth.id || ${ADMIN}`;
  users.createRule = ADMIN;
  users.updateRule =
    `(id = @request.auth.id && @request.body.role:isset = false) || ` +
    `(${ADMIN} && (id != @request.auth.id || @request.body.role:isset = false))`;
  users.deleteRule = `${ADMIN} && id != @request.auth.id`;
  users.manageRule = `id = @request.auth.id || ${ADMIN}`;
  app.save(users);

  // Pick the first (oldest) user as the owner of all existing data.
  const sort = users.fields.getByName('created') ? '+created' : '';
  const firstUsers = app.findRecordsByFilter('users', '1=1', sort, 1, 0);
  const firstUserId = firstUsers.length > 0 ? firstUsers[0].id : '';

  if (firstUserId) {
    app.db()
      .newQuery("UPDATE users SET role = 'admin' WHERE id = {:id}")
      .bind({ id: firstUserId })
      .execute();
    app.db()
      .newQuery("UPDATE users SET role = 'user' WHERE id != {:id} AND (role = '' OR role IS NULL)")
      .bind({ id: firstUserId })
      .execute();
  }

  // ── owner field on per-user collections ─────────────────────────────────
  for (const name of OWNED_COLLECTIONS) {
    const col = app.findCollectionByNameOrId(name);
    if (!col.fields.getByName('user')) {
      col.fields.add(new Field({
        name: 'user',
        type: 'relation',
        required: false,
        collectionId: users.id,
        cascadeDelete: true,
        maxSelect: 1,
      }));
      app.save(col);
    }

    if (firstUserId) {
      app.db()
        .newQuery(`UPDATE ${name} SET user = {:uid} WHERE user = '' OR user IS NULL`)
        .bind({ uid: firstUserId })
        .execute();
    }

    const fresh = app.findCollectionByNameOrId(name);
    setRules(fresh, OWNED);

    const indexes = (fresh.indexes || []).filter(
      (idx) => !idx.includes('idx_activity_course_date') && !idx.includes(`idx_${name}_user`)
    );
    if (name === 'activity') {
      indexes.push('CREATE UNIQUE INDEX idx_activity_user_course_date ON activity (user, course, date)');
    } else if (name === 'other_courses') {
      indexes.push('CREATE INDEX idx_other_courses_user ON other_courses (user, category)');
    } else {
      indexes.push(`CREATE INDEX idx_${name}_user_lesson ON ${name} (user, lesson)`);
    }
    fresh.indexes = indexes;
    app.save(fresh);
  }

  // ── per-user course status ───────────────────────────────────────────────
  const courses = app.findCollectionByNameOrId('courses');

  const courseStates = new Collection({
    name: 'course_states',
    type: 'base',
    fields: [
      {
        name: 'user',
        type: 'relation',
        required: true,
        collectionId: users.id,
        cascadeDelete: true,
        maxSelect: 1,
      },
      {
        name: 'course',
        type: 'relation',
        required: true,
        collectionId: courses.id,
        cascadeDelete: true,
        maxSelect: 1,
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        maxSelect: 1,
        values: ['not_started', 'in_progress', 'completed', 'archived'],
      },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_course_states_user_course ON course_states (user, course)'],
  });
  setRules(courseStates, OWNED);
  app.save(courseStates);

  if (firstUserId && courses.fields.getByName('status')) {
    const freshStates = app.findCollectionByNameOrId('course_states');
    const allCourses = app.findAllRecords('courses');
    for (const course of allCourses) {
      const status = course.getString('status');
      if (!status || status === 'not_started') continue;
      const rec = new Record(freshStates);
      rec.set('user', firstUserId);
      rec.set('course', course.id);
      rec.set('status', status);
      app.save(rec);
    }
  }

  const freshCourses = app.findCollectionByNameOrId('courses');
  if (freshCourses.fields.getByName('status')) {
    freshCourses.fields.removeByName('status');
  }
  setRules(freshCourses, SHARED_ADMIN_WRITE);
  app.save(freshCourses);

  // ── shared catalogue rules ───────────────────────────────────────────────
  for (const name of ['modules', 'lessons', 'currencies']) {
    const col = app.findCollectionByNameOrId(name);
    setRules(col, SHARED_ADMIN_WRITE);
    app.save(col);
  }
  for (const name of ['tags', 'sources']) {
    const col = app.findCollectionByNameOrId(name);
    setRules(col, SHARED_USER_CREATE);
    app.save(col);
  }
}, (app) => {
  // ── rollback ──────────────────────────────────────────────────────────────
  const users = app.findCollectionByNameOrId('users');

  // Restore global course status from the first admin's course states.
  const courses = app.findCollectionByNameOrId('courses');
  if (!courses.fields.getByName('status')) {
    courses.fields.add(new Field({
      name: 'status',
      type: 'select',
      required: false,
      maxSelect: 1,
      values: ['not_started', 'in_progress', 'completed', 'archived'],
    }));
  }
  setRules(courses, OPEN);
  app.save(courses);
  app.db().newQuery("UPDATE courses SET status = 'not_started' WHERE status = '' OR status IS NULL").execute();

  try {
    const admins = app.findRecordsByFilter('users', 'role = "admin"', '', 1, 0);
    const states = app.findCollectionByNameOrId('course_states');
    if (admins.length > 0) {
      const adminStates = app.findRecordsByFilter('course_states', 'user = {:uid}', '', 0, 0, { uid: admins[0].id });
      for (const s of adminStates) {
        app.db()
          .newQuery('UPDATE courses SET status = {:status} WHERE id = {:id}')
          .bind({ status: s.getString('status'), id: s.getString('course') })
          .execute();
      }
    }
    app.delete(states);
  } catch (_) {
    // course_states already gone
  }

  for (const name of OWNED_COLLECTIONS) {
    const col = app.findCollectionByNameOrId(name);
    col.indexes = (col.indexes || []).filter(
      (idx) => !idx.includes('idx_activity_user_course_date') && !idx.includes(`idx_${name}_user`)
    );
    if (name === 'activity') {
      col.indexes.push('CREATE INDEX idx_activity_course_date ON activity (course, date)');
    }
    setRules(col, OPEN);
    app.save(col);

    const fresh = app.findCollectionByNameOrId(name);
    if (fresh.fields.getByName('user')) {
      fresh.fields.removeByName('user');
      app.save(fresh);
    }
  }

  for (const name of ['modules', 'lessons', 'currencies', 'tags', 'sources']) {
    const col = app.findCollectionByNameOrId(name);
    setRules(col, OPEN);
    app.save(col);
  }

  for (const field of ['role', 'avatar', 'settings']) {
    if (users.fields.getByName(field)) users.fields.removeByName(field);
  }
  users.listRule = '';
  users.viewRule = '';
  users.createRule = '';
  users.updateRule = '';
  users.deleteRule = '';
  users.manageRule = null;
  app.save(users);
});
