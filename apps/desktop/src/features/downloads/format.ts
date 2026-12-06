import { invoke } from '@tauri-apps/api/core';

export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unit = Math.min(Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)), 4);
  return `${(bytes / 1024 ** unit).toFixed(unit < 3 ? 0 : 1)} ${units[unit]}`;
}

export const getDiskSpace = (folder: string) =>
  invoke<{ free: number; total: number }>('downloads_disk_space', { folder });
