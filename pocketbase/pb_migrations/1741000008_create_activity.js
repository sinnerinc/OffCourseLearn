/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const courses = app.findCollectionByNameOrId('courses');

  const collection = new Collection({
    name: 'activity',
    type: 'base',
    fields: [
      {
        name: 'course',
        type: 'relation',
        required: true,
        collectionId: courses.id,
        cascadeDelete: true,
        maxSelect: 1,
      },
      {
        name: 'date',
        type: 'text',
        required: true,
        options: { min: 10, max: 10, pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      },
      {
        name: 'seconds',
        type: 'number',
        required: true,
        options: { min: 0 },
      },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_activity_course_date ON activity (course, date)'],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });

  return app.saveNoValidate(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId('activity');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
