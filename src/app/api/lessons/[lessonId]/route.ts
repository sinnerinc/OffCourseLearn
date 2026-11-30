import { NextRequest, NextResponse } from 'next/server';
import { Collections } from '@/lib/pocketbase';
import { requireAdmin } from '@/lib/server-auth';
import { getVideoDuration } from '@/lib/course-scan';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;
    const { lessonId } = await params;
    const body = await request.json();

    const update: Record<string, string | number> = {};
    if (typeof body.title === 'string' && body.title.trim()) {
      update.title = body.title.trim();
    }
    if (typeof body.filePath === 'string' && body.filePath.trim()) {
      update.filePath = body.filePath.trim();
      update.duration = (await getVideoDuration(update.filePath as string)) ?? 0;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const pb = auth.pb;
    const lesson = await pb.collection(Collections.LESSONS).update(lessonId, update);

    return NextResponse.json({ id: lesson.id, title: lesson.title, filePath: lesson.filePath });
  } catch (error) {
    console.error('Error updating lesson:', error);
    return NextResponse.json({ error: 'Failed to update lesson' }, { status: 500 });
  }
}
