import { afterEach, describe, expect, it, vi } from 'vitest'
import { createExampleFriends, createExampleStorage } from './exampleGarden'
import { localTourMemory, TOUR_SEEN_KEY } from '../components/GardenTour'
import { deriveWateringState, hasUpcomingBirthday, isValidFriend } from './Friend'

describe('example garden', () => {
  const now = new Date('2026-12-21T12:00:00.000Z')

  it('shows every plant state and a birthday with valid friends', () => {
    const friends = createExampleFriends(now)
    expect(friends.every(isValidFriend)).toBe(true)
    expect(friends.map((friend) => deriveWateringState(friend, now))).toEqual(['watered', 'nearing', 'dry', 'dry'])
    expect(friends.filter((friend) => hasUpcomingBirthday(friend, now)).map((friend) => friend.name)).toEqual(['Grandma Rosa'])
  })

  it('keeps a valid upcoming birthday when it falls on 29 February', () => {
    const leap = new Date('2028-02-25T12:00:00.000Z')
    const rosa = createExampleFriends(leap).find((friend) => friend.name === 'Grandma Rosa')!
    expect(rosa.birthday?.slice(5)).toBe('02-29')
    expect(hasUpcomingBirthday(rosa, leap)).toBe(true)
  })

  it('keeps changes in memory for one storage only', () => {
    const first = createExampleStorage(now)
    first.saveFriends([])
    expect(first.loadFriends()).toEqual([])
    expect(createExampleStorage(now).loadFriends()).toHaveLength(4)
  })
})

describe('tour memory', () => {
  afterEach(() => { vi.restoreAllMocks(); localStorage.removeItem(TOUR_SEEN_KEY) })

  it('remembers the tour on this device', () => {
    localStorage.removeItem(TOUR_SEEN_KEY)
    expect(localTourMemory.seen()).toBe(false)
    localTourMemory.markSeen()
    expect(localTourMemory.seen()).toBe(true)
  })

  it('does not block the garden when storage fails', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(localTourMemory.seen()).toBe(true)
    expect(() => localTourMemory.markSeen()).not.toThrow()
  })
})
