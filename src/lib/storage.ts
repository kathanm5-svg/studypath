import type { AccessibilitySettings, Curriculum } from '../types/study';

const CURRICULA_KEY = 'studypath:curricula:v1';
const ACTIVE_ID_KEY = 'studypath:activeId:v1';
const A11Y_KEY = 'studypath:a11y:v1';

export const DEFAULT_A11Y_SETTINGS: AccessibilitySettings = {
  highContrast: false,
  fontScale: 1,
  reducedMotion: false,
};

export function loadCurricula(fallback: Curriculum[]): Curriculum[] {
  try {
    const raw = window.localStorage.getItem(CURRICULA_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as Curriculum[];
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveCurricula(curricula: Curriculum[]): void {
  try {
    window.localStorage.setItem(CURRICULA_KEY, JSON.stringify(curricula));
  } catch {
    // Ignore quota / private browsing storage errors
  }
}

export function loadActiveCurriculumId(fallbackId: string): string {
  try {
    return window.localStorage.getItem(ACTIVE_ID_KEY) || fallbackId;
  } catch {
    return fallbackId;
  }
}

export function saveActiveCurriculumId(id: string): void {
  try {
    window.localStorage.setItem(ACTIVE_ID_KEY, id);
  } catch {
    // Ignore storage errors
  }
}

export function loadA11ySettings(): AccessibilitySettings {
  try {
    const raw = window.localStorage.getItem(A11Y_KEY);
    if (!raw) return DEFAULT_A11Y_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      highContrast: Boolean(parsed.highContrast),
      fontScale:
        parsed.fontScale === 0.9 ||
        parsed.fontScale === 1 ||
        parsed.fontScale === 1.15 ||
        parsed.fontScale === 1.3
          ? parsed.fontScale
          : 1,
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return DEFAULT_A11Y_SETTINGS;
  }
}

export function saveA11ySettings(settings: AccessibilitySettings): void {
  try {
    window.localStorage.setItem(A11Y_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
