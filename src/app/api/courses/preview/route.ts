import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import { extractFolderName } from '@/lib/utils';
import { scanCourseDirectory } from '@/lib/course-scan';
import { requireAdmin } from '@/lib/server-auth';
import type { PreviewCourseResponse } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;
    const body = await request.json();
    const { folderPath } = body;

    if (!folderPath) {
      return NextResponse.json({ error: 'folderPath is required' }, { status: 400 });
    }

    // Verify folder exists
    try {
      const stats = await fs.stat(folderPath);
      if (!stats.isDirectory()) {
        return NextResponse.json({ error: 'Path is not a directory' }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: 'Folder does not exist' }, { status: 400 });
    }

    const modules = await scanCourseDirectory(folderPath);

    if (modules.length === 0) {
      return NextResponse.json({ error: 'No video files found in the folder' }, { status: 400 });
    }

    const response: PreviewCourseResponse = {
      title: extractFolderName(folderPath),
      folderPath,
      modules,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error previewing course:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to preview course' },
      { status: 500 }
    );
  }
}
