import React, { useState } from 'react';
import { APP_NAME } from '@/brand';
import { useAuth } from '@/context/AuthContext';
import { validateEmail, validatePassword, LoginAttemptTracker } from '@/lib/security';
import { signUpWithEmail, signInWithEmail, continueAsGuest, friendlyAuthError } from '@/lib/auth';

type Mode = 'login' | 'signup';

export default function Auth() {
  const { refreshAuth, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthError();
    if (!validateEmail(email)) return setError('Enter an email address like name@example.com.');
    if (mode === 'login' && LoginAttemptTracker.isLockedOut(email)) {
      return setError(`Too many attempts. Try again in ${LoginAttemptTracker.getRetryAfterSeconds(email)} seconds.`);
    }
    if (mode === 'signup') {
      if (!name.trim()) return setError('Enter your name.');
      const pw = validatePassword(password);
      if (!pw.valid) return setError(pw.errors[0] + '.');
    }
    setBusy(true);
    try {
      if (mode === 'signup') await signUpWithEmail(email, password, name.trim());
      else {
        await signInWithEmail(email, password);
        LoginAttemptTracker.clear(email);
      }
      await refreshAuth();
    } catch (err) {
      if (mode === 'login') LoginAttemptTracker.record(email);
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    setError(null);
    clearAuthError();
    setBusy(true);
    try {
      await continueAsGuest();
      await refreshAuth();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <main className="auth-card">
        <div className="auth-brand">
          <h1 className="script">{APP_NAME}</h1>
          <p>Your clubs, their evenings, your place on the list.</p>
        </div>

        <div className="auth-panel">
          <button type="button" className="btn btn-primary btn-block" onClick={guest} disabled={busy}>
            {busy ? 'One moment…' : 'Try it as a guest'}
          </button>
          <div className="divider">or use an email</div>

          <form onSubmit={submit} noValidate>
            {(error || authError) && <div className="form-error" role="alert" style={{ marginBottom: 16 }}>{error || authError}</div>}
            {mode === 'signup' && (
              <div className="field">
                <label className="label" htmlFor="auth-name">Name</label>
                <input id="auth-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>
            )}
            <div className="field">
              <label className="label" htmlFor="auth-email">Email</label>
              <input id="auth-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div className="field">
              <label className="label" htmlFor="auth-password">Password</label>
              <input id="auth-password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-describedby={mode === 'signup' ? 'pw-hint' : undefined} />
              {mode === 'signup' && <p id="pw-hint" className="hint">At least 8 characters, with a capital letter, a number and a symbol.</p>}
            </div>
            <button className="btn btn-quiet btn-block" type="submit" disabled={busy} style={{ marginTop: 20 }}>
              {mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          <p className="small muted" style={{ textAlign: 'center', marginTop: 16 }}>
            {mode === 'login' ? 'New here? ' : 'Already have an account? '}
            <button type="button" className="text-link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); }}>
              {mode === 'login' ? 'Create an account' : 'Log in'}
            </button>
          </p>
        </div>

        <p className="demo-note">This is a demo. Accounts and everything you do stay in this browser, and the other members are simulated.</p>
      </main>
    </div>
  );
}
