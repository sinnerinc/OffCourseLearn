import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import { Collections } from '@/lib/pocketbase';
import { getRequestPocketBase } from '@/lib/server-auth';
import { getMimeType } from '@/lib/utils';
import type { Lesson } from '@/types';

// MIME types that Safari supports natively
const SAFARI_SUPPORTED_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-m4v',
]);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  try {
    const { lessonId } = await params;

    const pb = getRequestPocketBase(request);
    let lesson: Lesson;

    try {
      lesson = await pb.collection(Collections.LESSONS).getOne<Lesson>(lessonId);
    } catch {
      return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
    }

    const filePath = lesson.filePath;
    const mimeType = getMimeType(filePath);

    let fileExists = false;
    let fileSize: number | null = null;

    try {
      const stat = await fs.stat(filePath);
      fileExists = true;
      fileSize = stat.size;
    } catch {
      fileExists = false;
    }

    return NextResponse.json({
      title: lesson.title,
      filePath,
      fileExists,
      fileSize,
      mimeType,
      duration: lesson.duration ?? null,
      safariCompatible: SAFARI_SUPPORTED_TYPES.has(mimeType),
    });
  } catch (error) {
    console.error('Error fetching lesson details:', error);
    return NextResponse.json({ error: 'Failed to fetch lesson details' }, { status: 500 });
  }
}
