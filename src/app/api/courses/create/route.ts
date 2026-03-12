import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { getServerPocketBase, Collections } from '@/lib/pocketbase';
import { extractFolderName } from '@/lib/utils';
import { generateSlug, ensureUniqueSlug } from '@/lib/slug';
import { logger } from '@/lib/logger';
import type { CreateCourseRequest, ScanCourseResponse, Course, Module, Lesson } from '@/types';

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
    logger.warn('COURSE', `ffprobe failed for "${path.basename(filePath)}": ${err instanceof Error ? err.message : String(err)}`);
    return 0;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: CreateCourseRequest = await request.json();
    const { folderPath, title, tags, modules, description, source, originalUrl, cost, currency, availableTill } = body;

    if (!folderPath) {
      return NextResponse.json({ error: 'folderPath is required' }, { status: 400 });
    }

    if (!modules || modules.length === 0) {
      return NextResponse.json({ error: 'No modules provided' }, { status: 400 });
    }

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
      tags: tags ?? [],
      description: description || undefined,
      source: source || undefined,
      originalUrl: originalUrl || undefined,
      cost: cost ?? undefined,
      currency: currency || undefined,
      availableTill: availableTill || undefined,
    });

    let totalLessons = 0;
    const courseLessonSlugs = new Set<string>();

    // Create modules and lessons in the order provided (sortOrder reflects user edits)
    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      const createdModule = await pb.collection(Collections.MODULES).create<Module>({
        title: mod.title,
        folderPath: mod.folderPath,
        sortOrder: i + 1,
        course: course.id,
      });

      for (let j = 0; j < mod.lessons.length; j++) {
        const lesson = mod.lessons[j];
        const lessonSlug = ensureUniqueSlug(generateSlug(lesson.title), courseLessonSlugs);
        courseLessonSlugs.add(lessonSlug);

        await pb.collection(Collections.LESSONS).create<Lesson>({
          title: lesson.title,
          slug: lessonSlug,
          filePath: lesson.filePath,
          sortOrder: j + 1,
          duration: await getVideoDuration(lesson.filePath),
          module: createdModule.id,
        });
        totalLessons++;
      }
    }

    const response: ScanCourseResponse = {
      course,
      modulesCount: modules.length,
      lessonsCount: totalLessons,
    };

    logger.info('COURSE', `Course added: "${courseTitle}" — ${modules.length} modules, ${totalLessons} lessons (from ${folderPath})`);

    return NextResponse.json(response);
  } catch (error) {
    logger.error('COURSE', `Course creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create course' },
      { status: 500 }
    );
  }
}
