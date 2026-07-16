import { extractFileName } from '@/lib/utils';
import type { Lesson, Module, PreviewModule, RescanDiffResult, RescanLessonDiff, RescanModuleDiff } from '@/types';

// ─── Rename heuristic ──────────────────────────────────────────────────────

export const RENAME_COMBINED_THRESHOLD = 0.6;
export const RENAME_MIN_POSITION_SCORE = 0.5;
export const RENAME_MIN_DURATION_SCORE = 0.3;

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function titleTokens(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
  );
}

function titleOverlapScore(a: string, b: string): number {
  const tokensA = titleTokens(a);
  const tokensB = titleTokens(b);
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared++;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union === 0 ? 0 : shared / union;
}

export interface RenameScore {
  positionScore: number;
  durationScore: number;
  titleScore: number;
  combined: number;
}

interface RenameCandidate {
  sortOrder: number;
  duration: number | null;
  title: string;
}

export function scoreRenameCandidate(
  oldLesson: RenameCandidate,
  newLesson: RenameCandidate,
  moduleLessonCount: number
): RenameScore {
  const positionScore = clamp01(
    1 - Math.abs(oldLesson.sortOrder - newLesson.sortOrder) / Math.max(3, moduleLessonCount)
  );

  let durationScore: number;
  if (newLesson.duration === null || oldLesson.duration === null) {
    durationScore = 0.5;
  } else {
    const relDiff =
      Math.abs(oldLesson.duration - newLesson.duration) / Math.max(oldLesson.duration, newLesson.duration, 1);
    durationScore = clamp01(1 - relDiff * 10);
  }

  const titleScore = titleOverlapScore(oldLesson.title, newLesson.title);

  const combined = 0.55 * positionScore + 0.4 * durationScore + 0.05 * titleScore;

  return { positionScore, durationScore, titleScore, combined };
}

interface OldLessonInput {
  lessonId: string;
  filePath: string;
  title: string;
  sortOrder: number;
  duration: number;
}

interface NewLessonInput {
  filePath: string;
  title: string;
  sortOrder: number;
  duration: number | null;
}

interface RenameMatch {
  old: OldLessonInput;
  new: NewLessonInput;
  score: RenameScore;
}

/**
 * Greedily pair up leftover (unmatched-by-path) lessons within a single
 * module as likely renames. Not globally optimal, but fine for the module
 * sizes this app deals with, and biased toward the highest-confidence pairs
 * first.
 */
function matchRenames(
  oldLessons: OldLessonInput[],
  newLessons: NewLessonInput[],
  moduleLessonCount: number
): { matches: RenameMatch[]; leftoverOld: OldLessonInput[]; leftoverNew: NewLessonInput[] } {
  const candidates: RenameMatch[] = [];

  for (const oldLesson of oldLessons) {
    for (const newLesson of newLessons) {
      const score = scoreRenameCandidate(oldLesson, newLesson, moduleLessonCount);
      if (
        score.combined >= RENAME_COMBINED_THRESHOLD &&
        score.positionScore >= RENAME_MIN_POSITION_SCORE &&
        score.durationScore >= RENAME_MIN_DURATION_SCORE
      ) {
        candidates.push({ old: oldLesson, new: newLesson, score });
      }
    }
  }

  candidates.sort((a, b) => {
    if (b.score.combined !== a.score.combined) return b.score.combined - a.score.combined;
    if (b.score.titleScore !== a.score.titleScore) return b.score.titleScore - a.score.titleScore;
    return (
      Math.abs(a.old.sortOrder - a.new.sortOrder) - Math.abs(b.old.sortOrder - b.new.sortOrder)
    );
  });

  const usedOld = new Set<string>();
  const usedNew = new Set<string>();
  const matches: RenameMatch[] = [];

  for (const candidate of candidates) {
    if (usedOld.has(candidate.old.lessonId) || usedNew.has(candidate.new.filePath)) continue;
    usedOld.add(candidate.old.lessonId);
    usedNew.add(candidate.new.filePath);
    matches.push(candidate);
  }

  return {
    matches,
    leftoverOld: oldLessons.filter((l) => !usedOld.has(l.lessonId)),
    leftoverNew: newLessons.filter((l) => !usedNew.has(l.filePath)),
  };
}

// ─── Diff computation ──────────────────────────────────────────────────────

type DbModuleWithLessons = Module & { lessons: Lesson[] };

function diffLessonsWithinModule(
  diskLessons: PreviewModule['lessons'],
  diskDurations: Map<string, number | null>,
  dbLessons: Lesson[],
  notesLessonIds: Set<string>,
  bookmarksLessonIds: Set<string>
): RescanLessonDiff[] {
  const dbByPath = new Map(dbLessons.map((l) => [l.filePath, l]));
  const diskByPath = new Map(diskLessons.map((l) => [l.filePath, l]));

  const results: RescanLessonDiff[] = [];
  const unmatchedOld: OldLessonInput[] = [];
  const unmatchedNew: NewLessonInput[] = [];

  for (const dbLesson of dbLessons) {
    const diskLesson = diskByPath.get(dbLesson.filePath);
    if (!diskLesson) {
      unmatchedOld.push({
        lessonId: dbLesson.id,
        filePath: dbLesson.filePath,
        title: dbLesson.title,
        sortOrder: dbLesson.sortOrder,
        duration: dbLesson.duration ?? 0,
      });
      continue;
    }

    const newDuration = diskDurations.get(diskLesson.filePath) ?? null;
    if (newDuration === null) {
      results.push({
        type: 'unchanged',
        lessonId: dbLesson.id,
        filePath: dbLesson.filePath,
        title: dbLesson.title,
        durationUnknown: true,
      });
    } else if (newDuration !== (dbLesson.duration ?? 0)) {
      results.push({
        type: 'durationChanged',
        lessonId: dbLesson.id,
        filePath: dbLesson.filePath,
        title: dbLesson.title,
        oldDuration: dbLesson.duration ?? 0,
        newDuration,
      });
    } else {
      results.push({
        type: 'unchanged',
        lessonId: dbLesson.id,
        filePath: dbLesson.filePath,
        title: dbLesson.title,
      });
    }
  }

  for (const diskLesson of diskLessons) {
    if (!dbByPath.has(diskLesson.filePath)) {
      unmatchedNew.push({
        filePath: diskLesson.filePath,
        title: diskLesson.title,
        sortOrder: diskLesson.sortOrder,
        duration: diskDurations.get(diskLesson.filePath) ?? null,
      });
    }
  }

  const moduleLessonCount = Math.max(dbLessons.length, diskLessons.length);
  const { matches, leftoverOld, leftoverNew } = matchRenames(unmatchedOld, unmatchedNew, moduleLessonCount);

  for (const match of matches) {
    results.push({
      type: 'renamed',
      lessonId: match.old.lessonId,
      oldFilePath: match.old.filePath,
      newFilePath: match.new.filePath,
      oldTitle: match.old.title,
      newTitle: match.new.title,
      oldDuration: match.old.duration,
      newDuration: match.new.duration,
      diskSortOrder: match.new.sortOrder,
      confidence: match.score.combined,
    });
  }

  for (const old of leftoverOld) {
    results.push({
      type: 'removed',
      lessonId: old.lessonId,
      filePath: old.filePath,
      title: old.title,
      duration: old.duration,
      hasNotes: notesLessonIds.has(old.lessonId),
      hasBookmarks: bookmarksLessonIds.has(old.lessonId),
    });
  }

  for (const n of leftoverNew) {
    results.push({
      type: 'new',
      filePath: n.filePath,
      title: n.title,
      diskSortOrder: n.sortOrder,
      duration: n.duration,
    });
  }

  return results;
}

export function computeCourseDiff(
  courseId: string,
  folderMissing: boolean,
  diskModules: PreviewModule[],
  diskDurations: Map<string, number | null>,
  dbModules: DbModuleWithLessons[],
  notesLessonIds: Set<string>,
  bookmarksLessonIds: Set<string>
): RescanDiffResult {
  const emptySummary = {
    durationChanges: 0,
    newLessons: 0,
    removedLessons: 0,
    renamedLessons: 0,
    newModules: 0,
    removedModules: 0,
    hasAnyChanges: false,
  };

  if (folderMissing) {
    return { courseId, folderMissing: true, modules: [], summary: emptySummary };
  }

  const diskByFolder = new Map(diskModules.map((m) => [m.folderPath, m]));
  const dbByFolder = new Map(dbModules.map((m) => [m.folderPath, m]));

  const modules: RescanModuleDiff[] = [];
  const summary = { ...emptySummary };

  for (const dbModule of dbModules) {
    const diskModule = diskByFolder.get(dbModule.folderPath);
    if (!diskModule) {
      const anyHasNotesOrBookmarks = dbModule.lessons.some(
        (l) => notesLessonIds.has(l.id) || bookmarksLessonIds.has(l.id)
      );
      modules.push({
        status: 'removed',
        moduleId: dbModule.id,
        folderPath: dbModule.folderPath,
        title: dbModule.title,
        lessons: dbModule.lessons.map((l) => ({
          type: 'removed',
          lessonId: l.id,
          filePath: l.filePath,
          title: l.title,
          duration: l.duration ?? 0,
          hasNotes: notesLessonIds.has(l.id),
          hasBookmarks: bookmarksLessonIds.has(l.id),
        })),
        removedModuleInfo: { lessonCount: dbModule.lessons.length, anyHasNotesOrBookmarks },
      });
      summary.removedModules++;
      summary.removedLessons += dbModule.lessons.length;
      continue;
    }

    const lessons = diffLessonsWithinModule(
      diskModule.lessons,
      diskDurations,
      dbModule.lessons,
      notesLessonIds,
      bookmarksLessonIds
    );

    modules.push({
      status: 'unchanged',
      moduleId: dbModule.id,
      folderPath: dbModule.folderPath,
      title: dbModule.title,
      diskSortOrder: diskModule.sortOrder,
      lessons,
    });

    for (const lesson of lessons) {
      if (lesson.type === 'durationChanged') summary.durationChanges++;
      else if (lesson.type === 'new') summary.newLessons++;
      else if (lesson.type === 'removed') summary.removedLessons++;
      else if (lesson.type === 'renamed') summary.renamedLessons++;
    }
  }

  for (const diskModule of diskModules) {
    if (dbByFolder.has(diskModule.folderPath)) continue;

    modules.push({
      status: 'new',
      folderPath: diskModule.folderPath,
      title: diskModule.title,
      diskSortOrder: diskModule.sortOrder,
      lessons: diskModule.lessons.map((l) => ({
        type: 'new',
        filePath: l.filePath,
        title: l.title,
        diskSortOrder: l.sortOrder,
        duration: diskDurations.get(l.filePath) ?? null,
      })),
    });
    summary.newModules++;
    summary.newLessons += diskModule.lessons.length;
  }

  summary.hasAnyChanges =
    summary.durationChanges > 0 ||
    summary.newLessons > 0 ||
    summary.removedLessons > 0 ||
    summary.renamedLessons > 0 ||
    summary.newModules > 0 ||
    summary.removedModules > 0;

  return { courseId, folderMissing: false, modules, summary };
}

// ─── Sort-order resync ─────────────────────────────────────────────────────

/**
 * Compute final sortOrder values for a set of records: everything still
 * matched to disk gets 1..n in on-disk order; anything orphaned (kept, but
 * no longer matched to disk) keeps its existing relative order and is
 * appended after, continuing the numbering.
 */
export function resyncSortOrder(
  diskMatchedIdsInDiskOrder: string[],
  orphanedIdsInPriorOrder: string[]
): Map<string, number> {
  const result = new Map<string, number>();
  let order = 1;
  for (const id of diskMatchedIdsInDiskOrder) {
    result.set(id, order++);
  }
  for (const id of orphanedIdsInPriorOrder) {
    result.set(id, order++);
  }
  return result;
}
