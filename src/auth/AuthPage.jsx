import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { employeeRoles, roleLabels } from './roles.js';
import './auth.css';

const pageCopy = {
  login: ['Log in to your workspace', 'Use your company email and password.'],
  signup: ['Create your account', 'Verify your company email, then a Superadmin will review your role and plant.'],
  activate: ['Activate your account', 'Use your verification or invitation link to set a password.'],
  'forgot-password': ['Reset your password', 'Enter your company email to request a password reset link.'],
  'reset-password': ['Set a new password', 'Confirm your new password to update your account.'],
};

export function AuthPage({ link, notice, initialError, onLogin, onActivated, onReset }) {
  const [mode, setMode] = useState(() => link?.mode ?? (window.location.pathname === '/signup' ? 'signup' : 'login'));
  const [options, setOptions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [email, setEmail] = useState('');
  const settingPassword = ['activate', 'reset-password'].includes(mode);

  useEffect(() => {
    const controller = new AbortController();
    api('/auth/options', { signal: controller.signal }).then(setOptions).catch(() => {});
    return () => controller.abort();
  }, []);

  function switchPage(target) {
    setVisible(false);
    setFeedback(null);
    setMode(target);
  }

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (settingPassword && fields.password !== fields.confirmPassword) {
      setFeedback({ error: true, text: 'The passwords do not match.' });
      return;
    }
    delete fields.confirmPassword;
    setBusy(true);
    setFeedback(null);
    try {
      const result = await api('/auth/' + mode, { body: fields });
      if (mode === 'login') onLogin(result.member);
      if (mode === 'activate') {
        onActivated(result.member);
        if (!link) switchPage('login');
      }
      if (mode === 'reset-password') onReset();
      if (mode === 'forgot-password') {
        setEmail(fields.email);
        setFeedback({ text: options?.localTest ? 'If the account is eligible, its reset link appears in the server terminal.' : 'If the account is eligible, a reset link will arrive in your company inbox.' });
      }
      if (mode === 'signup') {
        setEmail(fields.email);
        setFeedback({ text: options?.localTest
          ? 'Check the server terminal for your activation link. Open it to set your password.'
          : 'Check your company inbox for an activation link. If you have already submitted a request, sign in to see its status.' });
      }
    } catch (error) {
      setFeedback({ text: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  const [title, description] = pageCopy[mode];
  const example = options?.domains[0] ? `name@${options.domains[0]}` : 'name@company.com';
  const submitLabel = { login: 'Log in', signup: 'Send verification link', activate: 'Activate account', 'forgot-password': 'Send reset link', 'reset-password': 'Update password' }[mode];
  const primaryPage = mode === 'login' || mode === 'signup';

  function guardNavigation(event) {
    if (busy) event.preventDefault();
  }

  return (
    <main className="auth-layout">
      <div className="auth-visual" aria-hidden="true" />
      <section className="auth-pane" aria-labelledby="auth-heading">
        <div className="auth-content">
          <div className="auth-brand"><span className="brand-mark">PG</span> Moulding QC</div>
          <nav className="auth-nav" aria-label="Account access">
            <a href="/login" aria-current={mode === 'login' ? 'page' : undefined} aria-disabled={busy || undefined} onClick={guardNavigation}>Log in</a>
            <a href="/signup" aria-current={mode === 'signup' ? 'page' : undefined} aria-disabled={busy || undefined} onClick={guardNavigation}>Sign up</a>
          </nav>
          <div className="auth-heading"><h1 id="auth-heading">{title}</h1><p>{description}</p></div>
          {mode === 'login' && notice && !feedback && <p className="notice success" role="status">{notice}</p>}
          {initialError && !feedback && <p className="notice error" role="alert">{initialError}</p>}
          {feedback && <p className={feedback.error ? 'notice error' : 'notice success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
          <form key={mode} className="auth-form" onSubmit={submit}>
            <fieldset disabled={busy}>
              {mode === 'signup' && <label>Full name<input name="name" autoComplete="name" maxLength="100" required /></label>}
              {!settingPassword && <label>Company email<input name="email" type="email" autoComplete={mode === 'login' ? 'username' : 'email'} placeholder={example} defaultValue={email} maxLength="254" required /></label>}
              {mode === 'signup' && (
                <div className="auth-pair">
                  <label>Requested role<select name="role" defaultValue="" required><option value="" disabled>Select a role</option>{employeeRoles.map(role => <option value={role} key={role}>{roleLabels[role]}</option>)}</select></label>
                  <label>Plant code<input name="plantId" autoCapitalize="characters" placeholder={options?.localTest ? 'PGTL' : undefined} maxLength="40" required /></label>
                </div>
              )}
              {(mode === 'login' || settingPassword) && (
                <>
                  {settingPassword && <label>{mode === 'activate' ? 'Activation code' : 'Reset code'}<input name="code" defaultValue={link?.mode === mode ? link.code : ''} autoComplete="one-time-code" spellCheck="false" required /></label>}
                  <div className="password-field">
                    <label>{mode === 'login' ? 'Password' : 'New password'}<input name="password" type={visible ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-describedby={settingPassword ? 'password-length' : undefined} maxLength="256" required /></label>
                    <button className="text-button password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
                  </div>
                  {settingPassword && <><p className="help-text" id="password-length">Use at least 15 characters.</p><label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" maxLength="256" required /></label></>}
                </>
              )}
              {mode === 'login' && <button type="button" className="text-button auth-recovery" onClick={() => switchPage('forgot-password')}>Forgot password?</button>}
              <button className="primary auth-submit" type="submit">{busy ? 'Please wait…' : submitLabel}</button>
            </fieldset>
          </form>
          {primaryPage && <div className="auth-links">
            {mode === 'signup' && <p>Owners and Superadmins join by invitation.</p>}
            <button className="text-button" type="button" disabled={busy} onClick={() => switchPage('activate')}>Use an activation code</button>
          </div>}
        </div>
      </section>
    </main>
  );
}
