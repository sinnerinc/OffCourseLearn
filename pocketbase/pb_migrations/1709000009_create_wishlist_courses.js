/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const tags = app.findCollectionByNameOrId('tags');

  const collection = new Collection({
    name: 'wishlist_courses',
    type: 'base',
    fields: [
      {
        name: 'name',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'authors',
        type: 'text',
        required: false,
        options: { max: 500 },
      },
      {
        name: 'url',
        type: 'text',
        required: false,
        options: { max: 2000 },
      },
      {
        name: 'price',
        type: 'number',
        required: false,
      },
      {
        name: 'notes',
        type: 'text',
        required: false,
        options: { max: 10000 },
      },
      {
        name: 'tags',
        type: 'relation',
        required: false,
        collectionId: tags.id,
        cascadeDelete: false,
        maxSelect: 999,
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        maxSelect: 1,
        values: ['active', 'archived'],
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
    const collection = app.findCollectionByNameOrId('wishlist_courses');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
