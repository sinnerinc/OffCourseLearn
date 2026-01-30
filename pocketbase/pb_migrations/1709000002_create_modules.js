/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const courses = app.findCollectionByNameOrId('courses');

  const collection = new Collection({
    name: 'modules',
    type: 'base',
    fields: [
      {
        name: 'title',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'folderPath',
        type: 'text',
        required: true,
        options: { min: 1, max: 1000 },
      },
      {
        name: 'sortOrder',
        type: 'number',
        required: true,
        options: { min: 0 },
      },
      {
        name: 'course',
        type: 'relation',
        required: true,
        options: {
          collectionId: courses.id,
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
    const collection = app.findCollectionByNameOrId('modules');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
