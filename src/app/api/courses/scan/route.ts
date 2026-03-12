import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { getServerPocketBase, Collections } from '@/lib/pocketbase';
import { extractFolderName, extractFileName, isVideoFile, sortByNumber } from '@/lib/utils';
import { generateSlug, ensureUniqueSlug } from '@/lib/slug';
import { logger } from '@/lib/logger';
import type { ScanCourseRequest, ScanCourseResponse, Course, Module, Lesson } from '@/types';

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
    logger.warn('SCAN', `ffprobe failed for "${path.basename(filePath)}": ${err instanceof Error ? err.message : String(err)}`);
    return 0;
  }
}

interface ScannedModule {
  title: string;
  folderPath: string;
  sortOrder: number;
  lessons: ScannedLesson[];
}

interface ScannedLesson {
  title: string;
  filePath: string;
  sortOrder: number;
  duration: number;
}

async function scanDirectory(dirPath: string): Promise<ScannedModule[]> {
  const modules: ScannedModule[] = [];

  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    // Separate folders and files
    const folders = entries.filter((e) => e.isDirectory());
    const files = entries.filter((e) => e.isFile() && isVideoFile(e.name));

    // Sort folders and files naturally
    folders.sort((a, b) => sortByNumber(a.name, b.name));
    files.sort((a, b) => sortByNumber(a.name, b.name));

    // If there are video files directly in the root, create a "Main" module
    if (files.length > 0 && folders.length === 0) {
      modules.push({
        title: 'Main',
        folderPath: dirPath,
        sortOrder: 1,
        lessons: await Promise.all(files.map(async (file, index) => {
          const filePath = path.join(dirPath, file.name);
          return {
            title: extractFileName(file.name),
            filePath,
            sortOrder: index + 1,
            duration: await getVideoDuration(filePath),
          };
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
          lessons: await Promise.all(videoFiles.map(async (file, index) => {
            const filePath = path.join(folderPath, file.name);
            return {
              title: extractFileName(file.name),
              filePath,
              sortOrder: index + 1,
              duration: await getVideoDuration(filePath),
            };
          })),
        });
      }

      // Also check for nested subfolders (one level deep)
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
            lessons: await Promise.all(subVideoFiles.map(async (file, index) => {
              const filePath = path.join(subFolderPath, file.name);
              return {
                title: extractFileName(file.name),
                filePath,
                sortOrder: index + 1,
                duration: await getVideoDuration(filePath),
              };
            })),
          });
        }
      }
    }

    return modules;
  } catch {
    throw new Error(`Failed to scan directory: ${dirPath}`);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: ScanCourseRequest = await request.json();
    const { folderPath, title } = body;

    if (!folderPath) {
      return NextResponse.json(
        { error: 'folderPath is required' },
        { status: 400 }
      );
    }

    // Verify folder exists
    try {
      const stats = await fs.stat(folderPath);
      if (!stats.isDirectory()) {
        return NextResponse.json(
          { error: 'Path is not a directory' },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: 'Folder does not exist' },
        { status: 400 }
      );
    }

    // Scan directory
    const scannedModules = await scanDirectory(folderPath);

    if (scannedModules.length === 0) {
      return NextResponse.json(
        { error: 'No video files found in the folder' },
        { status: 400 }
      );
    }

    // Create course in PocketBase
    const pb = getServerPocketBase();

    // Generate unique course slug
    const courseTitle = title || extractFolderName(folderPath);
    const existingCourses = await pb.collection(Collections.COURSES).getFullList<Course>({ fields: 'slug' });
    const existingCourseSlugs = new Set(existingCourses.map((c) => c.slug));
    const courseSlug = ensureUniqueSlug(generateSlug(courseTitle), existingCourseSlugs);

    // Create course
    const course = await pb.collection(Collections.COURSES).create<Course>({
      title: courseTitle,
      slug: courseSlug,
      folderPath,
      status: 'not_started',
    });

    let totalLessons = 0;
    const courseLessonSlugs = new Set<string>();

    // Create modules and lessons
    for (const scannedModule of scannedModules) {
      const createdModule = await pb.collection(Collections.MODULES).create<Module>({
        title: scannedModule.title,
        folderPath: scannedModule.folderPath,
        sortOrder: scannedModule.sortOrder,
        course: course.id,
      });

      for (const scannedLesson of scannedModule.lessons) {
        const lessonSlug = ensureUniqueSlug(generateSlug(scannedLesson.title), courseLessonSlugs);
        courseLessonSlugs.add(lessonSlug);

        await pb.collection(Collections.LESSONS).create<Lesson>({
          title: scannedLesson.title,
          slug: lessonSlug,
          filePath: scannedLesson.filePath,
          sortOrder: scannedLesson.sortOrder,
          duration: scannedLesson.duration,
          module: createdModule.id,
        });
        totalLessons++;
      }
    }

    const response: ScanCourseResponse = {
      course,
      modulesCount: scannedModules.length,
      lessonsCount: totalLessons,
    };

    logger.info('COURSE', `Course added: "${courseTitle}" — ${scannedModules.length} modules, ${totalLessons} lessons (from ${folderPath})`);

    return NextResponse.json(response);
  } catch (error) {
    logger.error('COURSE', `Course scan failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to scan course' },
      { status: 500 }
    );
  }
}
