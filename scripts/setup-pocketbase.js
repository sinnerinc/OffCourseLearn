#!/usr/bin/env node

/**
 * Setup script to create PocketBase collections via REST API
 * Run: node scripts/setup-pocketbase.js
 */

const POCKETBASE_URL = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';
const ADMIN_EMAIL = process.env.PB_ADMIN_EMAIL || 'dogsol@gmail.com';
const ADMIN_PASSWORD = process.env.PB_ADMIN_PASSWORD || 'supersecret123';

async function main() {
  console.log(`Connecting to PocketBase at ${POCKETBASE_URL}...`);

  // Authenticate as admin
  let token;
  try {
    const authRes = await fetch(`${POCKETBASE_URL}/api/admins/auth-with-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identity: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
    });

    if (!authRes.ok) {
      const error = await authRes.text();
      throw new Error(`Auth failed: ${error}`);
    }

    const authData = await authRes.json();
    token = authData.token;
    console.log('Authenticated as admin');
  } catch (err) {
    console.error('Failed to authenticate:', err.message);
    process.exit(1);
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': token,
  };

  // Helper to create collection
  async function createCollection(collection) {
    const res = await fetch(`${POCKETBASE_URL}/api/collections`, {
      method: 'POST',
      headers,
      body: JSON.stringify(collection),
    });

    if (!res.ok) {
      const error = await res.text();
      if (error.includes('already exists')) {
        console.log(`  Collection "${collection.name}" already exists, skipping`);
        // Get existing collection ID
        const listRes = await fetch(`${POCKETBASE_URL}/api/collections/${collection.name}`, { headers });
        if (listRes.ok) {
          const data = await listRes.json();
          return data.id;
        }
        return null;
      }
      throw new Error(`Failed to create ${collection.name}: ${error}`);
    }

    const data = await res.json();
    console.log(`  Created collection "${collection.name}" (${data.id})`);
    return data.id;
  }

  try {
    console.log('\nCreating collections...\n');

    // 1. Tags
    const tagsId = await createCollection({
      name: 'tags',
      type: 'base',
      schema: [
        { name: 'name', type: 'text', required: true, options: { min: 1, max: 50 } },
        { name: 'color', type: 'text', required: true, options: { min: 4, max: 9 } },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    // 2. Courses
    const coursesId = await createCollection({
      name: 'courses',
      type: 'base',
      schema: [
        { name: 'title', type: 'text', required: true, options: { min: 1, max: 500 } },
        { name: 'description', type: 'text', required: false, options: { max: 5000 } },
        { name: 'folderPath', type: 'text', required: true, options: { min: 1, max: 1000 } },
        { name: 'thumbnailPath', type: 'text', required: false, options: { max: 1000 } },
        { name: 'status', type: 'select', required: true, options: { maxSelect: 1, values: ['not_started', 'in_progress', 'completed'] } },
        { name: 'tags', type: 'relation', required: false, options: { collectionId: tagsId, cascadeDelete: false, maxSelect: null } },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    // 3. Modules
    const modulesId = await createCollection({
      name: 'modules',
      type: 'base',
      schema: [
        { name: 'title', type: 'text', required: true, options: { min: 1, max: 500 } },
        { name: 'folderPath', type: 'text', required: true, options: { min: 1, max: 1000 } },
        { name: 'sortOrder', type: 'number', required: true, options: { min: 0 } },
        { name: 'course', type: 'relation', required: true, options: { collectionId: coursesId, cascadeDelete: true, maxSelect: 1 } },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    // 4. Lessons
    const lessonsId = await createCollection({
      name: 'lessons',
      type: 'base',
      schema: [
        { name: 'title', type: 'text', required: true, options: { min: 1, max: 500 } },
        { name: 'filePath', type: 'text', required: true, options: { min: 1, max: 1000 } },
        { name: 'duration', type: 'number', required: false, options: { min: 0 } },
        { name: 'sortOrder', type: 'number', required: true, options: { min: 0 } },
        { name: 'module', type: 'relation', required: true, options: { collectionId: modulesId, cascadeDelete: true, maxSelect: 1 } },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    // 5. Progress
    await createCollection({
      name: 'progress',
      type: 'base',
      schema: [
        { name: 'lesson', type: 'relation', required: true, options: { collectionId: lessonsId, cascadeDelete: true, maxSelect: 1 } },
        { name: 'completed', type: 'bool', required: false },
        { name: 'watchedSeconds', type: 'number', required: false, options: { min: 0 } },
        { name: 'lastWatched', type: 'date', required: false },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    // 6. Notes
    await createCollection({
      name: 'notes',
      type: 'base',
      schema: [
        { name: 'lesson', type: 'relation', required: true, options: { collectionId: lessonsId, cascadeDelete: true, maxSelect: 1 } },
        { name: 'content', type: 'text', required: false, options: { max: 100000 } },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    // 7. Bookmarks
    await createCollection({
      name: 'bookmarks',
      type: 'base',
      schema: [
        { name: 'lesson', type: 'relation', required: true, options: { collectionId: lessonsId, cascadeDelete: true, maxSelect: 1 } },
        { name: 'timestamp', type: 'number', required: true, options: { min: 0 } },
        { name: 'label', type: 'text', required: true, options: { min: 1, max: 500 } },
      ],
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
    });

    console.log('\nAll collections created successfully!');
    console.log(`\nYou can view them at: ${POCKETBASE_URL}/_/`);

  } catch (err) {
    console.error('\nError:', err.message);
    process.exit(1);
  }
}

main();
