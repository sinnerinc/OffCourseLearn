// Reads settings saved by older versions in localStorage (per device), used
// as defaults until the user saves settings to their profile.
export function readLegacyLocalSettings<T>(key: string): Partial<T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Partial<T>) : {};
  } catch {
    return {};
  }
}
