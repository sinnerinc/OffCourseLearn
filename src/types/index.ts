import type { RecordModel } from 'pocketbase';

export type CourseStatus = 'not_started' | 'in_progress' | 'completed' | 'archived';

export type UserRole = 'user' | 'admin';

export interface WatchSettings {
  autoMarkWatched: boolean;
  autoPlayNext: boolean;
  skipSeconds: number;
  pauseOnBookmark: boolean;
}

export interface ActivitySettings {
  lightMaxMinutes: number;
  mediumMaxMinutes: number;
}

// Per-user profile settings, stored as JSON on the user record.
export interface UserSettings {
  theme?: string; // light, dark or system
  lightTheme?: string; // colour themes, see src/lib/themes.ts
  darkTheme?: string;
  watch?: Partial<WatchSettings>;
  activity?: Partial<ActivitySettings>;
}

export interface AppUser extends RecordModel {
  email: string;
  name?: string;
  role?: UserRole;
  avatar?: string;
  verified?: boolean;
  settings?: UserSettings | null;
}

// Per-user course status. A course without a record counts as 'not_started'.
export interface CourseState extends RecordModel {
  user: string;
  course: string;
  status: CourseStatus;
}

export interface Tag extends RecordModel {
  name: string;
  color: string;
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
  // Not stored on the course: merged in client-side from the signed-in
  // user's course_states record (see use-courses.ts).
  status: CourseStatus;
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

export interface Activity extends RecordModel {
  user: string;
  course: string;
  date: string;
  seconds: number;
  expand?: {
    course?: Course;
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
  note?: string;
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

export type OtherCourseStatus = 'active' | 'archived';
export type OtherCourseCategory = 'wishlist' | 'other';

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
  category: OtherCourseCategory;
  user?: string;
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

// Wishlist courses are stored in the other_courses collection with category = 'wishlist'
export type WishlistCourseStatus = OtherCourseStatus;
export type WishlistCourse = OtherCourse;
export type CreateWishlistCourseRequest = Omit<CreateOtherCourseRequest, 'availableTill'>;

// Rescan course types

export type RescanLessonDiff =
  | { type: 'unchanged'; lessonId: string; filePath: string; title: string; durationUnknown?: boolean }
  | { type: 'durationChanged'; lessonId: string; filePath: string; title: string; oldDuration: number; newDuration: number }
  | { type: 'new'; filePath: string; title: string; diskSortOrder: number; duration: number | null }
  | { type: 'removed'; lessonId: string; filePath: string; title: string; duration: number; hasNotes: boolean; hasBookmarks: boolean }
  | {
      type: 'renamed';
      lessonId: string;
      oldFilePath: string;
      newFilePath: string;
      oldTitle: string;
      newTitle: string;
      oldDuration: number;
      newDuration: number | null;
      diskSortOrder: number;
      confidence: number;
    };

export interface RescanModuleDiff {
  status: 'unchanged' | 'new' | 'removed';
  moduleId?: string;
  folderPath: string;
  title: string;
  diskSortOrder?: number;
  lessons: RescanLessonDiff[];
  removedModuleInfo?: { lessonCount: number; anyHasNotesOrBookmarks: boolean };
}

export interface RescanDiffSummary {
  durationChanges: number;
  newLessons: number;
  removedLessons: number;
  renamedLessons: number;
  newModules: number;
  removedModules: number;
  hasAnyChanges: boolean;
}

export interface RescanDiffResult {
  courseId: string;
  folderMissing: boolean;
  modules: RescanModuleDiff[];
  summary: RescanDiffSummary;
}

export type RescanDiffResponse = RescanDiffResult;

export type MissingLessonAction = 'keep' | 'removeNoteFree' | 'removeAll';

export interface RescanApplyRequest {
  applyDurationChanges: boolean;
  applyNewLessons: boolean;
  missingLessonAction: MissingLessonAction;
  renameOverrides?: Array<{ lessonId: string; treatAs: 'removeAndAdd' }>;
}

export interface RescanApplyResponse {
  success: boolean;
  partial: boolean;
  modulesCreated: number;
  modulesOrphaned: number;
  modulesDeleted: number;
  lessonsCreated: number;
  lessonsRenamed: number;
  lessonsDurationUpdated: number;
  lessonsRemoved: number;
  notesDeleted: number;
  bookmarksDeleted: number;
  errors: Array<{ stage: string; target: string; message: string }>;
}

// Bulk rename of modules and lessons

export interface RenamedItem {
  id: string;
  title: string;
}

export interface RenameCourseRequest {
  modules: RenamedItem[];
  lessons: RenamedItem[];
}

export interface RenameCourseResponse {
  renamed: number;
  failed: number;
}
