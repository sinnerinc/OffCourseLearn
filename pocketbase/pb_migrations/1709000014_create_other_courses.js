/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const tags       = app.findCollectionByNameOrId('tags');
  const currencies = app.findCollectionByNameOrId('currencies');
  const sources    = app.findCollectionByNameOrId('sources');

  const collection = new Collection({
    name: 'other_courses',
    type: 'base',
    fields: [
      {
        name: 'name',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'slug',
        type: 'text',
        required: false,
        options: { max: 200 },
      },
      {
        name: 'description',
        type: 'text',
        required: false,
        options: { max: 5000 },
      },
      {
        name: 'source',
        type: 'relation',
        required: false,
        collectionId: sources.id,
        cascadeDelete: false,
        maxSelect: 1,
      },
      {
        name: 'originalUrl',
        type: 'text',
        required: false,
        options: { max: 2000 },
      },
      {
        name: 'cost',
        type: 'number',
        required: false,
      },
      {
        name: 'currency',
        type: 'relation',
        required: false,
        collectionId: currencies.id,
        cascadeDelete: false,
        maxSelect: 1,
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
        name: 'availableTill',
        type: 'date',
        required: false,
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
    const collection = app.findCollectionByNameOrId('other_courses');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
