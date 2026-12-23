import { SEED_ASSETS, SEED_PROJECTS } from '../data/seedProjects';
import type { AssetItem, ToonflowProject } from '../types/toonflow';

const PROJECTS_KEY = 'toonflow_projects_v1';
const ASSETS_KEY = 'toonflow_assets_v1';
const THEME_KEY = 'toonflow_theme_v1';

export function loadProjects(): ToonflowProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return SEED_PROJECTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_PROJECTS;
  } catch {
    return SEED_PROJECTS;
  }
}

export function saveProjects(projects: ToonflowProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadGlobalAssets(): AssetItem[] {
  try {
    const raw = localStorage.getItem(ASSETS_KEY);
    if (!raw) return SEED_ASSETS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SEED_ASSETS;
  } catch {
    return SEED_ASSETS;
  }
}

export function saveGlobalAssets(assets: AssetItem[]): void {
  try {
    localStorage.setItem(ASSETS_KEY, JSON.stringify(assets));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
