/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const collection = new Collection({
    name: 'sources',
    type: 'base',
    fields: [
      {
        name: 'name',
        type: 'text',
        required: true,
        options: { min: 1, max: 200 },
      },
    ],
    listRule:   '',
    viewRule:   '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });

  return app.saveNoValidate(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId('sources');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
