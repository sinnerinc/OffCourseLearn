/// <reference path="../pb_data/types.d.ts" />

// Ensure the users collection has permissive list/create rules so that
// our setup-status API can count users without admin credentials.
migrate((app) => {
  let collection;
  try {
    collection = app.findCollectionByNameOrId('users');
  } catch (_) {
    return; // no users collection at all → nothing to fix
  }

  collection.listRule   = '';
  collection.createRule = '';

  return app.saveNoValidate(collection);
}, (app) => {
  // rollback: restore previous restrictive rules
  try {
    const collection = app.findCollectionByNameOrId('users');
    collection.listRule   = 'id = @request.auth.id';
    collection.createRule = '';
    return app.saveNoValidate(collection);
  } catch (_) {
    // ok
  }
});
