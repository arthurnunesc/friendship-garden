import { describe, expect, it } from 'vitest'
import { createExampleFriends, createExampleStorage } from './exampleGarden'
import { deriveWateringState, hasUpcomingBirthday, isValidFriend } from './Friend'

describe('example garden', () => {
  const now = new Date('2026-12-21T12:00:00.000Z')

  it('shows every plant state and a birthday with valid friends', () => {
    const friends = createExampleFriends(now)
    expect(friends.every(isValidFriend)).toBe(true)
    expect(friends.map((friend) => deriveWateringState(friend, now))).toEqual(['watered', 'nearing', 'dry', 'dry'])
    expect(friends.filter((friend) => hasUpcomingBirthday(friend, now)).map((friend) => friend.name)).toEqual(['Grandma Rosa'])
  })

  it('keeps changes in memory for one storage only', () => {
    const first = createExampleStorage(now)
    first.saveFriends([])
    expect(first.loadFriends()).toEqual([])
    expect(createExampleStorage(now).loadFriends()).toHaveLength(4)
  })
})
