import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { getServerPocketBase, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';

const execFileAsync = promisify(execFile);

async function getVideoDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const duration = parseFloat(stdout.trim());
    return isFinite(duration) ? Math.round(duration) : 0;
  } catch (err: unknown) {
    const stdout = (err as { stdout?: string })?.stdout;
    if (stdout?.trim()) {
      const duration = parseFloat(stdout.trim());
      if (isFinite(duration)) return Math.round(duration);
    }
    logger.warn('LESSON', `ffprobe failed for "${path.basename(filePath)}": ${err instanceof Error ? err.message : String(err)}`);
    return 0;
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  try {
    const { lessonId } = await params;
    const body = await request.json();

    const update: Record<string, string | number> = {};
    if (typeof body.title === 'string' && body.title.trim()) {
      update.title = body.title.trim();
    }
    if (typeof body.filePath === 'string' && body.filePath.trim()) {
      update.filePath = body.filePath.trim();
      update.duration = await getVideoDuration(update.filePath as string);
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    const pb = getServerPocketBase();
    const lesson = await pb.collection(Collections.LESSONS).update(lessonId, update);

    return NextResponse.json({ id: lesson.id, title: lesson.title, filePath: lesson.filePath });
  } catch (error) {
    console.error('Error updating lesson:', error);
    return NextResponse.json({ error: 'Failed to update lesson' }, { status: 500 });
  }
}
