/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const collection = app.findCollectionByNameOrId('bookmarks');

  collection.fields.add(new Field({
    name: 'note',
    type: 'text',
    required: false,
    options: { max: 100000 },
  }));

  return app.saveNoValidate(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId('bookmarks');
  collection.fields.removeByName('note');
  return app.saveNoValidate(collection);
});
