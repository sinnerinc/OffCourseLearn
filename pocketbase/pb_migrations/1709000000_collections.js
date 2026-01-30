/// <reference path="../pb_data/types.d.ts" />
migrate((db) => {
  const dao = new Dao(db);

  // Create tags collection
  const tags = new Collection({
    name: 'tags',
    type: 'base',
    schema: [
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
  dao.saveCollection(tags);

  // Create courses collection
  const courses = new Collection({
    name: 'courses',
    type: 'base',
    schema: [
      {
        name: 'title',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'description',
        type: 'text',
        required: false,
        options: { max: 5000 },
      },
      {
        name: 'folderPath',
        type: 'text',
        required: true,
        options: { min: 1, max: 1000 },
      },
      {
        name: 'thumbnailPath',
        type: 'text',
        required: false,
        options: { max: 1000 },
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        options: { maxSelect: 1, values: ['not_started', 'in_progress', 'completed'] },
      },
      {
        name: 'tags',
        type: 'relation',
        required: false,
        options: { collectionId: tags.id, cascadeDelete: false, maxSelect: null },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  dao.saveCollection(courses);

  // Create modules collection
  const modules = new Collection({
    name: 'modules',
    type: 'base',
    schema: [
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
        options: { collectionId: courses.id, cascadeDelete: true, maxSelect: 1 },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  dao.saveCollection(modules);

  // Create lessons collection
  const lessons = new Collection({
    name: 'lessons',
    type: 'base',
    schema: [
      {
        name: 'title',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
      {
        name: 'filePath',
        type: 'text',
        required: true,
        options: { min: 1, max: 1000 },
      },
      {
        name: 'duration',
        type: 'number',
        required: false,
        options: { min: 0 },
      },
      {
        name: 'sortOrder',
        type: 'number',
        required: true,
        options: { min: 0 },
      },
      {
        name: 'module',
        type: 'relation',
        required: true,
        options: { collectionId: modules.id, cascadeDelete: true, maxSelect: 1 },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  dao.saveCollection(lessons);

  // Create progress collection
  const progress = new Collection({
    name: 'progress',
    type: 'base',
    schema: [
      {
        name: 'lesson',
        type: 'relation',
        required: true,
        options: { collectionId: lessons.id, cascadeDelete: true, maxSelect: 1 },
      },
      {
        name: 'completed',
        type: 'bool',
        required: false,
      },
      {
        name: 'watchedSeconds',
        type: 'number',
        required: false,
        options: { min: 0 },
      },
      {
        name: 'lastWatched',
        type: 'date',
        required: false,
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  dao.saveCollection(progress);

  // Create notes collection
  const notes = new Collection({
    name: 'notes',
    type: 'base',
    schema: [
      {
        name: 'lesson',
        type: 'relation',
        required: true,
        options: { collectionId: lessons.id, cascadeDelete: true, maxSelect: 1 },
      },
      {
        name: 'content',
        type: 'text',
        required: false,
        options: { max: 100000 },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  dao.saveCollection(notes);

  // Create bookmarks collection
  const bookmarks = new Collection({
    name: 'bookmarks',
    type: 'base',
    schema: [
      {
        name: 'lesson',
        type: 'relation',
        required: true,
        options: { collectionId: lessons.id, cascadeDelete: true, maxSelect: 1 },
      },
      {
        name: 'timestamp',
        type: 'number',
        required: true,
        options: { min: 0 },
      },
      {
        name: 'label',
        type: 'text',
        required: true,
        options: { min: 1, max: 500 },
      },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  dao.saveCollection(bookmarks);

}, (db) => {
  const dao = new Dao(db);
  const collections = ['bookmarks', 'notes', 'progress', 'lessons', 'modules', 'courses', 'tags'];
  for (const name of collections) {
    try {
      const collection = dao.findCollectionByNameOrId(name);
      dao.deleteCollection(collection);
    } catch (e) {
      // Collection may not exist
    }
  }
});
