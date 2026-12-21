import { useEffect, useLayoutEffect, useState, useRef, useSyncExternalStore } from 'react'
import './App.css'
import { exportGarden, validateAndImportGarden, type Friend, type LogInteractionInput, type EditFriendInput } from './friends/Friend'
import { localStorageStore } from './friends/storage'
import type { GardenStorage } from './friends/storage'
import { useGardenStore } from './friends/useGardenStore'
import AddFriendForm, { type AddFriendData } from './components/AddFriendForm'
import FriendList from './components/FriendList'
import AccountSection from './components/AccountSection'
import GardenTour, { localTourMemory, type TourMemory } from './components/GardenTour'
import { createExampleStorage } from './friends/exampleGarden'
import type { GardenAccount } from './sync/gardenAccount'
import { useBrowserAccount } from './sync/useBrowserAccount'

const subscribeNothing = () => () => {}
const noAccount = () => null

function EmptyGarden({ onAdd, onExample, accountGarden }: { onAdd: () => void, onExample?: () => void, accountGarden: boolean }) {
  return (
    <>
      <p className="garden-subtitle">
        your garden starts empty, you choose who belongs here.
      </p>
      <ul className="garden-how" aria-label="how it works">
        <li><span aria-hidden="true">🪴</span> each friend is a plant.</li>
        <li><span aria-hidden="true">💦</span> water it after you talk: a call, a message, or a visit.</li>
        <li><span aria-hidden="true">🥀</span> plants dry out when it’s been too long. you choose how often for each friend.</li>
      </ul>
      <div className="garden-use">
        <p>{accountGarden ? 'this is your account garden.' : 'this garden stays on your device.'}</p>
        <p>private by default.</p>
      </div>
      <button className="add-friend-button" type="button" onClick={onAdd}>
        add your first friend
      </button>
      {onExample && <button className="tool-button garden-example-button" type="button" onClick={onExample}>
        explore an example garden
      </button>}
    </>
  )
}

interface PopulatedGardenProps {
  friends: Friend[]
  onAdd: () => void
  onWater: (friendId: string, input?: LogInteractionInput) => boolean | void
  onEdit: (friendId: string, input: EditFriendInput) => boolean | void
  onRemove: (friendId: string) => void
  onRemoveInteraction: (friendId: string, interactionId: string) => void
}

function PopulatedGarden({ friends, onAdd, onWater, onEdit, onRemove, onRemoveInteraction }: PopulatedGardenProps) {
  return (
    <>
      <h2 className="garden-label">
        your garden has {friends.length} {friends.length === 1 ? 'plant' : 'plants'}
      </h2>
      <div className="garden-scroll">
        <FriendList friends={friends} onWater={onWater} onEdit={onEdit} onRemove={onRemove} onRemoveInteraction={onRemoveInteraction} />
      </div>
      <button className="add-friend-button" type="button" onClick={onAdd}>
        add a friend
      </button>
    </>
  )
}

interface GardenViewProps {
  accountGarden: boolean
  friends: Friend[]
  isAdding: boolean
  onStartAdd: () => void
  onCancelAdd: () => void
  onAddFriend: (data: AddFriendData) => boolean | void
  onExample?: () => void
  onWater: (friendId: string, input?: LogInteractionInput) => boolean | void
  onEdit: (friendId: string, input: EditFriendInput) => boolean | void
  onRemove: (friendId: string) => void
  onRemoveInteraction: (friendId: string, interactionId: string) => void
}

function GardenView({
  accountGarden,
  friends,
  isAdding,
  onStartAdd,
  onCancelAdd,
  onAddFriend,
  onExample,
  onWater,
  onEdit,
  onRemove,
  onRemoveInteraction,
}: GardenViewProps) {
  if (isAdding) {
    return <AddFriendForm onSubmit={onAddFriend} onCancel={onCancelAdd} />
  }

  if (friends.length === 0) {
    return <EmptyGarden onAdd={onStartAdd} onExample={onExample} accountGarden={accountGarden} />
  }

  return <PopulatedGarden friends={friends} onAdd={onStartAdd} onWater={onWater} onEdit={onEdit} onRemove={onRemove} onRemoveInteraction={onRemoveInteraction} />
}

interface AppProps {
  storage?: GardenStorage
  account?: GardenAccount
  /** Defaults to device storage for the real garden; other gardens (tests) never auto-show the tour. */
  tour?: TourMemory
}

const alwaysSeen: TourMemory = { seen: () => true, markSeen: () => {} }

function App({ storage = localStorageStore, account: injectedAccount, tour: tourProp }: AppProps) {
  const { account, issue: accountIssue } = useBrowserAccount(storage, injectedAccount)
  const accountState = useSyncExternalStore(account?.subscribe ?? subscribeNothing, account?.getSnapshot ?? noAccount, noAccount)
  // The example garden lives in memory only, so no sync, import, or export path can reach it.
  const [exampleStorage, setExampleStorage] = useState<GardenStorage | null>(null)
  const activeStorage = exampleStorage ?? accountState?.storage ?? storage
  const tourMemory = tourProp ?? (storage === localStorageStore ? localTourMemory : alwaysSeen)
  const [tour, setTour] = useState<{ mode: 'auto' | 'replay', run: number } | null>(() =>
    activeStorage.loadFriends().length === 0 && !tourMemory.seen() ? { mode: 'auto', run: 0 } : null)
  const tourButton = useRef<HTMLButtonElement>(null)
  const closeTour = () => {
    tourMemory.markSeen()
    if (tour?.mode === 'replay') tourButton.current?.focus()
    setTour(null)
  }
  const { friends, addFriend, waterFriend, updateFriend, removeFriend, removeInteraction, replaceGarden, error: saveError } = useGardenStore(activeStorage)
  const [isAdding, setIsAdding] = useState(false)
  // The first-run tour is for an empty garden. Close it when real friends appear, e.g. a synced account garden.
  const hasRealFriends = !exampleStorage && friends.length > 0
  useEffect(() => {
    if (hasRealFriends) setTour((current) => current?.mode === 'auto' ? null : current)
  }, [hasRealFriends])
  const signInFailed = new URLSearchParams(window.location.search).has('sign-in-error')
  const [feedback, setFeedback] = useState<string | null>(signInFailed
    ? 'Sign-in did not finish. Open account & sync and try again. Your local garden is unchanged.' : null)
  const [feedbackType, setFeedbackType] = useState<'success' | 'error'>(signInFailed ? 'error' : 'success')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const importRequest = useRef(0)
  const [pendingImport, setPendingImport] = useState<{ storage: GardenStorage; friends: Friend[] } | null>(null)
  const importPreview = pendingImport?.storage === activeStorage ? pendingImport : null
  useEffect(() => {
    // Sign-in results arrive as query values. Show the message once, then keep them out of the address bar and history.
    const url = new URL(window.location.href)
    if (!url.searchParams.has('sign-in-error')) return
    for (const name of ['sign-in-error', 'error', 'error_description']) url.searchParams.delete(name)
    window.history.replaceState(window.history.state, '', url.href)
  }, [])
  useLayoutEffect(() => {
    setPendingImport(null)
    return () => { importRequest.current++ }
  }, [activeStorage])

  useEffect(() => {
    if (!account) return
    const refresh = () => { void account.refresh() }
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('focus', refresh)
      account.pause()
    }
  }, [account])

  const showFeedback = (msg: string, type: 'success' | 'error') => {
    setFeedback(msg)
    setFeedbackType(type)
    setTimeout(() => setFeedback(null), 4000)
  }

  const handleAddFriend = (data: AddFriendData) => {
    const saved = addFriend(data)
    if (saved) setIsAdding(false)
    return saved
  }

  const handleExport = () => {
    const payload = exportGarden(friends)
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `friendship-garden-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showFeedback('garden exported.', 'success')
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const request = ++importRequest.current
    setPendingImport(null)
    const reader = new FileReader()
    reader.onload = () => {
      if (request !== importRequest.current) return
      try {
        const json = JSON.parse(reader.result as string)
        const result = validateAndImportGarden(json, Boolean(accountState?.viewAccount))
        if (!result.success) {
          showFeedback(result.error, 'error')
          return
        }
        setPendingImport({ storage: activeStorage, friends: result.friends })
      } catch {
        showFeedback('invalid json file.', 'error')
      }
    }
    reader.onerror = () => {
      if (request === importRequest.current) showFeedback('could not read the backup file.', 'error')
    }
    reader.readAsText(file)

    // Reset so the same file can be re-imported
    e.target.value = ''
  }

  return (
    <main className={`garden${friends.length > 0 && !isAdding ? ' garden--populated' : ''}`}>
      <div className="garden-icon">🌱</div>
      <h1 className="garden-title">Friendship Garden</h1>
      {exampleStorage && <section className="example-banner" aria-label="example garden">
        <p><strong>this is an example garden.</strong> the friends are made up, and nothing here is saved or synced.</p>
        <button className="tool-button" type="button" onClick={() => { setExampleStorage(null); setIsAdding(false) }}>leave the example</button>
      </section>}
      {tour && <GardenTour key={tour.run} onClose={closeTour} focusOnOpen={tour.mode === 'replay'} />}
      <GardenView
        key={exampleStorage ? 'example-garden' : accountState?.viewAccount?.id ?? 'local-garden'}
        accountGarden={!exampleStorage && Boolean(accountState?.viewAccount)}
        friends={friends}
        isAdding={isAdding}
        onStartAdd={() => setIsAdding(true)}
        onCancelAdd={() => setIsAdding(false)}
        onAddFriend={handleAddFriend}
        onExample={exampleStorage ? undefined : () => { setIsAdding(false); setExampleStorage(createExampleStorage()) }}
        onWater={waterFriend}
        onEdit={updateFriend}
        onRemove={removeFriend}
        onRemoveInteraction={removeInteraction}
      />
      {!exampleStorage && <div className="garden-tools">
        <button className="tool-button" type="button" onClick={handleExport}>
          export
        </button>
        <button
          className="tool-button"
          type="button"
          onClick={() => fileInputRef.current?.click()}
        >
          import
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFile}
          style={{ display: 'none' }}
          data-testid="import-input"
        />
      </div>}
      {importPreview && <section className="backup-preview" aria-label="Review garden backup">
        <p>this backup has {importPreview.friends.length} {importPreview.friends.length === 1 ? 'friend' : 'friends'}.</p>
        <p>{accountState?.viewAccount
          ? 'this replaces your saved account garden. friends and history missing from the backup can be removed on other devices when you sync. your separate local garden is unchanged.'
          : 'this replaces your local garden on this device. it does not merge with the current garden.'}</p>
        <p>export the current garden first if you want to keep a copy.</p>
        <div className="garden-tools">
          <button className="tool-button" type="button" onClick={() => {
            if (!replaceGarden(importPreview.friends)) return
            setPendingImport(null)
            showFeedback('garden imported.', 'success')
          }} disabled={accountState?.phase === 'checking'}>replace garden</button>
          <button className="tool-button" type="button" onClick={() => setPendingImport(null)}>cancel import</button>
        </div>
      </section>}
      {!exampleStorage && account && accountState && <AccountSection account={account} state={accountState} />}
      {accountIssue && <p className="feedback" role="status">{accountIssue}</p>}
      {saveError && <p role="status" className="feedback feedback--error">{saveError}</p>}
      {feedback && (
        <p
          className={`feedback feedback--${feedbackType}`}
          role="status"
        >
          {feedback}
        </p>
      )}
      <footer className="footer">
        <a
          href="https://arthurnun.es"
          target="_blank"
          rel="noopener noreferrer"
          className="footer-link"
        >
          made by arthur nunes
        </a>
        {' · '}
        <button type="button" ref={tourButton} className="footer-link footer-button"
          onClick={() => setTour((current) => ({ mode: 'replay', run: (current?.run ?? 0) + 1 }))}>how it works</button>
        {' · '}
        <a href="/privacy/" className="footer-link">privacy</a>
      </footer>
    </main>
  )
}

export default App
