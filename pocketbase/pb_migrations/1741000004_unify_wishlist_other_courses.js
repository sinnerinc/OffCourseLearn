/// <reference path="../pb_data/types.d.ts" />

// Unify wishlist_courses and other_courses into a single other_courses table.
// Adds a 'category' select field ('wishlist' | 'other') to other_courses,
// migrates all wishlist_courses records into other_courses, then drops wishlist_courses.

migrate((app) => {
  // Step 1: Add 'category' field to other_courses
  const otherCourses = app.findCollectionByNameOrId('other_courses');

  otherCourses.fields.add(new Field({
    name: 'category',
    type: 'select',
    required: true,
    maxSelect: 1,
    values: ['wishlist', 'other'],
  }));

  app.saveNoValidate(otherCourses);

  // Step 2: Set category = 'other' on all existing other_courses records
  app.db().newQuery("UPDATE other_courses SET category = 'other'").execute();

  // Step 3: Copy all wishlist_courses records into other_courses with category = 'wishlist'
  const freshOtherCourses = app.findCollectionByNameOrId('other_courses');
  const wishlistRecords = app.findRecordsByFilter('wishlist_courses', '1=1', '', 0, 0);

  for (const wl of wishlistRecords) {
    const rec = new Record(freshOtherCourses);
    rec.set('name', wl.get('name'));
    rec.set('slug', wl.get('slug'));
    rec.set('description', wl.get('description'));
    rec.set('source', wl.get('source'));
    rec.set('originalUrl', wl.get('originalUrl'));
    rec.set('cost', wl.get('cost'));
    rec.set('currency', wl.get('currency'));
    rec.set('notes', wl.get('notes'));
    rec.set('tags', wl.get('tags'));
    rec.set('status', wl.get('status'));
    rec.set('category', 'wishlist');
    app.save(rec);
  }

  // Step 4: Delete wishlist_courses collection
  const wishlistCol = app.findCollectionByNameOrId('wishlist_courses');
  app.delete(wishlistCol);

}, (app) => {
  // Rollback: restore wishlist_courses and remove category from other_courses
  const tags       = app.findCollectionByNameOrId('tags');
  const currencies = app.findCollectionByNameOrId('currencies');
  const sources    = app.findCollectionByNameOrId('sources');

  // Re-create wishlist_courses collection
  const wishlistCol = new Collection({
    name: 'wishlist_courses',
    type: 'base',
    fields: [
      { name: 'name',        type: 'text',     required: true,  options: { min: 1, max: 500 } },
      { name: 'slug',        type: 'text',     required: false, options: { max: 200 } },
      { name: 'description', type: 'text',     required: false, options: { max: 5000 } },
      { name: 'source',      type: 'relation', required: false, collectionId: sources.id, cascadeDelete: false, maxSelect: 1 },
      { name: 'originalUrl', type: 'text',     required: false, options: { max: 2000 } },
      { name: 'cost',        type: 'number',   required: false },
      { name: 'currency',    type: 'relation', required: false, collectionId: currencies.id, cascadeDelete: false, maxSelect: 1 },
      { name: 'notes',       type: 'text',     required: false, options: { max: 10000 } },
      { name: 'tags',        type: 'relation', required: false, collectionId: tags.id, cascadeDelete: false, maxSelect: 999 },
      { name: 'status',      type: 'select',   required: true,  maxSelect: 1, values: ['active', 'archived'] },
    ],
    listRule: '',
    viewRule: '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });
  app.saveNoValidate(wishlistCol);

  // Copy wishlist records back to wishlist_courses
  const freshWishlist = app.findCollectionByNameOrId('wishlist_courses');
  const wishlistRecords = app.findRecordsByFilter('other_courses', 'category = "wishlist"', '', 0, 0);

  for (const rec of wishlistRecords) {
    const newRec = new Record(freshWishlist);
    newRec.set('name', rec.get('name'));
    newRec.set('slug', rec.get('slug'));
    newRec.set('description', rec.get('description'));
    newRec.set('source', rec.get('source'));
    newRec.set('originalUrl', rec.get('originalUrl'));
    newRec.set('cost', rec.get('cost'));
    newRec.set('currency', rec.get('currency'));
    newRec.set('notes', rec.get('notes'));
    newRec.set('tags', rec.get('tags'));
    newRec.set('status', rec.get('status'));
    app.saveRecord(newRec);
  }

  // Delete wishlist records from other_courses (must run before removing the column)
  app.db().newQuery("DELETE FROM other_courses WHERE category = 'wishlist'").execute();

  // Remove category field from other_courses
  const otherCourses = app.findCollectionByNameOrId('other_courses');
  otherCourses.fields.removeByName('category');
  app.saveNoValidate(otherCourses);
});
