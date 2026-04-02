/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const collection = app.findCollectionByNameOrId('courses');

  const statusField = collection.fields.getByName('status');
  statusField.values = ['not_started', 'in_progress', 'completed', 'archived'];

  app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('courses');

  const statusField = collection.fields.getByName('status');
  statusField.values = ['not_started', 'in_progress', 'completed'];

  app.save(collection);
});
