/// <reference path="../pb_data/types.d.ts" />

// Fix: courses.tags was created with maxSelect: null which PocketBase treats
// as single-select. Update to maxSelect: 999 to allow multiple tags.
migrate((app) => {
  const courses = app.findCollectionByNameOrId('courses');
  const tagsField = courses.fields.getByName('tags');
  tagsField.maxSelect = 999;
  return app.saveNoValidate(courses);
}, (app) => {
  const courses = app.findCollectionByNameOrId('courses');
  const tagsField = courses.fields.getByName('tags');
  tagsField.maxSelect = null;
  return app.saveNoValidate(courses);
});
