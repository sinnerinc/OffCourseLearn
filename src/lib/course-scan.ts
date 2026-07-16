import { promises as fs } from 'fs';
import { execFile } from 'child_process';
import path from 'path';
import { promisify } from 'util';
import { extractFolderName, extractFileName, isVideoFile, sortByNumber } from '@/lib/utils';
import { logger } from '@/lib/logger';
import type { PreviewModule } from '@/types';

const execFileAsync = promisify(execFile);

/**
 * Walk a course folder and build the module/lesson structure exactly as it
 * exists on disk right now. Shared by course creation (preview/create) and
 * rescan, so the two flows can never disagree about what counts as a module
 * or a lesson.
 */
export async function scanCourseDirectory(dirPath: string): Promise<PreviewModule[]> {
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

/**
 * Probe a video file's duration via ffprobe. Returns null (not 0) on failure
 * so callers can distinguish "couldn't read duration" from "duration is
 * genuinely zero" and avoid clobbering a previously known-good value.
 */
export async function getVideoDuration(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const duration = parseFloat(stdout.trim());
    return isFinite(duration) ? Math.round(duration) : null;
  } catch (err: unknown) {
    const stdout = (err as { stdout?: string })?.stdout;
    if (stdout?.trim()) {
      const duration = parseFloat(stdout.trim());
      if (isFinite(duration)) return Math.round(duration);
    }
    logger.warn('COURSE', `ffprobe failed for "${path.basename(filePath)}": ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

/**
 * Run an async function over a list of items with a bounded number of
 * concurrent in-flight calls, preserving input order in the result array.
 */
export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await fn(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);

  return results;
}
