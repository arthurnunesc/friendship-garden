import { useEffect, useRef, useState, type ReactNode } from 'react'

const Icon = ({ children }: { children: string }) => <span aria-hidden="true">{children}</span>

const STEPS: { title: string, body: ReactNode }[] = [
  {
    title: 'each friend is a plant',
    body: 'add the people you want to keep in touch with. your garden stays on this device unless you choose to sync it.',
  },
  {
    title: 'water after you talk',
    body: <>tap the water button (<Icon>💦</Icon>) after a call, a message, or a visit. you can add a short note to remember what you talked about.</>,
  },
  {
    title: 'see who needs you',
    body: <>
      <Icon>🪴</Icon> recently watered · <Icon>🌿</Icon> getting thirsty · <Icon>🥀</Icon> needs water
      · <Icon>🎂</Icon> birthday soon. friends who need water move to the top.
    </>,
  },
  {
    title: 'you choose the rhythm',
    body: 'set how often you want to talk with each friend. you can change it at any time in the friend’s details.',
  },
]

export const TOUR_SEEN_KEY = 'friendship-garden:v1:tour-seen'

export interface TourMemory {
  seen(): boolean
  markSeen(): void
}

/** Remembers the tour on this device only. A storage failure never blocks the garden. */
export const localTourMemory: TourMemory = {
  seen() {
    try { return localStorage.getItem(TOUR_SEEN_KEY) === '1' } catch { return true }
  },
  markSeen() {
    try { localStorage.setItem(TOUR_SEEN_KEY, '1') } catch { /* the tour may show again */ }
  },
}

export default function GardenTour({ onClose, focusOnOpen }: { onClose: () => void, focusOnOpen: boolean }) {
  const [step, setStep] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  // An automatic first-run tour must not steal focus, but every later step change keeps focus in the tour.
  const navigated = useRef(false)
  const close = useRef(onClose)
  close.current = onClose
  const last = step === STEPS.length - 1
  const current = STEPS[step]!
  const go = (next: number) => { navigated.current = true; setStep(next) }

  useEffect(() => {
    if (focusOnOpen || navigated.current) heading.current?.focus()
  }, [step, focusOnOpen])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <section className="garden-tour" aria-labelledby="garden-tour-title">
      <p className="garden-tour-progress">how it works · {step + 1} of {STEPS.length}</p>
      <h2 id="garden-tour-title" className="garden-tour-title" tabIndex={-1} ref={heading}>{current.title}</h2>
      <p className="garden-tour-body">{current.body}</p>
      <div className="garden-tour-actions">
        {step > 0 && <button type="button" className="tool-button" onClick={() => go(step - 1)}>back</button>}
        <button type="button" className="tool-button garden-tour-next" onClick={() => last ? onClose() : go(step + 1)}>
          {last ? 'done' : 'next'}
        </button>
        {!last && <button type="button" className="garden-tour-skip" onClick={onClose}>skip</button>}
      </div>
    </section>
  )
}
