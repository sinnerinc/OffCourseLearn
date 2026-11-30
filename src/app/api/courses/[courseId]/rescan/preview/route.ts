import { NextRequest, NextResponse } from 'next/server';
import { Collections } from '@/lib/pocketbase';
import { requireAdmin } from '@/lib/server-auth';
import { buildFreshCourseDiff } from '@/lib/rescan-service';
import { logger } from '@/lib/logger';
import type { Course } from '@/types';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ courseId: string }> }
) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;
    const { courseId } = await params;
    const pb = auth.pb;

    let course: Course;
    try {
      course = await pb.collection(Collections.COURSES).getOne<Course>(courseId);
    } catch {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    const { diff } = await buildFreshCourseDiff(pb, course);

    return NextResponse.json(diff);
  } catch (error) {
    logger.error('COURSE', `Rescan preview failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to preview rescan' },
      { status: 500 }
    );
  }
}
