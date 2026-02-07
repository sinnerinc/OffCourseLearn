/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const courses = app.findCollectionByNameOrId('courses');
  courses.indexes = courses.indexes || [];
  courses.indexes.push('CREATE UNIQUE INDEX idx_courses_slug ON courses (slug)');
  const cSlugField = courses.fields.getByName('slug');
  cSlugField.required = true;
  app.save(courses);

  const lessons = app.findCollectionByNameOrId('lessons');
  const lSlugField = lessons.fields.getByName('slug');
  lSlugField.required = true;
  app.save(lessons);

}, (app) => {
  try {
    const courses = app.findCollectionByNameOrId('courses');
    courses.indexes = (courses.indexes || []).filter(
      (idx) => !idx.includes('idx_courses_slug')
    );
    const cSlugField = courses.fields.getByName('slug');
    cSlugField.required = false;
    app.save(courses);
  } catch (e) {}

  try {
    const lessons = app.findCollectionByNameOrId('lessons');
    const lSlugField = lessons.fields.getByName('slug');
    lSlugField.required = false;
    app.save(lessons);
  } catch (e) {}
});
