/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // Check if users collection already exists
  try {
    app.findCollectionByNameOrId('users');
    return; // already exists, skip
  } catch (_) {
    // doesn't exist, create it
  }

  const collection = new Collection({
    name: 'users',
    type: 'auth',
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
    fields: [
      {
        name: 'name',
        type: 'text',
        required: false,
        options: { max: 200 },
      },
    ],
  });

  return app.saveNoValidate(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId('users');
    return app.delete(collection);
  } catch (_) {
    // already missing → ok
  }
});
