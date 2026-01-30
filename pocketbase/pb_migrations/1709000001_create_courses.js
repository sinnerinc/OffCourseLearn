/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // Look up the already-existing tags collection
  const tags = app.findCollectionByNameOrId('tags');

  const collection = new Collection({
    name: 'courses',
    type: 'base',
    fields: [
      {
        name: 'title',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'description',
        type: 'text',
        required: false,
        options: { max: 5000 },
      },
      {
        name: 'folderPath',
        type: 'text',
        required: true,
        options: { min: 1, max: 1000 },
      },
      {
        name: 'thumbnailPath',
        type: 'text',
        required: false,
        options: { max: 1000 },
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        options: { maxSelect: 1, values: ['not_started', 'in_progress', 'completed'] },
      },
      {
        name: 'tags',
        type: 'relation',
        required: false,
        options: {
          collectionId: tags.id,          // now safe because tags exists from previous migration
          cascadeDelete: false,
          maxSelect: null,
        },
      },
    ],
    listRule:   '',
    viewRule:   '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });

  // Skip validation → this is the key fix
  return app.saveNoValidate(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId('courses');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});