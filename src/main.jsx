import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';
import { AuthPage } from './auth/AuthPage.jsx';
import { AccountStatus, AdminWorkspace, OwnerWorkspace, QcWorkspace } from './auth/RoleWorkspaces.jsx';
import { roleLabels } from './auth/roles.js';
import { RunWorkspace } from './runs/RunWorkspace.jsx';
import './styles.css';

function readEmailLink() {
  const values = new URLSearchParams(window.location.hash.slice(1));
  if (values.has('activate')) return { mode: 'activate', code: values.get('activate') };
  if (values.has('reset')) return { mode: 'reset-password', code: values.get('reset') };
  return null;
}

function App() {
  const [link, setLink] = useState(readEmailLink);
  const [member, setMember] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async signal => {
    setError('');
    try {
      const result = await api('/auth/session', { signal });
      if (!signal?.aborted) setMember(result.member);
    } catch (failure) {
      if (!signal?.aborted) setError(failure.message);
    } finally {
      if (!signal?.aborted) setLoaded(true);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    const updateHash = () => setLink(readEmailLink());
    const sessionEnded = () => { setMember(null); setNotice('Sign in again to continue.'); };
    window.addEventListener('hashchange', updateHash);
    window.addEventListener('pg-session-ended', sessionEnded);
    return () => {
      controller.abort();
      window.removeEventListener('hashchange', updateHash);
      window.removeEventListener('pg-session-ended', sessionEnded);
    };
  }, [refresh]);

  function clearEmailLink(message) {
    window.history.replaceState(null, '', '/login');
    setLink(null);
    setMember(null);
    setNotice(message);
  }

  async function logout() {
    setError('');
    try {
      await api('/auth/logout', { body: {} });
      setMember(null);
      setNotice('Signed out.');
    } catch (failure) {
      setError(failure.message);
    }
  }

  if (!loaded && !link) return <main className="workspace"><p role="status">Loading PG Moulding QC…</p></main>;
  if (!member || link) {
    return <AuthPage key={link?.code || 'sign-in'} link={link} notice={notice} initialError={error} onLogin={profile => { setError(''); setMember(profile); }}
      onActivated={profile => clearEmailLink(profile.status === 'pending' ? 'Email verified. Sign in to see your approval status.' : 'Account activated. Sign in with your new password.')}
      onReset={() => clearEmailLink('Password updated. Sign in with your new password.')} />;
  }

  let workspace;
  if (member.status !== 'active') workspace = <AccountStatus member={member} refresh={() => refresh()} />;
  else if (member.role === 'technical-owner') workspace = <OwnerWorkspace />;
  else if (member.role === 'superadmin') workspace = <AdminWorkspace />;
  else if (member.role === 'qc-head') workspace = <QcWorkspace />;
  else if (['operator', 'supervisor', 'qa'].includes(member.role)) workspace = <RunWorkspace key={member.id} identity={member.role} saving={saving} setSaving={setSaving} />;
  else workspace = <main className="workspace"><h1>Reviewer workspace</h1><p>Your reviewer account is active. The packet inbox is a separate workbench.</p></main>;

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand"><span className="brand-mark">PG</span> <div>Moulding QC<small>Production quality</small></div></div>
          <div className="identity">
            <div className="session-member"><strong>{member.name}</strong><small>{roleLabels[member.role]}</small></div>
            <button type="button" className="header-sign-out" disabled={saving} onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      {error && <div className="workspace"><p role="alert" className="notice error">{error}</p></div>}
      {workspace}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
