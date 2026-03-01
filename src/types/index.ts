import type { RecordModel } from 'pocketbase';

export type CourseStatus = 'not_started' | 'in_progress' | 'completed';

export interface Tag extends RecordModel {
  name: string;
  color: string;
  user?: string;
}

export interface Source extends RecordModel {
  name: string;
}

export interface Currency extends RecordModel {
  code: string;
  symbol?: string;
  name?: string;
}

export interface Course extends RecordModel {
  title: string;
  slug: string;
  description?: string;
  folderPath: string;
  thumbnailPath?: string;
  status: CourseStatus;
  user?: string;
  tags?: string[];
  source?: string;
  originalUrl?: string;
  cost?: number;
  currency?: string;
  availableTill?: string;
  expand?: {
    tags?: Tag[];
    source?: Source;
    currency?: Currency;
  };
}

export interface Module extends RecordModel {
  title: string;
  folderPath: string;
  sortOrder: number;
  course: string;
  expand?: {
    course?: Course;
  };
}

export interface Lesson extends RecordModel {
  title: string;
  slug: string;
  filePath: string;
  duration?: number;
  sortOrder: number;
  module: string;
  expand?: {
    module?: Module & {
      expand?: {
        course?: Course;
      };
    };
  };
}

export interface Progress extends RecordModel {
  lesson: string;
  user?: string;
  completed: boolean;
  watchedSeconds: number;
  lastWatched?: string;
  expand?: {
    lesson?: Lesson;
  };
}

export interface Note extends RecordModel {
  lesson: string;
  user?: string;
  content: string;
  expand?: {
    lesson?: Lesson;
  };
}

export interface Bookmark extends RecordModel {
  lesson: string;
  user?: string;
  timestamp: number;
  label: string;
  expand?: {
    lesson?: Lesson;
  };
}

// Extended types with relations
export interface CourseWithModules extends Course {
  modules?: ModuleWithLessons[];
}

export interface ModuleWithLessons extends Module {
  lessons?: LessonWithProgress[];
}

export interface LessonWithProgress extends Lesson {
  progress?: Progress;
  notes?: Note;
  bookmarks?: Bookmark[];
}

// API request types
export interface ScanCourseRequest {
  folderPath: string;
  title?: string;
}

export interface ScanCourseResponse {
  course: Course;
  modulesCount: number;
  lessonsCount: number;
}

// Stats types
export interface CourseStats {
  totalCourses: number;
  inProgress: number;
  completed: number;
  notStarted: number;
  totalLessons: number;
  completedLessons: number;
  totalWatchTime: number;
}

// Filter types
export interface CourseFilters {
  status?: CourseStatus | 'all';
  tags?: string[];
  search?: string;
}

// File browser types
export interface BrowseFolderEntry {
  name: string;
  path: string;
  videoCount: number;
  subfolderCount: number;
}

export interface BrowseFoldersResponse {
  basePath: string;
  currentPath: string;
  parentPath: string | null;
  entries: BrowseFolderEntry[];
}

// Course preview types
export interface PreviewLesson {
  title: string;
  filePath: string;
  sortOrder: number;
}

export interface PreviewModule {
  title: string;
  folderPath: string;
  sortOrder: number;
  lessons: PreviewLesson[];
}

export interface PreviewCourseResponse {
  title: string;
  folderPath: string;
  modules: PreviewModule[];
}

export interface CreateCourseRequest {
  folderPath: string;
  title: string;
  tags: string[];
  modules: PreviewModule[];
  description?: string;
  source?: string;
  originalUrl?: string;
  cost?: number;
  currency?: string;
  availableTill?: string;
}

export type WishlistCourseStatus = 'active' | 'archived';

export interface WishlistCourse extends RecordModel {
  name: string;
  slug: string;
  description?: string;
  source?: string;
  originalUrl?: string;
  cost?: number;
  currency?: string;
  notes?: string;
  tags?: string[];
  status: WishlistCourseStatus;
  expand?: {
    tags?: Tag[];
    source?: Source;
    currency?: Currency;
  };
}

export interface CreateWishlistCourseRequest {
  name: string;
  description?: string;
  source?: string;
  originalUrl?: string;
  cost?: number;
  currency?: string;
  notes?: string;
  tags?: string[];
}

export type OtherCourseStatus = 'active' | 'archived';

export interface OtherCourse extends RecordModel {
  name: string;
  slug: string;
  description?: string;
  source?: string;
  originalUrl?: string;
  cost?: number;
  currency?: string;
  notes?: string;
  tags?: string[];
  availableTill?: string;
  status: OtherCourseStatus;
  expand?: {
    tags?: Tag[];
    source?: Source;
    currency?: Currency;
  };
}

export interface CreateOtherCourseRequest {
  name: string;
  description?: string;
  source?: string;
  originalUrl?: string;
  cost?: number;
  currency?: string;
  notes?: string;
  tags?: string[];
  availableTill?: string;
}
