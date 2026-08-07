/// <reference path="../pb_data/types.d.ts" />

// PocketBase's "required" validation on number fields treats 0 as blank,
// so bookmarking at the very start of a video (0:00) was always rejected.
migrate((app) => {
  const collection = app.findCollectionByNameOrId('bookmarks');

  const timestampField = collection.fields.getByName('timestamp');
  timestampField.required = false;

  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('bookmarks');

  const timestampField = collection.fields.getByName('timestamp');
  timestampField.required = true;

  app.save(collection);
});
