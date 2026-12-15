import { defaultSave, validateSave, type Save } from './save.ts';

// Every key is prefixed: other apps share the marloche.github.io origin.
const KEY = 'split-squad-save';

export function load(): Save {
  const raw = localStorage.getItem(KEY);
  if (!raw) return defaultSave();
  try {
    return validateSave(JSON.parse(raw));
  } catch {
    // Keep the broken copy so nothing is lost, then start fresh.
    localStorage.setItem(`${KEY}-broken-${Date.now()}`, raw);
    return defaultSave();
  }
}

export function store(save: Save): void {
  localStorage.setItem(KEY, JSON.stringify(save));
}
