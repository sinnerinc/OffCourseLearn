import type PocketBase from 'pocketbase';

const NOTE_BOOKMARK_CHUNK_SIZE = 20;

// Counts notes and bookmarks per lesson across ALL users via the admin-only
// PocketBase route (see pocketbase/pb_hooks/ocl.pb.js). Regular API rules only
// let a user see their own notes, which would make destructive admin actions
// (rescan, course delete) blind to other users' data.
export async function fetchLessonAnnotationCounts(
  pb: PocketBase,
  lessonIds: string[]
): Promise<{ notes: Map<string, number>; bookmarks: Map<string, number> }> {
  const notes = new Map<string, number>();
  const bookmarks = new Map<string, number>();
  if (lessonIds.length === 0) return { notes, bookmarks };

  const chunks: string[][] = [];
  for (let i = 0; i < lessonIds.length; i += NOTE_BOOKMARK_CHUNK_SIZE) {
    chunks.push(lessonIds.slice(i, i + NOTE_BOOKMARK_CHUNK_SIZE));
  }

  const results = await Promise.all(
    chunks.map((chunk) =>
      pb.send<{ notes: Record<string, number>; bookmarks: Record<string, number> }>(
        '/api/ocl/lesson-annotations',
        { method: 'POST', body: { lessonIds: chunk }, requestKey: null }
      )
    )
  );

  for (const result of results) {
    for (const [lessonId, count] of Object.entries(result.notes ?? {})) notes.set(lessonId, count);
    for (const [lessonId, count] of Object.entries(result.bookmarks ?? {})) bookmarks.set(lessonId, count);
  }
  return { notes, bookmarks };
}
