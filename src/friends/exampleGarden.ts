import type { Friend } from './Friend'
import type { GardenStorage } from './storage'

const DAY = 86400000

function daysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * DAY).toISOString()
}

function birthdayInDays(now: Date, days: number): string {
  const date = new Date(now.getTime() + days * DAY)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  // 1956 is a leap year, so 29 February stays a valid birthday.
  return `1956-${month}-${day}`
}

/** Fictional friends that show each plant state. Dates are relative to `now`. */
export function createExampleFriends(now: Date = new Date()): Friend[] {
  const created = daysAgo(now, 120)
  return [
    {
      id: 'example-maya', name: 'Maya', cadenceDays: 7, createdAt: created,
      lastInteractionAt: daysAgo(now, 2),
      interactions: [
        { id: 'example-maya-1', date: daysAgo(now, 9), type: 'in-person', note: 'coffee after work' },
        { id: 'example-maya-2', date: daysAgo(now, 2), type: 'message', note: 'sent photos from the trip' },
      ],
    },
    {
      id: 'example-jonas', name: 'Jonas', cadenceDays: 14, createdAt: created,
      lastInteractionAt: daysAgo(now, 18),
      interactions: [{ id: 'example-jonas-1', date: daysAgo(now, 18), type: 'call' }],
    },
    {
      id: 'example-rosa', name: 'Grandma Rosa', cadenceDays: 30, createdAt: created,
      birthday: birthdayInDays(now, 4),
      lastInteractionAt: daysAgo(now, 50),
      interactions: [{ id: 'example-rosa-1', date: daysAgo(now, 50), type: 'call', note: 'asked about her garden' }],
    },
    { id: 'example-sam', name: 'Sam', cadenceDays: 21, createdAt: created, interactions: [] },
  ]
}

/**
 * Keeps the example garden in memory only. It never touches the local garden,
 * the account cache, or the server, so it cannot be synced, imported, or exported.
 */
export function createExampleStorage(now: Date = new Date()): GardenStorage {
  let friends = createExampleFriends(now)
  return {
    loadFriends: () => friends,
    saveFriends: (next) => { friends = [...next] },
  }
}
