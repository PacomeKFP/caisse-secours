import type { AppSettings } from '../../types'
import { defaultSettings } from '../storage-constants'
import { loadSettings, storeSettings } from './io'

export const getAppSettings = (): Promise<AppSettings> =>
  loadSettings()

export async function saveAppSettings(next: AppSettings): Promise<void> {
  const delay = Math.min(24, Math.max(1, Math.round(next.archiveDelayMonths) || 3))
  await storeSettings({ archiveDelayMonths: delay })
}

export async function ensureSettings(): Promise<AppSettings> {
  const settings = await loadSettings()
  if (!settings || !Number.isFinite(settings.archiveDelayMonths)) {
    const defaults = defaultSettings()
    await storeSettings(defaults)
    return defaults
  }
  return settings
}
