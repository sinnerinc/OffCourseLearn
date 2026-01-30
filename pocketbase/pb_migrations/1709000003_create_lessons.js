/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const modules = app.findCollectionByNameOrId('modules');

  const collection = new Collection({
    name: 'lessons',
    type: 'base',
    fields: [
      {
        name: 'title',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'filePath',
        type: 'text',
        required: true,
        options: { min: 1, max: 1000 },
      },
      {
        name: 'duration',
        type: 'number',
        required: false,
        options: { min: 0 },
      },
      {
        name: 'sortOrder',
        type: 'number',
        required: true,
        options: { min: 0 },
      },
      {
        name: 'module',
        type: 'relation',
        required: true,
        options: {
          collectionId: modules.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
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
    const collection = app.findCollectionByNameOrId('lessons');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
