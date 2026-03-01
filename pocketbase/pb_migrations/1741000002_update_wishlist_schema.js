/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const sources    = app.findCollectionByNameOrId('sources');
  const currencies = app.findCollectionByNameOrId('currencies');

  const col = app.findCollectionByNameOrId('wishlist_courses');

  // Remove old fields
  col.fields.removeByName('authors');
  col.fields.removeByName('url');
  col.fields.removeByName('price');

  // Add new fields (appended after existing ones)
  col.fields.add(new Field({
    name: 'description',
    type: 'text',
    required: false,
    options: { max: 5000 },
  }));

  col.fields.add(new Field({
    name: 'source',
    type: 'relation',
    required: false,
    collectionId: sources.id,
    cascadeDelete: false,
    maxSelect: 1,
  }));

  col.fields.add(new Field({
    name: 'originalUrl',
    type: 'text',
    required: false,
    options: { max: 2000 },
  }));

  col.fields.add(new Field({
    name: 'cost',
    type: 'number',
    required: false,
  }));

  col.fields.add(new Field({
    name: 'currency',
    type: 'relation',
    required: false,
    collectionId: currencies.id,
    cascadeDelete: false,
    maxSelect: 1,
  }));

  return app.saveNoValidate(col);
}, (app) => {
  const tags       = app.findCollectionByNameOrId('tags');
  const col        = app.findCollectionByNameOrId('wishlist_courses');

  col.fields.removeByName('description');
  col.fields.removeByName('source');
  col.fields.removeByName('originalUrl');
  col.fields.removeByName('cost');
  col.fields.removeByName('currency');

  col.fields.add(new Field({ name: 'authors',  type: 'text',   required: false, options: { max: 500 } }));
  col.fields.add(new Field({ name: 'url',       type: 'text',   required: false, options: { max: 2000 } }));
  col.fields.add(new Field({ name: 'price',     type: 'number', required: false }));

  return app.saveNoValidate(col);
});
