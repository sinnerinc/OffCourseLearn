import { NextRequest, NextResponse } from 'next/server';
import { Collections } from '@/lib/pocketbase';
import { requireAdmin } from '@/lib/server-auth';
import { runWithConcurrency } from '@/lib/course-scan';
import { logger } from '@/lib/logger';
import type { Lesson, Module, RenameCourseResponse, RenamedItem } from '@/types';

const WRITE_CONCURRENCY = 5;

function isRenameList(value: unknown): value is RenamedItem[] {
  return (
    Array.isArray(value) &&
    value.every((v) => typeof v?.id === 'string' && typeof v?.title === 'string' && v.title.trim() !== '')
  );
}

// Changes module and lesson titles in bulk. Slugs stay as they are, so links
// to lessons keep working.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;
    const { courseId } = await params;
    const pb = auth.pb;

    const body = await request.json().catch(() => null);
    if (!isRenameList(body?.modules) || !isRenameList(body?.lessons)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const [modules, lessons] = await Promise.all([
      pb.collection(Collections.MODULES).getFullList<Module>({
        filter: pb.filter('course = {:courseId}', { courseId }),
      }),
      pb.collection(Collections.LESSONS).getFullList<Lesson>({
        filter: pb.filter('module.course = {:courseId}', { courseId }),
      }),
    ]);
    const moduleIds = new Set(modules.map((m) => m.id));
    const lessonIds = new Set(lessons.map((l) => l.id));
    if (body.modules.some((m: RenamedItem) => !moduleIds.has(m.id)) || body.lessons.some((l: RenamedItem) => !lessonIds.has(l.id))) {
      return NextResponse.json(
        { error: 'The course content has changed in the meantime. Reload the page and try again.' },
        { status: 409 }
      );
    }

    const updates = [
      ...body.modules.map((item: RenamedItem) => ({ collection: Collections.MODULES, item })),
      ...body.lessons.map((item: RenamedItem) => ({ collection: Collections.LESSONS, item })),
    ];
    const response: RenameCourseResponse = { renamed: 0, failed: 0 };
    await runWithConcurrency(updates, WRITE_CONCURRENCY, async ({ collection, item }) => {
      try {
        await pb.collection(collection).update(item.id, { title: item.title.trim() });
        response.renamed++;
      } catch (e) {
        response.failed++;
        logger.error('COURSE', `Renaming ${collection}/${item.id} failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    });

    logger.info('COURSE', `Course ${courseId}: ${response.renamed} names changed, ${response.failed} failed`);
    return NextResponse.json(response);
  } catch (error) {
    logger.error('COURSE', `Course rename failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return NextResponse.json({ error: 'Failed to rename the course content' }, { status: 500 });
  }
}
