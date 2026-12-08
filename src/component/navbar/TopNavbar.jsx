import { useRef, useState } from 'react'
import SignOutButton from '../auth/SignOutButton.jsx'
import BrandMark from '../BrandMark.jsx'

export default function TopNavbar({ onError, activeTab, onTabChange, onOpenProfile }) {
  const musicRef = useRef(null)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  async function toggleMusic() {
    const music = musicRef.current
    if (!music) return
    if (musicPlaying) {
      music.pause()
      setMusicPlaying(false)
      return
    }
    try {
      await music.play()
      setMusicPlaying(true)
    } catch {
      onError?.('Music could not be played. Please try again.')
    }
  }

  return <header className="topbar board-topbar">
    <a className="brand" href="/" aria-label="Dashcheck home">
      <BrandMark />
      <span>dashcheck</span>
    </a>
    <nav className="workspace-nav" aria-label="Main navigation">
      <button type="button" className={activeTab === 'links' ? 'is-active' : ''} aria-current={activeTab === 'links' ? 'page' : undefined} onClick={() => onTabChange('links')}>Links</button>
      <button type="button" className={activeTab === 'personal' ? 'is-active' : ''} aria-current={activeTab === 'personal' ? 'page' : undefined} onClick={() => onTabChange('personal')}>Personal</button>
      <button type="button" className={activeTab === 'professional' ? 'is-active' : ''} aria-current={activeTab === 'professional' ? 'page' : undefined} onClick={() => onTabChange('professional')}>Professional</button>
      <button type="button" className={activeTab === 'notes' ? 'is-active' : ''} aria-current={activeTab === 'notes' ? 'page' : undefined} onClick={() => onTabChange('notes')}>Notes</button>
      <button type="button" className={`music-nav-button ${musicPlaying ? 'is-playing' : ''}`} aria-pressed={musicPlaying} onClick={toggleMusic}><span aria-hidden="true">♫</span> The Weekly Drop</button>
    </nav>
    <audio ref={musicRef} src="/music-of-week.mp3" preload="none" onEnded={() => setMusicPlaying(false)} onPause={() => setMusicPlaying(false)} onPlay={() => setMusicPlaying(true)} />
    <div className="account-actions">
      <div className="profile-menu-wrap">
        <button type="button" className="profile-icon-button" aria-label="Open profile menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen(open => !open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.5-3.4 3.2-5.5 7-5.5s6.5 2.1 7 5.5"/></svg>
        </button>
        {profileMenuOpen && <div className="profile-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); onOpenProfile() }}>Profile</button>
          <SignOutButton onError={onError} />
        </div>}
      </div>
    </div>
  </header>
}
