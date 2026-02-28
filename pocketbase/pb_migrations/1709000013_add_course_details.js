/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const courses    = app.findCollectionByNameOrId('courses');
  const sources    = app.findCollectionByNameOrId('sources');
  const currencies = app.findCollectionByNameOrId('currencies');

  courses.fields.add(new Field({
    name: 'source',
    type: 'relation',
    required: false,
    collectionId: sources.id,
    cascadeDelete: false,
    maxSelect: 1,
  }));

  courses.fields.add(new Field({
    name: 'originalUrl',
    type: 'text',
    required: false,
    options: { max: 2000 },
  }));

  courses.fields.add(new Field({
    name: 'cost',
    type: 'number',
    required: false,
  }));

  courses.fields.add(new Field({
    name: 'currency',
    type: 'relation',
    required: false,
    collectionId: currencies.id,
    cascadeDelete: false,
    maxSelect: 1,
  }));

  courses.fields.add(new Field({
    name: 'availableTill',
    type: 'date',
    required: false,
  }));

  return app.saveNoValidate(courses);
}, (app) => {
  const courses = app.findCollectionByNameOrId('courses');

  for (const name of ['source', 'originalUrl', 'cost', 'currency', 'availableTill']) {
    courses.fields.removeByName(name);
  }

  return app.saveNoValidate(courses);
});
