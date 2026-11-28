import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import LoadingState from './LoadingState.jsx'

function parseLink(value) {
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`
  const url = new URL(withProtocol)
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Enter a valid web link.')
  const hostname = url.hostname.replace(/^www\./i, '')
  if (!hostname.includes('.')) throw new Error('Enter a valid web link.')
  return { url: url.href, name: hostname, favicon: `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(url.origin)}&sz=64` }
}

export default function LinksPage({ userId, onError }) {
  const [links, setLinks] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const [titleInput, setTitleInput] = useState('')
  const [editingLinkId, setEditingLinkId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [openMenuId, setOpenMenuId] = useState(null)

  useEffect(() => {
    const linksRef = collection(db, 'users', userId, 'links')
    return onSnapshot(query(linksRef, orderBy('createdAt', 'desc')), snapshot => {
      const next = snapshot.docs.map(entry => ({ id: entry.id, ...entry.data() }))
      const originalOrder = new Map(next.map((link, index) => [link.id, index]))
      next.sort((a, b) => (Number.isFinite(a.position) ? a.position : originalOrder.get(a.id)) - (Number.isFinite(b.position) ? b.position : originalOrder.get(b.id)))
      setLinks(next)
      setLoading(false)
    }, error => { setLoading(false); onError(error.message) })
  }, [userId, onError])

  useEffect(() => {
    if (!openMenuId) return
    const closeOutside = event => {
      if (event.target instanceof Element && !event.target.closest('.saved-link-menu')) setOpenMenuId(null)
    }
    const closeOnEscape = event => { if (event.key === 'Escape') setOpenMenuId(null) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [openMenuId])

  function closeDialog() {
    setDialogOpen(false)
    setUrlInput('')
    setTitleInput('')
    setEditingLinkId(null)
  }

  function openAddDialog() {
    setEditingLinkId(null)
    setUrlInput('')
    setTitleInput('')
    setDialogOpen(true)
  }

  function openEditDialog(link) {
    setEditingLinkId(link.id)
    setUrlInput(link.url)
    setTitleInput(link.title ?? link.name)
    setDialogOpen(true)
  }

  async function saveLink(event) {
    event.preventDefault()
    let link
    try { link = parseLink(urlInput.trim()) }
    catch (error) { onError(error.message); return }
    link.title = titleInput.trim() || link.name
    setSaving(true)
    try {
      if (editingLinkId) {
        await updateDoc(doc(db, 'users', userId, 'links', editingLinkId), link)
      } else {
        await addDoc(collection(db, 'users', userId, 'links'), { ...link, position: links.length, createdAt: serverTimestamp() })
      }
      closeDialog()
    } catch (error) { onError(error.message) }
    finally { setSaving(false) }
  }

  async function removeLink(link) {
    try {
      await deleteDoc(doc(db, 'users', userId, 'links', link.id))
      const remaining = links.filter(entry => entry.id !== link.id)
      const batch = writeBatch(db)
      remaining.forEach((entry, index) => batch.update(doc(db, 'users', userId, 'links', entry.id), { position: index }))
      await batch.commit()
    }
    catch (error) { onError(error.message) }
  }

  async function moveLink(linkId, direction) {
    const from = links.findIndex(link => link.id === linkId)
    const to = from + direction
    if (from < 0 || to < 0 || to >= links.length) return
    const reordered = [...links]
    const [link] = reordered.splice(from, 1)
    reordered.splice(to, 0, link)
    const batch = writeBatch(db)
    reordered.forEach((entry, index) => batch.update(doc(db, 'users', userId, 'links', entry.id), { position: index }))
    try {
      await batch.commit()
      setLinks(reordered.map((entry, position) => ({ ...entry, position })))
    } catch (error) { onError(error.message) }
  }

  return <div className="links-page">
    {loading ? <LoadingState message="Loading your links…" inline /> : links.length ? <div className="saved-links-grid">
      {links.map((link, index) => <article className="saved-link-card" key={link.id}>
        <a className="saved-link-main" href={link.url} target="_blank" rel="noopener noreferrer" title={link.title ?? link.name} aria-label={`Open ${link.title ?? link.name}`}>
          <span className="saved-link-icon" aria-hidden="true">{(link.title || link.name || 'Link')[0].toUpperCase()}{link.favicon && <img src={link.favicon} alt="" onError={event => { event.currentTarget.style.display = 'none' }} />}</span>
          <span className="saved-link-copy"><strong>{link.title ?? link.name}</strong></span>
        </a>
        <div className="saved-link-menu">
          <button type="button" className="saved-link-menu-toggle" aria-label={`Options for ${link.title ?? link.name}`} aria-haspopup="menu" aria-expanded={openMenuId === link.id} onClick={() => setOpenMenuId(openMenuId === link.id ? null : link.id)}>⋮</button>
          {openMenuId === link.id && <div className="action-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); openEditDialog(link) }}>Edit title</button>
            <button type="button" role="menuitem" disabled={index === 0} onClick={() => { setOpenMenuId(null); moveLink(link.id, -1) }}>Move left</button>
            <button type="button" role="menuitem" disabled={index === links.length - 1} onClick={() => { setOpenMenuId(null); moveLink(link.id, 1) }}>Move right</button>
            <button type="button" className="menu-danger" role="menuitem" onClick={() => { setOpenMenuId(null); removeLink(link) }}>Delete link</button>
          </div>}
        </div>
      </article>)}
    </div> : <div className="board-empty links-empty"><div className="welcome-icon" aria-hidden="true">↗</div><h2>Save a link for later</h2><p>Add a website URL and its favicon will be loaded automatically.</p></div>}
    <div className="links-bottom-action"><button className="primary-button" type="button" onClick={openAddDialog}><span>+</span> Add link</button></div>

    {dialogOpen && <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && closeDialog()}><form className="modal" onSubmit={saveLink}>
      <button type="button" className="modal-close" aria-label="Close" onClick={closeDialog}>×</button>
      <div className="modal-icon" aria-hidden="true">↗</div><div className="page-eyebrow">{editingLinkId ? 'EDIT LINK' : 'SAVE A LINK'}</div><h2>{editingLinkId ? 'Edit link' : 'Add a website'}</h2><p>The favicon is loaded automatically. Add a custom title if you like.</p>
      <label htmlFor="saved-link-url">Website URL</label><input id="saved-link-url" type="text" inputMode="url" autoFocus required placeholder="https://example.com" value={urlInput} onChange={event => setUrlInput(event.target.value)} />
      <label htmlFor="saved-link-title">Custom title <span className="optional">OPTIONAL</span></label><input id="saved-link-title" type="text" maxLength="60" placeholder="Uses website name if blank" value={titleInput} onChange={event => setTitleInput(event.target.value)} />
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={closeDialog}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : editingLinkId ? 'Save changes' : 'Save link'}</button></div>
    </form></div>}
  </div>
}
