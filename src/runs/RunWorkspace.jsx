import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { RunDetail } from './RunDetail.jsx';

export function RunWorkspace({ identity, saving, setSaving }) {
  const [runs, setRuns] = useState([]);
  const [next, setNext] = useState(null);
  const [selected, setSelected] = useState('');
  const [run, setRun] = useState(null);
  const [runState, setRunState] = useState({ loading: false });
  const [listState, setListState] = useState({ loading: true });
  const [listRefresh, setListRefresh] = useState(0);
  const [runRefresh, setRunRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setListState({ loading: true });
    api('/runs', { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setRuns(result.runs);
      setNext(result.next);
      setSelected(code => code || result.runs[0]?._id || '');
      setListState({ loading: false });
    }).catch(error => {
      if (!controller.signal.aborted) setListState({ loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [identity, listRefresh]);

  useEffect(() => {
    if (!selected) return undefined;
    const controller = new AbortController();
    setRunState({ loading: true });
    api('/runs/' + encodeURIComponent(selected), { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setRun(result);
      setRunState({ loading: false });
    }).catch(error => {
      if (!controller.signal.aborted) setRunState({ loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [identity, selected, runRefresh]);

  async function loadMore() {
    if (!next) return;
    setListState({ loading: true });
    setSaving(true);
    try {
      const result = await api('/runs?after=' + encodeURIComponent(next));
      setRuns(previous => [...previous, ...result.runs]);
      setNext(result.next);
      setListState({ loading: false });
    } catch (error) {
      setListState({ loading: false, error: error.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="workspace">
      <div className="page-heading">
        <div><h1>Inspection workbench</h1><p>Production runs and quality checks</p></div>
        <button className="secondary" disabled={saving || listState.loading || runState.loading} onClick={() => {
          setListRefresh(value => value + 1);
          setRunRefresh(value => value + 1);
        }}>Refresh</button>
      </div>

      <div className="workbench">
        <aside className="panel run-panel" aria-labelledby="runs-heading">
          <div className="panel-heading"><h2 id="runs-heading">Production runs</h2><span>{runs.length} loaded</span></div>
          {listState.error && <p role="alert" className="notice error">{listState.error}</p>}
          {listState.loading && <p role="status" className="list-message">Loading production runs…</p>}
          {!listState.loading && !listState.error && runs.length === 0 && <p className="list-message">No runs are assigned to this role.</p>}
          <ul className="run-list">
            {runs.map(item => (
              <li key={item._id}>
                <button className="run-button" aria-pressed={item._id === selected} disabled={saving} onClick={() => setSelected(item._id)}>
                  <strong>{item._id}</strong><span>SAP {item.sapCode}</span>
                  <small>{item.machineId} · Shift {item.shift}</small>
                </button>
              </li>
            ))}
          </ul>
          {next && <button className="secondary load-more" disabled={saving || listState.loading} onClick={loadMore}>Load more runs</button>}
        </aside>
        <section className="run-content" aria-label="Selected production run">
          {runState.loading && <p role="status" className="panel empty">Loading inspection schedule…</p>}
          {runState.error && <p role="alert" className="notice error">{runState.error}</p>}
          {!runState.loading && !runState.error && run?._id === selected && (
            <RunDetail key={run._id} run={run} identity={identity} saving={saving} setSaving={setSaving} onRunChange={setRun} />
          )}
        </section>
      </div>
    </main>
  );
}
