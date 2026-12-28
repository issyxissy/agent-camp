import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WatcherSettingsSchema, type WatcherSettings } from '../shared/types.js';

export function getDefaultWatcherSettings(): WatcherSettings {
  return {
    watchTargets: [
      '~/.gemini/antigravity/brain',
      path.join(process.cwd(), '.gemini'),
    ],
    ignorePatterns: [
      '/tasks/',
      '/.user_uploaded/',
      '\\.(png|jpg|jpeg|gif|webp|svg|pdf|mp4)$',
    ],
  };
}

export function expandHomePath(target: string): string {
  if (target === '~') {
    return os.homedir();
  }
  if (target.startsWith('~/')) {
    return path.join(os.homedir(), target.slice(2));
  }
  return target;
}

export function loadWatcherSettings(settingsFilePath: string): WatcherSettings {
  try {
    if (!fs.existsSync(settingsFilePath)) {
      return getDefaultWatcherSettings();
    }
    const raw = fs.readFileSync(settingsFilePath, 'utf-8');
    const parsed = WatcherSettingsSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      return parsed.data;
    }
  } catch {
    // 読み込み・パース失敗時はデフォルトにフォールバック
  }
  return getDefaultWatcherSettings();
}

export function saveWatcherSettings(settingsFilePath: string, settings: WatcherSettings): void {
  fs.mkdirSync(path.dirname(settingsFilePath), { recursive: true });
  fs.writeFileSync(settingsFilePath, JSON.stringify(settings, null, 2), 'utf-8');
}
