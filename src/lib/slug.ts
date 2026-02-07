/**
 * Remove diacritical marks (accents) from a string.
 * e.g. "Jak rzeźko wstawać" → "Jak rzezko wstawac"
 */
export function removeDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Generate a URL-friendly slug from a title.
 * Removes diacritics, lowercases, replaces non-alphanumeric with hyphens,
 * collapses multiple hyphens, trims, and truncates to max 60 chars at word boundary.
 */
export function generateSlug(title: string): string {
  let slug = removeDiacritics(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!slug) return 'untitled';

  // Truncate at word boundary (hyphen) if over 60 chars
  if (slug.length > 60) {
    slug = slug.substring(0, 60);
    const lastHyphen = slug.lastIndexOf('-');
    if (lastHyphen > 0) {
      slug = slug.substring(0, lastHyphen);
    }
  }

  return slug || 'untitled';
}

/**
 * Ensure a slug is unique by appending -2, -3, etc. if collisions exist.
 */
export function ensureUniqueSlug(baseSlug: string, existingSlugs: Set<string>): string {
  if (!existingSlugs.has(baseSlug)) return baseSlug;

  let counter = 2;
  while (existingSlugs.has(`${baseSlug}-${counter}`)) {
    counter++;
  }
  return `${baseSlug}-${counter}`;
}
