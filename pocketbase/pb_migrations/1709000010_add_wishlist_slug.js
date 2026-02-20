/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const wishlistCourses = app.findCollectionByNameOrId('wishlist_courses');
  wishlistCourses.fields.add(new Field({
    name: 'slug',
    type: 'text',
    required: false,
    options: { max: 200 },
  }));
  app.save(wishlistCourses);

  // Backfill existing rows with their id so links don't break
  app.db().newQuery('UPDATE wishlist_courses SET slug = id').execute();

}, (app) => {
  try {
    const wishlistCourses = app.findCollectionByNameOrId('wishlist_courses');
    wishlistCourses.fields.removeByName('slug');
    app.save(wishlistCourses);
  } catch (e) {}
});
