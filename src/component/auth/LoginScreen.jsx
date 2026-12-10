import { useState } from 'react'
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth'
import { auth } from '../../firebase'
import BrandMark from '../BrandMark.jsx'

export default function LoginScreen() {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resetting, setResetting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      if (mode === 'signup') await createUserWithEmailAndPassword(auth, email.trim(), password)
      else await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (authError) { setError(authError.message) }
  }

  async function signInWithGoogle() {
    setError('')
    try { await signInWithPopup(auth, new GoogleAuthProvider()) }
    catch (authError) { setError(authError.message) }
  }

  async function resetPassword() {
    setError('')
    setNotice('')
    const address = email.trim()
    if (!address) {
      setError('Enter your email address first, then choose “Forgot password?”.')
      return
    }
    setResetting(true)
    try {
      await sendPasswordResetEmail(auth, address)
      setNotice('If an account exists for this email, Firebase will send a password reset link shortly. Check your inbox and spam folder.')
    } catch (authError) {
      setError(authError.code === 'auth/invalid-email' ? 'Enter a valid email address.' : authError.message)
    } finally {
      setResetting(false)
    }
  }

  return <main className="auth-screen">
    <form className="modal auth-card" onSubmit={submit}>
      <a className="brand auth-brand" href="#home"><BrandMark /><span>dashcheck</span></a>
      <div className="auth-mode-tabs" role="tablist" aria-label="Account access">
        <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'is-active' : ''} onClick={() => { setMode('signin'); setError('') }}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''} onClick={() => { setMode('signup'); setError('') }}>Create account</button>
      </div>
      <div className="page-eyebrow">YOUR CHECKLIST WORKSPACE</div>
      <h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
      <p>{mode === 'signup' ? 'Sign up to create private projects and checklists.' : 'Sign in to get back to your projects.'}</p>
      {error && <div className="auth-error">{error}</div>}
      {notice && <div className="auth-success" role="status">{notice}</div>}
      <label htmlFor="email">Email address</label>
      <input id="email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} />
      <label htmlFor="password">Password</label>
      <input id="password" type="password" minLength="6" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required placeholder="At least 6 characters" value={password} onChange={event => setPassword(event.target.value)} />
      {mode === 'signin' && <button className="auth-reset-link" type="button" onClick={resetPassword} disabled={resetting}>{resetting ? 'Sending reset email…' : 'Forgot password?'}</button>}
      <button className="primary-button auth-submit" type="submit">{mode === 'signup' ? 'Create account' : 'Sign in'} <span>&#8594;</span></button>
      <div className="auth-divider"><span>or</span></div>
      <button className="google-auth-button" type="button" onClick={signInWithGoogle}><span className="google-mark">G</span> Continue with Google</button>
    </form>
  </main>
}
