import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { isVideoFile, sortByNumber } from '@/lib/utils';
import { requireAdmin } from '@/lib/server-auth';
import type { BrowseFoldersResponse, BrowseFolderEntry } from '@/types';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const coursesPathEnv = process.env.COURSES_PATH;
  const basePath = path.resolve(coursesPathEnv || os.homedir());
  const rawPath = request.nextUrl.searchParams.get('path');
  const currentPath = rawPath ? path.resolve(rawPath) : basePath;

  // Security: prevent path traversal outside basePath
  if (!currentPath.startsWith(basePath)) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }

  // Verify path exists and is a directory
  try {
    const stats = await fs.stat(currentPath);
    if (!stats.isDirectory()) {
      return NextResponse.json({ error: `Path is not a directory: ${currentPath}` }, { status: 400 });
    }
  } catch {
    const hint = coursesPathEnv
      ? `Path does not exist: ${currentPath}`
      : `Path does not exist: ${currentPath} — COURSES_PATH is not set, defaulting to home directory`;
    return NextResponse.json({ error: hint }, { status: 400 });
  }

  // List entries
  let dirEntries;
  try {
    dirEntries = await fs.readdir(currentPath, { withFileTypes: true });
  } catch {
    return NextResponse.json({ error: 'Failed to read directory' }, { status: 500 });
  }

  const folders = dirEntries.filter((e) => e.isDirectory());
  folders.sort((a, b) => sortByNumber(a.name, b.name));

  const entries: BrowseFolderEntry[] = await Promise.all(
    folders.map(async (folder) => {
      const folderPath = path.join(currentPath, folder.name);
      let videoCount = 0;
      let subfolderCount = 0;

      try {
        const children = await fs.readdir(folderPath, { withFileTypes: true });
        videoCount = children.filter((c) => c.isFile() && isVideoFile(c.name)).length;
        subfolderCount = children.filter((c) => c.isDirectory()).length;
      } catch {
        // ignore unreadable dirs
      }

      return {
        name: folder.name,
        path: folderPath,
        videoCount,
        subfolderCount,
      };
    })
  );

  const parentPath =
    currentPath === basePath ? null : path.dirname(currentPath);

  const response: BrowseFoldersResponse = {
    basePath,
    currentPath,
    parentPath,
    entries,
  };

  return NextResponse.json(response);
}
