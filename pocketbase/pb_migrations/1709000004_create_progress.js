/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const lessons = app.findCollectionByNameOrId('lessons');

  const collection = new Collection({
    name: 'progress',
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
        name: 'completed',
        type: 'bool',
        required: false,
      },
      {
        name: 'watchedSeconds',
        type: 'number',
        required: false,
        options: { min: 0 },
      },
      {
        name: 'lastWatched',
        type: 'date',
        required: false,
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
    const collection = app.findCollectionByNameOrId('progress');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
