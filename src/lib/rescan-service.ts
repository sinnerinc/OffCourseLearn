import { promises as fs } from 'fs';
import type PocketBase from 'pocketbase';
import { Collections } from '@/lib/pocketbase';
import { scanCourseDirectory, getVideoDuration, runWithConcurrency } from '@/lib/course-scan';
import { computeCourseDiff } from '@/lib/rescan-diff';
import { fetchLessonAnnotationCounts } from '@/lib/lesson-annotations';
import type { Course, Lesson, Module, PreviewModule, RescanDiffResult } from '@/types';

export interface FreshCourseDiffResult {
  diff: RescanDiffResult;
  dbModules: Module[];
  dbLessons: Lesson[];
  dbModulesWithLessons: Array<Module & { lessons: Lesson[] }>;
  notesLessonIds: Set<string>;
  bookmarksLessonIds: Set<string>;
  diskModules: PreviewModule[];
  diskDurations: Map<string, number | null>;
  folderMissing: boolean;
}

/**
 * Re-walks the course folder and re-reads the DB structure from scratch,
 * then computes the diff. Used by both the rescan preview and apply routes
 * so apply never trusts a client-echoed (potentially stale) diff payload.
 */
export async function buildFreshCourseDiff(pb: PocketBase, course: Course): Promise<FreshCourseDiffResult> {
  let folderMissing = false;
  try {
    const stats = await fs.stat(course.folderPath);
    if (!stats.isDirectory()) folderMissing = true;
  } catch {
    folderMissing = true;
  }

  const dbModules = await pb.collection(Collections.MODULES).getFullList<Module>({
    filter: `course = "${course.id}"`,
    sort: 'sortOrder',
  });
  const moduleIds = dbModules.map((m) => m.id);
  const lessonFilter = moduleIds.map((id) => `module = "${id}"`).join(' || ');
  const dbLessons = lessonFilter
    ? await pb.collection(Collections.LESSONS).getFullList<Lesson>({ filter: lessonFilter, sort: 'sortOrder' })
    : [];
  const dbModulesWithLessons = dbModules.map((m) => ({
    ...m,
    lessons: dbLessons.filter((l) => l.module === m.id),
  }));

  if (folderMissing) {
    return {
      diff: {
        courseId: course.id,
        folderMissing: true,
        modules: [],
        summary: {
          durationChanges: 0,
          newLessons: 0,
          removedLessons: 0,
          renamedLessons: 0,
          newModules: 0,
          removedModules: 0,
          hasAnyChanges: false,
        },
      },
      dbModules,
      dbLessons,
      dbModulesWithLessons,
      notesLessonIds: new Set(),
      bookmarksLessonIds: new Set(),
      diskModules: [],
      diskDurations: new Map(),
      folderMissing: true,
    };
  }

  const diskModules = await scanCourseDirectory(course.folderPath);
  const diskFilePaths = diskModules.flatMap((m) => m.lessons.map((l) => l.filePath));
  const durations = await runWithConcurrency(diskFilePaths, 4, (filePath) => getVideoDuration(filePath));
  const diskDurations = new Map(diskFilePaths.map((filePath, i) => [filePath, durations[i]]));

  const lessonIds = dbLessons.map((l) => l.id);
  const counts = await fetchLessonAnnotationCounts(pb, lessonIds);
  const notesLessonIds = new Set(counts.notes.keys());
  const bookmarksLessonIds = new Set(counts.bookmarks.keys());

  const diff = computeCourseDiff(
    course.id,
    false,
    diskModules,
    diskDurations,
    dbModulesWithLessons,
    notesLessonIds,
    bookmarksLessonIds
  );

  return {
    diff,
    dbModules,
    dbLessons,
    dbModulesWithLessons,
    notesLessonIds,
    bookmarksLessonIds,
    diskModules,
    diskDurations,
    folderMissing: false,
  };
}
