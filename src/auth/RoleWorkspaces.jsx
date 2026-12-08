import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { roleLabels } from './roles.js';

const stateLabels = { pending: 'Awaiting approval', active: 'Active', unverified: 'Awaiting email verification', invited: 'Invited', rejected: 'Rejected', revoked: 'Revoked', setup: 'Setup required' };

export function AccountStatus({ member, refresh }) {
  return (
    <main className="workspace">
      <section className="panel account-status" aria-labelledby="account-heading">
        <span className={'account-state ' + member.status}>{stateLabels[member.status]}</span>
        <h1 id="account-heading">{member.status === 'pending' ? 'Your request is under review' : 'Your account access is unavailable'}</h1>
        <p>{member.status === 'pending' ? 'A Superadmin will review your role and plant assignment.' : 'Contact your Superadmin to review your access.'}</p>
        <dl><div><dt>Company email</dt><dd>{member.email}</dd></div><div><dt>Role</dt><dd>{roleLabels[member.role]}</dd></div><div><dt>Plant</dt><dd>{member.plants.join(', ')}</dd></div></dl>
        <button className="secondary" type="button" onClick={refresh}>Refresh approval status</button>
      </section>
    </main>
  );
}

export function OwnerWorkspace() {
  const [health, setHealth] = useState('Checking connection…');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api('/health', { signal: controller.signal }).then(() => setHealth('API and MongoDB available')).catch(error => {
      if (!controller.signal.aborted) setHealth(error.message);
    });
    return () => controller.abort();
  }, []);

  async function invite(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setBusy(true);
    setFeedback(null);
    try {
      await api('/access/invitations', { body });
      form.reset();
      setFeedback({ text: 'Invitation delivered. The recipient can activate their Superadmin account.' });
    } catch (error) {
      setFeedback({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace">
      <div className="page-heading"><div><h1>Technical operations</h1><p>Manage business administrator onboarding and check application status.</p></div></div>
      <div className="role-grid">
        <section className="panel role-panel"><h2>Invite a Superadmin</h2>
          <form className="auth-form" onSubmit={invite}><fieldset disabled={busy}>
            <label>Full name<input name="name" maxLength="100" required /></label>
            <label>Company email<input name="email" type="email" maxLength="254" required /></label>
            <div><button className="primary">{busy ? 'Sending…' : 'Send invitation'}</button></div>
          </fieldset></form>
          {feedback && <p className={'notice ' + (feedback.error ? 'error' : 'success')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        </section>
        <section className="panel role-panel"><h2>Application status</h2><p role="status">{health}</p></section>
      </div>
    </main>
  );
}

export function AdminWorkspace() {
  const [records, setRecords] = useState([]);
  const [pending, setPending] = useState([]);
  const [next, setNext] = useState(null);
  const [change, setChange] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.all([api('/access/requests', { signal: controller.signal }), api('/access/members', { signal: controller.signal })]).then(([requests, list]) => {
      if (controller.signal.aborted) return;
      setPending(requests);
      setRecords(list.members);
      setNext(list.next);
      setLoading(false);
    }).catch(error => {
      if (controller.signal.aborted) return;
      setFeedback({ error: true, text: error.message });
      setLoading(false);
    });
    return () => controller.abort();
  }, [change]);

  async function decide(member, decision) {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await api('/access/requests/' + encodeURIComponent(member._id), { method: 'PATCH', body: { decision, version: member.version } });
      setFeedback({ text: member.email + ' · ' + stateLabels[result.status] });
      setChange(value => value + 1);
    } catch (error) {
      setFeedback({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function loadMore() {
    setBusy(true);
    try {
      const list = await api('/access/members?after=' + encodeURIComponent(next));
      setRecords(items => [...items, ...list.members]);
      setNext(list.next);
    } catch (error) {
      setFeedback({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace">
      <div className="page-heading"><div><h1>Access administration</h1><p>Approve verified employee requests and manage plant access.</p></div><button type="button" className="secondary" disabled={loading || busy} onClick={() => setChange(value => value + 1)}>Refresh</button></div>
      {feedback && <p className={'notice ' + (feedback.error ? 'error' : 'success')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      {loading && <p role="status" className="notice">Loading accounts…</p>}
      <section className="panel role-panel"><h2>Pending approval</h2>
        {!loading && pending.length === 0 ? <p>No verified requests are waiting for approval.</p> : <AccountTable members={pending} disabled={loading || busy} decide={decide} pendingActions />}
      </section>
      <section className="panel role-panel role-spaced"><h2>Employees and administrators</h2>
        <AccountTable members={records} disabled={loading || busy} decide={decide} />
        {next && <button className="secondary" type="button" disabled={loading || busy} onClick={loadMore}>Load more accounts</button>}
      </section>
    </main>
  );
}

function AccountTable({ members, disabled, decide, pendingActions = false }) {
  return (
    <div className="role-table"><table><thead><tr><th>Employee</th><th>Role</th><th>Plant access</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {members.map(member => (
        <tr key={member._id}>
          <td><strong>{member.name || member.email}</strong>{member.name && <small>{member.email}</small>}</td>
          <td>{roleLabels[member.role]}</td><td>{member.plants.includes('*') ? 'All plants' : member.plants.join(', ')}</td>
          <td><span className={'account-state ' + member.status}>{stateLabels[member.status === 'active' && !member.verifiedAt ? 'setup' : member.status]}</span></td>
          <td><div className="table-actions">
            {pendingActions && member.status === 'pending' && <><button type="button" className="primary" disabled={disabled} onClick={() => decide(member, 'approve')}>Approve</button><button type="button" className="secondary" disabled={disabled} onClick={() => decide(member, 'reject')}>Reject</button></>}
            {member.status === 'active' && member.verifiedAt && !['technical-owner', 'superadmin'].includes(member.role) && <button type="button" className="secondary" disabled={disabled} onClick={() => { if (window.confirm('Revoke access for ' + member.email + '?')) decide(member, 'revoke'); }}>Revoke</button>}
          </div></td>
        </tr>
      ))}
    </tbody></table></div>
  );
}

export function QcWorkspace() {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFeedback(null);
    const path = query ? '/products?q=' + encodeURIComponent(query) : '/products';
    api(path, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setProducts(result.products);
      setLoading(false);
    }).catch(error => {
      if (controller.signal.aborted) return;
      setFeedback(error.message);
      setLoading(false);
    });
    return () => controller.abort();
  }, [query]);

  return (
    <main className="workspace">
      <div className="page-heading"><div><h1>Quality workspace</h1><p>Look up the SAP products used by your quality team.</p></div></div>
      <section className="panel role-panel"><h2>SAP product catalog</h2>
        <form className="auth-form search-products" onSubmit={event => {
          event.preventDefault();
          setQuery(String(new FormData(event.currentTarget).get('q')).trim());
        }}><label>SAP code or part name<input name="q" type="search" maxLength="60" /></label><button className="secondary">Search</button></form>
        {feedback && <p role="alert" className="notice error">{feedback}</p>}
        {loading ? <p role="status">Loading products…</p> : <div className="role-table"><table><thead><tr><th>SAP code</th><th>Part name</th><th>Customer</th></tr></thead><tbody>
          {products.map(product => <tr key={product._id}><td>{product._id}</td><td>{product.name}</td><td>{product.customer}</td></tr>)}
        </tbody></table>{products.length === 0 && !feedback && <p>No matching products found.</p>}</div>}
      </section>
    </main>
  );
}
