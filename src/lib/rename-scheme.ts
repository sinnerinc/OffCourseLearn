// Bulk clean-up of module and lesson names ("quick rename"). Pure functions,
// used for the live preview in both the add-course and the rename dialogs.

export type RenameCase = 'keep' | 'lower' | 'upper' | 'pascal' | 'sentence';
export type LessonNumbering = 'none' | 'perModule' | 'continuous';

export interface RenameOptions {
  letterCase: RenameCase;
  underscoresToSpaces: boolean;
  dashesToSpaces: boolean;
  numberModules: boolean;
  numberLessons: LessonNumbering;
  // Only relevant when numbering: drop the number a name already starts with,
  // so "01-intro" becomes "1. intro" and not "1. 01-intro".
  replaceExistingNumbers: boolean;
}

export const DEFAULT_RENAME_OPTIONS: RenameOptions = {
  letterCase: 'keep',
  underscoresToSpaces: false,
  dashesToSpaces: false,
  numberModules: false,
  numberLessons: 'none',
  replaceExistingNumbers: true,
};

interface RenamableItem {
  title: string;
  // Edited by hand on top of a clean-up: case and separators are left alone.
  keepFormatting?: boolean;
}

// "01 ", "1. ", "03_", "1.2 - ", "4) " — but not "3D" or "2024 recap".
const LEADING_NUMBER = /^\s*\d{1,3}(?:\.\d{1,3})*[\s._)\-–:]+/;

export function isFormattingActive(options: RenameOptions): boolean {
  return options.letterCase !== 'keep' || options.underscoresToSpaces || options.dashesToSpaces;
}

function applyCase(title: string, letterCase: RenameCase): string {
  switch (letterCase) {
    case 'lower':
      return title.toLowerCase();
    case 'upper':
      return title.toUpperCase();
    case 'pascal':
      // Combining marks count as part of a word (macOS file names are often
      // decomposed), and so do apostrophes ("don't" -> "Don't").
      return title
        .toLowerCase()
        .replace(/(^|[^\p{L}\p{M}\p{N}'’])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
    case 'sentence':
      // First letter, not first character: "01-INTRO" -> "01-Intro".
      return title.toLowerCase().replace(/\p{L}/u, (letter) => letter.toUpperCase());
    default:
      return title;
  }
}

function cleanTitle(item: RenamableItem, options: RenameOptions, numbered: boolean): string {
  let title = item.title;
  if (numbered && options.replaceExistingNumbers) {
    title = title.replace(LEADING_NUMBER, '');
  }
  if (!item.keepFormatting) {
    if (options.underscoresToSpaces) title = title.replace(/_+/g, ' ');
    if (options.dashesToSpaces) title = title.replace(/[-–—]+/g, ' ');
    if (options.underscoresToSpaces || options.dashesToSpaces) title = title.replace(/\s+/g, ' ');
    title = applyCase(title, options.letterCase);
  }
  // Never end up with an empty name (e.g. a file called "01_.mp4").
  return title.trim() || item.title;
}

// "1. ", or "01. " when there are more than 9 items, and so on.
function numberPrefix(position: number, total: number): string {
  return `${String(position).padStart(String(total).length, '0')}. `;
}

/** Returns the same structure with the rename options applied to every title. */
export function applyRenameOptions<L extends RenamableItem, M extends RenamableItem & { lessons: L[] }>(
  modules: M[],
  options: RenameOptions
): M[] {
  const totalLessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  const numberLessons = options.numberLessons !== 'none';
  let lessonsBefore = 0;

  return modules.map((mod, mi) => {
    const continuous = options.numberLessons === 'continuous';
    const offset = continuous ? lessonsBefore : 0;
    const total = continuous ? totalLessons : mod.lessons.length;
    lessonsBefore += mod.lessons.length;

    return {
      ...mod,
      title:
        (options.numberModules ? numberPrefix(mi + 1, modules.length) : '') +
        cleanTitle(mod, options, options.numberModules),
      lessons: mod.lessons.map((lesson, li) => ({
        ...lesson,
        title:
          (numberLessons ? numberPrefix(offset + li + 1, total) : '') +
          cleanTitle(lesson, options, numberLessons),
      })),
    };
  });
}

/**
 * Turns a title typed over a previewed one back into a stored title. The
 * generated number is dropped, as it's added again when displayed.
 */
export function editRenamedTitle(
  shownTitle: string,
  editedTitle: string,
  options: RenameOptions,
  numbered: boolean
): { title: string; keepFormatting: boolean } {
  const prefix = numbered ? shownTitle.match(/^\d+\. /)?.[0] ?? '' : '';
  const title = prefix && editedTitle.startsWith(prefix) ? editedTitle.slice(prefix.length).trim() : editedTitle;
  return { title: title || editedTitle, keepFormatting: isFormattingActive(options) };
}
