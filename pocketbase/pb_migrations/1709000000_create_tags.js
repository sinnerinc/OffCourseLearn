/// <reference path="../pb_data/types.d.ts" />
migrate((app) => { //migrate up
  const collection = new Collection({
    name: 'tags',
    type: 'base',
    fields: [
      {
        name: 'name',
        type: 'text',
        required: true,
        options: { min: 1, max: 50 },
      },
      {
        name: 'color',
        type: 'text',
        required: true,
        options: { min: 4, max: 9 },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });

  return app.save(collection);
}, (app) => { //migrate down
  const collection = app.findCollectionByNameOrId('tags');
  return app.delete(collection);
});
