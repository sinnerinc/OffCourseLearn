import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { extractFolderName, extractFileName, isVideoFile, sortByNumber } from '@/lib/utils';
import type { PreviewCourseResponse, PreviewModule } from '@/types';

async function scanDirectory(dirPath: string): Promise<PreviewModule[]> {
  const modules: PreviewModule[] = [];

  const entries = await fs.readdir(dirPath, { withFileTypes: true });

  const folders = entries.filter((e) => e.isDirectory());
  const files = entries.filter((e) => e.isFile() && isVideoFile(e.name));

  folders.sort((a, b) => sortByNumber(a.name, b.name));
  files.sort((a, b) => sortByNumber(a.name, b.name));

  // If there are video files directly in the root and no subfolders, create a "Main" module
  if (files.length > 0 && folders.length === 0) {
    modules.push({
      title: 'Main',
      folderPath: dirPath,
      sortOrder: 1,
      lessons: files.map((file, index) => ({
        title: extractFileName(file.name),
        filePath: path.join(dirPath, file.name),
        sortOrder: index + 1,
      })),
    });
  }

  // Process subfolders as modules
  for (let i = 0; i < folders.length; i++) {
    const folder = folders[i];
    const folderPath = path.join(dirPath, folder.name);

    const moduleFiles = await fs.readdir(folderPath, { withFileTypes: true });
    const videoFiles = moduleFiles
      .filter((f) => f.isFile() && isVideoFile(f.name))
      .sort((a, b) => sortByNumber(a.name, b.name));

    if (videoFiles.length > 0) {
      modules.push({
        title: extractFolderName(folder.name),
        folderPath,
        sortOrder: i + 1,
        lessons: videoFiles.map((file, index) => ({
          title: extractFileName(file.name),
          filePath: path.join(folderPath, file.name),
          sortOrder: index + 1,
        })),
      });
    }

    // Check for nested subfolders (one level deep)
    const subFolders = moduleFiles
      .filter((f) => f.isDirectory())
      .sort((a, b) => sortByNumber(a.name, b.name));

    for (let j = 0; j < subFolders.length; j++) {
      const subFolder = subFolders[j];
      const subFolderPath = path.join(folderPath, subFolder.name);

      const subFiles = await fs.readdir(subFolderPath, { withFileTypes: true });
      const subVideoFiles = subFiles
        .filter((f) => f.isFile() && isVideoFile(f.name))
        .sort((a, b) => sortByNumber(a.name, b.name));

      if (subVideoFiles.length > 0) {
        modules.push({
          title: `${extractFolderName(folder.name)} - ${extractFolderName(subFolder.name)}`,
          folderPath: subFolderPath,
          sortOrder: modules.length + 1,
          lessons: subVideoFiles.map((file, index) => ({
            title: extractFileName(file.name),
            filePath: path.join(subFolderPath, file.name),
            sortOrder: index + 1,
          })),
        });
      }
    }
  }

  return modules;
}

export async function POST(request: NextRequest) {
  try {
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

    const modules = await scanDirectory(folderPath);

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
