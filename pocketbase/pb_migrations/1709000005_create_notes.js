/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const lessons = app.findCollectionByNameOrId('lessons');

  const collection = new Collection({
    name: 'notes',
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
        name: 'content',
        type: 'text',
        required: false,
        options: { max: 100000 },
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
    const collection = app.findCollectionByNameOrId('notes');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
