export function parseSeedDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return new Date().toISOString()
  if (value.includes('T') || /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
  }
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}):(\d{2}))?/)
  if (!match) return new Date().toISOString()
  const [, dd, MM, yyyy, hh = '00', mm = '00', ss = '00'] = match
  const parsed = new Date(`${yyyy}-${MM}-${dd}T${hh}:${mm}:${ss}`)
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
}

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

const MONTH_NAMES = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']

export function monthLabel(moisAnnee: string): string {
  const [year, month] = moisAnnee.split('-')
  const index = parseInt(month, 10) - 1
  return `${MONTH_NAMES[index] ?? month} ${year}`
}

export function nextMonth(moisAnnee: string): string {
  const [year, month] = moisAnnee.split('-').map(Number)
  const date = new Date(year, month, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function currentMonth(): string {
  return new Date().toISOString().substring(0, 7)
}

export function relativeDate(iso: string | null): string {
  if (!iso) return 'Jamais'
  const time = new Date(iso).getTime()
  if (Number.isNaN(time)) return '—'
  const diff = Date.now() - time
  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < hour) return `Il y a ${Math.max(1, Math.floor(diff / minute))} min`
  if (diff < day) return `Il y a ${Math.floor(diff / hour)} h`
  if (diff < 30 * day) {
    const days = Math.floor(diff / day)
    return days === 1 ? 'Hier' : `Il y a ${days} j`
  }
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' })
}

export function bucketLabel(time: number, bucketMs: number): string {
  const date = new Date(time)
  if (bucketMs < 24 * 60 * 60 * 1000) {
    return `${String(date.getHours()).padStart(2, '0')}h`
  }
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
}
