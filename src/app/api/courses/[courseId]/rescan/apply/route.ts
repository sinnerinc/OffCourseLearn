import { NextRequest, NextResponse } from 'next/server';
import { getServerPocketBase, Collections } from '@/lib/pocketbase';
import { runWithConcurrency } from '@/lib/course-scan';
import { buildFreshCourseDiff } from '@/lib/rescan-service';
import { resyncSortOrder } from '@/lib/rescan-diff';
import { generateSlug, ensureUniqueSlug } from '@/lib/slug';
import { logger } from '@/lib/logger';
import type {
  Course,
  Lesson,
  Module,
  RescanApplyRequest,
  RescanApplyResponse,
  RescanModuleDiff,
} from '@/types';

const CHUNK_SIZE = 20;
const WRITE_CONCURRENCY = 5;

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

async function fetchBookmarkCountsByLesson(
  pb: ReturnType<typeof getServerPocketBase>,
  lessonIds: string[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (lessonIds.length === 0) return counts;

  const chunks = chunkArray(lessonIds, CHUNK_SIZE);
  const results = await Promise.all(
    chunks.map((chunk) => {
      const filter = chunk.map((id) => `lesson = "${id}"`).join(' || ');
      return pb
        .collection(Collections.BOOKMARKS)
        .getFullList<{ lesson: string }>({ filter, fields: 'lesson', requestKey: null } as any);
    })
  );

  for (const records of results) {
    for (const r of records) {
      counts.set(r.lesson, (counts.get(r.lesson) ?? 0) + 1);
    }
  }
  return counts;
}

interface ModulePlan {
  diffEntry: RescanModuleDiff;
  moduleId: string | null;
  removalCandidates: Array<{ lessonId: string; hasNotes: boolean; hasBookmarks: boolean }>;
  diskFilePathToLessonId: Map<string, string>;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId } = await params;

    let body: RescanApplyRequest;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    if (!['keep', 'removeNoteFree', 'removeAll'].includes(body.missingLessonAction)) {
      return NextResponse.json({ error: 'Invalid missingLessonAction' }, { status: 400 });
    }

    const pb = getServerPocketBase();

    let course: Course;
    try {
      course = await pb.collection(Collections.COURSES).getOne<Course>(courseId);
    } catch {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const fresh = await buildFreshCourseDiff(pb, course);
    const emptyResponse: Omit<RescanApplyResponse, 'errors' | 'success' | 'partial'> = {
      modulesCreated: 0,
      modulesOrphaned: 0,
      modulesDeleted: 0,
      lessonsCreated: 0,
      lessonsRenamed: 0,
      lessonsDurationUpdated: 0,
      lessonsRemoved: 0,
      notesDeleted: 0,
      bookmarksDeleted: 0,
    };

    if (fresh.folderMissing) {
      const response: RescanApplyResponse = {
        success: false,
        partial: false,
        ...emptyResponse,
        errors: [
          {
            stage: 'precondition',
            target: course.folderPath,
            message: 'Course folder no longer exists or is unreadable',
          },
        ],
      };
      return NextResponse.json(response);
    }

    const { diff, notesLessonIds, bookmarksLessonIds } = fresh;
    const renameOverrideIds = new Set((body.renameOverrides ?? []).map((r) => r.lessonId));
    const courseLessonSlugs = new Set(fresh.dbLessons.map((l) => l.slug));
    const currentModuleSortOrder = new Map(fresh.dbModules.map((m) => [m.id, m.sortOrder]));
    const currentLessonSortOrder = new Map(fresh.dbLessons.map((l) => [l.id, l.sortOrder]));

    const errors: RescanApplyResponse['errors'] = [];
    let modulesCreated = 0;
    let lessonsCreated = 0;
    let lessonsRenamed = 0;
    let lessonsDurationUpdated = 0;

    // ── Pass A: create new modules, apply renames/duration changes, create new lessons ──
    const modulePlans: ModulePlan[] = [];

    for (const mod of diff.modules) {
      let moduleId: string | null = null;

      if (mod.status === 'unchanged') {
        moduleId = mod.moduleId!;
      } else if (mod.status === 'removed') {
        moduleId = mod.moduleId!;
      } else {
        try {
          const created = await pb.collection(Collections.MODULES).create<Module>({
            title: mod.title,
            folderPath: mod.folderPath,
            sortOrder: mod.diskSortOrder ?? 0,
            course: courseId,
          });
          moduleId = created.id;
          currentModuleSortOrder.set(created.id, mod.diskSortOrder ?? 0);
          modulesCreated++;
        } catch (e) {
          errors.push({ stage: 'createModule', target: mod.folderPath, message: errMsg(e) });
        }
      }

      const removalCandidates: ModulePlan['removalCandidates'] = [];
      const diskFilePathToLessonId = new Map<string, string>();

      for (const lesson of mod.lessons) {
        if (lesson.type === 'unchanged') {
          diskFilePathToLessonId.set(lesson.filePath, lesson.lessonId);
        } else if (lesson.type === 'durationChanged') {
          diskFilePathToLessonId.set(lesson.filePath, lesson.lessonId);
          if (body.applyDurationChanges) {
            try {
              await pb.collection(Collections.LESSONS).update(lesson.lessonId, { duration: lesson.newDuration });
              lessonsDurationUpdated++;
            } catch (e) {
              errors.push({ stage: 'updateDuration', target: lesson.lessonId, message: errMsg(e) });
            }
          }
        } else if (lesson.type === 'renamed') {
          if (renameOverrideIds.has(lesson.lessonId)) {
            removalCandidates.push({
              lessonId: lesson.lessonId,
              hasNotes: notesLessonIds.has(lesson.lessonId),
              hasBookmarks: bookmarksLessonIds.has(lesson.lessonId),
            });
            if (moduleId && body.applyNewLessons) {
              const slug = ensureUniqueSlug(generateSlug(lesson.newTitle), courseLessonSlugs);
              courseLessonSlugs.add(slug);
              try {
                const created = await pb.collection(Collections.LESSONS).create<Lesson>({
                  title: lesson.newTitle,
                  slug,
                  filePath: lesson.newFilePath,
                  sortOrder: lesson.diskSortOrder,
                  duration: lesson.newDuration ?? 0,
                  module: moduleId,
                });
                diskFilePathToLessonId.set(lesson.newFilePath, created.id);
                currentLessonSortOrder.set(created.id, lesson.diskSortOrder);
                lessonsCreated++;
              } catch (e) {
                errors.push({ stage: 'createLesson', target: lesson.newFilePath, message: errMsg(e) });
              }
            }
          } else {
            try {
              const update: Record<string, string | number> = {
                title: lesson.newTitle,
                filePath: lesson.newFilePath,
              };
              if (body.applyDurationChanges && lesson.newDuration != null) update.duration = lesson.newDuration;
              await pb.collection(Collections.LESSONS).update(lesson.lessonId, update);
              diskFilePathToLessonId.set(lesson.newFilePath, lesson.lessonId);
              lessonsRenamed++;
            } catch (e) {
              errors.push({ stage: 'renameLesson', target: lesson.lessonId, message: errMsg(e) });
            }
          }
        } else if (lesson.type === 'new') {
          if (moduleId && body.applyNewLessons) {
            const slug = ensureUniqueSlug(generateSlug(lesson.title), courseLessonSlugs);
            courseLessonSlugs.add(slug);
            try {
              const created = await pb.collection(Collections.LESSONS).create<Lesson>({
                title: lesson.title,
                slug,
                filePath: lesson.filePath,
                sortOrder: lesson.diskSortOrder,
                duration: lesson.duration ?? 0,
                module: moduleId,
              });
              diskFilePathToLessonId.set(lesson.filePath, created.id);
              currentLessonSortOrder.set(created.id, lesson.diskSortOrder);
              lessonsCreated++;
            } catch (e) {
              errors.push({ stage: 'createLesson', target: lesson.filePath, message: errMsg(e) });
            }
          }
        } else if (lesson.type === 'removed') {
          removalCandidates.push({
            lessonId: lesson.lessonId,
            hasNotes: lesson.hasNotes,
            hasBookmarks: lesson.hasBookmarks,
          });
        }
      }

      modulePlans.push({ diffEntry: mod, moduleId, removalCandidates, diskFilePathToLessonId });
    }

    // ── Pass B: resolve missing lessons per the chosen action ──
    const toDelete: string[] = [];
    for (const plan of modulePlans) {
      for (const c of plan.removalCandidates) {
        const shouldDelete =
          body.missingLessonAction === 'removeAll' ||
          (body.missingLessonAction === 'removeNoteFree' && !c.hasNotes && !c.hasBookmarks);
        if (shouldDelete) toDelete.push(c.lessonId);
      }
    }

    const bookmarkCountsByLesson = await fetchBookmarkCountsByLesson(pb, toDelete);
    const notesByLesson = new Set(
      modulePlans.flatMap((p) => p.removalCandidates.filter((c) => c.hasNotes).map((c) => c.lessonId))
    );

    const deletedLessonIds = new Set<string>();
    let lessonsRemoved = 0;
    await runWithConcurrency(toDelete, WRITE_CONCURRENCY, async (lessonId) => {
      try {
        await pb.collection(Collections.LESSONS).delete(lessonId);
        deletedLessonIds.add(lessonId);
        lessonsRemoved++;
      } catch (e) {
        errors.push({ stage: 'deleteLesson', target: lessonId, message: errMsg(e) });
      }
    });

    let notesDeleted = 0;
    let bookmarksDeleted = 0;
    for (const id of deletedLessonIds) {
      if (notesByLesson.has(id)) notesDeleted++;
      bookmarksDeleted += bookmarkCountsByLesson.get(id) ?? 0;
    }

    // ── Pass C: delete now-empty removed modules, leave others orphaned ──
    let modulesDeleted = 0;
    let modulesOrphaned = 0;
    for (const plan of modulePlans) {
      if (plan.diffEntry.status !== 'removed' || !plan.moduleId) continue;
      const totalLessons = plan.diffEntry.lessons.length;
      const deletedCount = plan.removalCandidates.filter((c) => deletedLessonIds.has(c.lessonId)).length;
      const remaining = totalLessons - deletedCount;

      if (remaining === 0) {
        try {
          await pb.collection(Collections.MODULES).delete(plan.moduleId);
          modulesDeleted++;
        } catch (e) {
          errors.push({ stage: 'deleteModule', target: plan.moduleId, message: errMsg(e) });
          modulesOrphaned++;
        }
      } else {
        modulesOrphaned++;
      }
    }

    // ── Pass D: resync sort order ──
    const diskMatchedModuleIds = modulePlans
      .filter((p) => p.diffEntry.status !== 'removed' && p.moduleId)
      .sort((a, b) => (a.diffEntry.diskSortOrder ?? 0) - (b.diffEntry.diskSortOrder ?? 0))
      .map((p) => p.moduleId as string);

    const survivingOrphanModuleIds = modulePlans
      .filter((p) => {
        if (p.diffEntry.status !== 'removed' || !p.moduleId) return false;
        const totalLessons = p.diffEntry.lessons.length;
        const deletedCount = p.removalCandidates.filter((c) => deletedLessonIds.has(c.lessonId)).length;
        return totalLessons - deletedCount > 0;
      })
      .sort((a, b) => (currentModuleSortOrder.get(a.moduleId!) ?? 0) - (currentModuleSortOrder.get(b.moduleId!) ?? 0))
      .map((p) => p.moduleId as string);

    const moduleSortTargets = resyncSortOrder(diskMatchedModuleIds, survivingOrphanModuleIds);
    await runWithConcurrency(Array.from(moduleSortTargets.entries()), WRITE_CONCURRENCY, async ([id, target]) => {
      if (currentModuleSortOrder.get(id) === target) return;
      try {
        await pb.collection(Collections.MODULES).update(id, { sortOrder: target });
      } catch (e) {
        errors.push({ stage: 'resyncModuleOrder', target: id, message: errMsg(e) });
      }
    });

    for (const plan of modulePlans) {
      if (plan.diffEntry.status === 'removed' || !plan.moduleId) continue;

      const diskModule = fresh.diskModules.find((dm) => dm.folderPath === plan.diffEntry.folderPath);
      if (!diskModule) continue;

      const diskMatchedLessonIds = diskModule.lessons
        .map((dl) => plan.diskFilePathToLessonId.get(dl.filePath))
        .filter((id): id is string => !!id);

      const keptOrphanLessonIds = plan.removalCandidates
        .filter((c) => !deletedLessonIds.has(c.lessonId))
        .map((c) => c.lessonId)
        .sort((a, b) => (currentLessonSortOrder.get(a) ?? 0) - (currentLessonSortOrder.get(b) ?? 0));

      const lessonSortTargets = resyncSortOrder(diskMatchedLessonIds, keptOrphanLessonIds);
      await runWithConcurrency(Array.from(lessonSortTargets.entries()), WRITE_CONCURRENCY, async ([id, target]) => {
        if (currentLessonSortOrder.get(id) === target) return;
        try {
          await pb.collection(Collections.LESSONS).update(id, { sortOrder: target });
        } catch (e) {
          errors.push({ stage: 'resyncLessonOrder', target: id, message: errMsg(e) });
        }
      });
    }

    const response: RescanApplyResponse = {
      success: errors.length === 0,
      partial: errors.length > 0,
      modulesCreated,
      modulesOrphaned,
      modulesDeleted,
      lessonsCreated,
      lessonsRenamed,
      lessonsDurationUpdated,
      lessonsRemoved,
      notesDeleted,
      bookmarksDeleted,
      errors,
    };

    logger.info(
      'COURSE',
      `Rescan applied for course ${courseId}: +${lessonsCreated} lessons, ${lessonsRenamed} renamed, ${lessonsDurationUpdated} duration updates, -${lessonsRemoved} lessons, ${modulesCreated} new modules, ${modulesDeleted} modules deleted, ${modulesOrphaned} orphaned${errors.length ? `, ${errors.length} errors` : ''}`
    );

    return NextResponse.json(response);
  } catch (error) {
    logger.error('COURSE', `Rescan apply failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to apply rescan' },
      { status: 500 }
    );
  }
}
