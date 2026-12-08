import { useState } from 'react'
import PasswordSettings from './PasswordSettings.jsx'

function providerName(providerId) {
  if (providerId === 'google.com') return 'Google'
  if (providerId === 'password') return 'Email and password'
  return providerId
}

export default function ProfilePage({ user, onBack }) {
  const [passwordSettingsOpen, setPasswordSettingsOpen] = useState(false)
  const [hasPassword, setHasPassword] = useState(() => user?.providerData?.some(provider => provider.providerId === 'password') ?? false)
  const providers = user?.providerData?.map(provider => providerName(provider.providerId)) ?? []
  const displayedProviders = hasPassword && !providers.includes('Email and password') ? [...providers, 'Email and password'] : providers

  return <section className="profile-page">
    <button type="button" className="secondary-button profile-back" onClick={onBack}>← Back to workspace</button>
    <div className="page-eyebrow">ACCOUNT</div>
    <h1>Your profile</h1>
    <p className="profile-intro">Manage your account and sign-in options.</p>
    <section className="profile-card" aria-labelledby="profile-account-heading">
      <div className="profile-card-heading"><span className="profile-card-icon" aria-hidden="true">◎</span><div><h2 id="profile-account-heading">Account details</h2><p>Your Dashcheck account information</p></div></div>
      <dl className="profile-details"><div><dt>Email address</dt><dd>{user?.email || 'No email address on this account'}</dd></div><div><dt>Sign-in methods</dt><dd>{displayedProviders.length ? displayedProviders.join(' · ') : '—'}</dd></div></dl>
    </section>
    <section className="profile-card" aria-labelledby="profile-security-heading">
      <div className="profile-card-heading"><span className="profile-card-icon" aria-hidden="true">⌑</span><div><h2 id="profile-security-heading">Password</h2><p>{hasPassword ? 'A password is set for this account.' : 'Add a password to sign in without Google on another device.'}</p></div></div>
      <button type="button" className="primary-button" onClick={() => setPasswordSettingsOpen(true)}>{hasPassword ? 'Change password' : 'Add password'}</button>
    </section>
    {passwordSettingsOpen && <PasswordSettings user={user} hasPassword={hasPassword} onSaved={() => setHasPassword(true)} onClose={() => setPasswordSettingsOpen(false)} />}
  </section>
}
