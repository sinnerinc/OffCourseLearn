/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const courses = app.findCollectionByNameOrId('courses');
  courses.fields.add(new Field({
    name: 'slug',
    type: 'text',
    required: false,
    options: { max: 60 },
  }));
  app.save(courses);

  // Backfill course slugs with their id
  app.db().newQuery('UPDATE courses SET slug = id').execute();

  const lessons = app.findCollectionByNameOrId('lessons');
  lessons.fields.add(new Field({
    name: 'slug',
    type: 'text',
    required: false,
    options: { max: 60 },
  }));
  app.save(lessons);

  // Backfill lesson slugs with their id
  app.db().newQuery('UPDATE lessons SET slug = id').execute();

}, (app) => {
  try {
    const courses = app.findCollectionByNameOrId('courses');
    courses.fields.removeByName('slug');
    app.save(courses);
  } catch (e) {}

  try {
    const lessons = app.findCollectionByNameOrId('lessons');
    lessons.fields.removeByName('slug');
    app.save(lessons);
  } catch (e) {}
});
