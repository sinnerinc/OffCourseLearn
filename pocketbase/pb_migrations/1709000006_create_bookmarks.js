/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const lessons = app.findCollectionByNameOrId('lessons');

  const collection = new Collection({
    name: 'bookmarks',
    type: 'base',
    fields: [
      {
        name: 'lesson',
        type: 'relation',
        required: true,
        options: {
          collectionId: lessons.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
      },
      {
        name: 'timestamp',
        type: 'number',
        required: true,
        options: { min: 0 },
      },
      {
        name: 'label',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });

  return app.saveNoValidate(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId('bookmarks');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
