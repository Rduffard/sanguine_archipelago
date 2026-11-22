import { useState, useRef } from 'react'
import { deleteCharacter, request } from '../../lib/api'
import { Link } from 'react-router-dom'
import CharacterRoster from '../../components/characters/CharacterRoster'
import '../../components/dashboard/Dashboard.css'
import PageHeader from '../../components/layout/PageHeader'
import { useAuth } from '../../hooks/useAuth'
import '../shared/PageShell.css'
import './CharactersPage.css'

function CharactersPage() {
  const { characters, token, setCharacters } = useAuth()
  const actionPending = useRef(false)
  const [deletingId, setDeletingId] = useState(null)
  const [copyingId, setCopyingId] = useState(null)
  const [error, setError] = useState('')

  async function remove(character) {
    if (actionPending.current || !window.confirm(`Delete ${character.name} permanently?`)) return
    actionPending.current = true
    setDeletingId(character._id)
    setError('')
    try {
      await deleteCharacter(token, character._id)
      setCharacters(previous => previous.filter(entry => entry._id !== character._id))
    } catch (failure) {
      setError(failure.message)
    } finally {
      actionPending.current = false
      setDeletingId(null)
    }
  }

  async function duplicate(character) {
    if (actionPending.current || !window.confirm('Duplicate this build with fresh resources and starting gear?')) return
    actionPending.current = true
    setCopyingId(character._id)
    setError('')
    try {
      const copy = await request('/archipelago/characters/' + character._id + '/duplicate', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
      })
      setCharacters(previous => [copy, ...previous.filter(entry => entry._id !== copy._id)])
    } catch (failure) {
      setError(failure.message)
    } finally {
      actionPending.current = false
      setCopyingId(null)
    }
  }

  return (
    <main className="page-shell">
      <PageHeader
        eyebrow="Characters"
        title="Your Roster"
        description="Open a saved sheet or manage your personal characters."
      />

      <section className="characters-toolbar">
        <div className="dashboard-stat">
          <span>Total Characters</span>
          <strong>{characters.length} / 20</strong>
        </div>

        <Link className="characters-toolbar__cta" to="/characters/new">
          Create a Character
        </Link>
      </section>

      <section className="dashboard-card">
        <div className="dashboard-card__header">
          <h2>Roster</h2>
          <p><Link to="/campaigns/open">Open your campaigns</Link></p>
        </div>

        {error && <p role="alert">{error}</p>}
        <CharacterRoster characters={characters} renderActions={character => !character.campaignId && (
          <div className="characters-roster-actions">
            {!character.requiresRecreation && <Link to={`/characters/${character._id}/edit`}>Edit identity</Link>}
            {!character.requiresRecreation && <button type="button"
              disabled={copyingId !== null || deletingId !== null || characters.length >= 20}
              onClick={() => duplicate(character)}>
              {copyingId === character._id ? 'Duplicating…' : 'Duplicate build'}
            </button>}
            <button type="button" disabled={copyingId !== null || deletingId !== null} onClick={() => remove(character)}>
              {deletingId === character._id ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        )} />
      </section>
    </main>
  )
}

export default CharactersPage
