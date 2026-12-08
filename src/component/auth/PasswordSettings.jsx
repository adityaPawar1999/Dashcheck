import { useState } from 'react'
import { EmailAuthProvider, linkWithCredential, reauthenticateWithCredential, updatePassword } from 'firebase/auth'

function authMessage(error) {
  const messages = {
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/wrong-password': 'The current password is incorrect.',
    'auth/invalid-credential': 'The current password is incorrect. Please try again.',
    'auth/requires-recent-login': 'Sign out and sign in again, then retry the password change.',
    'auth/provider-already-linked': 'This account already has a password. Use Change password.',
    'auth/email-already-in-use': 'This email belongs to a different account. Sign in to that account instead.',
  }
  return messages[error.code] || error.message || 'Could not update the password. Please try again.'
}

export default function PasswordSettings({ user, hasPassword, onClose, onSaved }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (password !== confirmation) return setError('The new passwords do not match.')
    if (password.length < 6) return setError('Use a password with at least 6 characters.')
    if (!user?.email) return setError('This account does not have an email address for password sign-in.')

    setSaving(true)
    try {
      if (hasPassword) {
        const credential = EmailAuthProvider.credential(user.email, currentPassword)
        await reauthenticateWithCredential(user, credential)
        await updatePassword(user, password)
        setSuccess('Password updated. You can now sign in with your email and new password on another device.')
      } else {
        const credential = EmailAuthProvider.credential(user.email, password)
        await linkWithCredential(user, credential)
        setSuccess('Password added to this account. Google and email/password sign-in will open the same Dashcheck data.')
      }
      setCurrentPassword('')
      setPassword('')
      setConfirmation('')
      onSaved?.()
    } catch (authError) {
      setError(authMessage(authError))
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <form className="modal password-settings" onSubmit={submit}>
      <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button>
      <div className="page-eyebrow">ACCOUNT SECURITY</div>
      <h2>{hasPassword ? 'Change your password' : 'Add a password'}</h2>
      <p>{hasPassword ? 'Use your email and new password to sign in on any device.' : 'Add email/password access to this same Google account.'}</p>
      {error && <div className="auth-error" role="alert">{error}</div>}
      {success && <div className="auth-success" role="status">{success}</div>}
      {hasPassword && <><label htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></>}
      <label htmlFor="new-password">{hasPassword ? 'New password' : 'Password'}</label>
      <input id="new-password" type="password" minLength="6" autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} />
      <label htmlFor="confirm-password">Confirm password</label>
      <input id="confirm-password" type="password" minLength="6" autoComplete="new-password" required value={confirmation} onChange={event => setConfirmation(event.target.value)} />
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Close</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : hasPassword ? 'Update password' : 'Add password'}</button></div>
    </form>
  </div>
}
