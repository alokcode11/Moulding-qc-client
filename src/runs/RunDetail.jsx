import React, { useState } from 'react';
import { api } from '../api.js';
import { statusLabels, taskName, timeOf } from './taskDisplay.js';

function Status({ value }) {
  return <span className={'badge ' + value}>{statusLabels[value] ?? value}</span>;
}

function firstIncomplete(tasks) {
  return Math.max(0, tasks.findIndex(task => task.status !== 'complete'));
}

function taskRestriction(run, task, identity) {
  if (run.status !== 'open') return 'This run is locked for approval.';
  if (identity === 'qa') return task.status === 'awaiting-qa' ? '' : 'QA can review this check when a passing reading is submitted for verification.';
  if (task.kind !== 'fpa' && run.tasks[0].status !== 'complete') return 'QA must approve the first part before further checks can be saved.';
  if (task.kind === 'fpa' && task.status === 'complete' && run.packets.length === 0) return 'QA has already verified the first part.';
  if (new Date(task.dueAt).getTime() > Date.now()) return 'This check is scheduled for a later time.';
  return '';
}

export function RunDetail({ run, identity, saving, setSaving, onRunChange }) {
  const [index, setIndex] = useState(() => firstIncomplete(run.tasks));
  const [message, setMessage] = useState(null);
  const task = run.tasks[index];
  const completed = run.tasks.filter(item => item.status === 'complete').length;
  const restriction = taskRestriction(run, task, identity);

  async function submit(event, qa) {
    event.preventDefault();
    if (saving || restriction) return;
    const fields = new FormData(event.currentTarget);
    const decision = event.nativeEvent.submitter?.value;
    const body = qa
      ? { decision, reason: String(fields.get('notes') ?? '').trim() }
      : { dimension: Number(fields.get('dimension')), appearance: fields.get('appearance'), notes: String(fields.get('notes') ?? '').trim() };
    if (qa && decision === 'return' && !body.reason) {
      setMessage({ error: true, text: 'Enter a reason before returning this inspection.' });
      return;
    }
    setMessage(null);
    setSaving(true);
    try {
      const path = '/runs/' + encodeURIComponent(run._id) + '/tasks/' + index + '/' + (qa ? 'qa-decision' : 'readings');
      const updated = await api(path, { body: { ...body, version: run.version } });
      onRunChange(updated);
      const next = updated.tasks[index].status;
      const text = qa ? 'QA decision saved.' : next === 'hold' ? 'Reading saved. This inspection is on QA hold.'
        : next === 'awaiting-qa' ? 'Reading saved and awaiting QA verification.' : 'Reading saved.';
      setMessage({ text });
    } catch (error) {
      setMessage({ text: error.message, error: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="run-summary panel">
        <div>
          <div className="run-scope">{run.plantId} / {run.machineId} / Shift {run.shift}</div>
          <h2>{run._id}</h2>
          <p>SAP {run.sapCode} · {run.lot} · {run.productionDate}</p>
        </div>
        <div className="run-progress">
          <Status value={run.status} />
          <span>{completed} of {run.tasks.length} checks complete</span>
        </div>
      </div>
      <div className="inspection-grid">
        <section className="panel schedule" aria-labelledby="schedule-heading">
          <div className="panel-heading"><h3 id="schedule-heading">Inspection schedule</h3><span>IST</span></div>
          <ol className="tasks">
            {run.tasks.map((item, position) => (
              <li key={item.dueAt + item.kind}>
                <button className="task-button" aria-pressed={position === index} disabled={saving} onClick={() => { setIndex(position); setMessage(null); }}>
                  <div><small>{timeOf(item.dueAt)}</small><strong>{taskName(item.kind)}</strong></div>
                  <Status value={item.status} />
                </button>
              </li>
            ))}
          </ol>
        </section>
        <section className="panel inspection" aria-labelledby="inspection-heading">
          <div className="inspection-title">
            <div><p>{timeOf(task.dueAt)} IST</p><h3 id="inspection-heading">{taskName(task.kind)}</h3></div>
            <Status value={task.status} />
          </div>
          <div className="specification"><strong>Acceptance range</strong><span>{run.lowerLimit}–{run.upperLimit} mm</span></div>
          {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'notice error' : 'notice success'}>{message.text}</p>}
          {restriction ? <p className="notice">{restriction}</p> : (
            <form key={String(index) + ':' + run.version} onSubmit={event => submit(event, identity === 'qa')}>
              <fieldset disabled={saving}>
                {identity !== 'qa' && (
                  <div className="field-pair">
                    <label>Dimension (mm)<input name="dimension" type="number" step="any" inputMode="decimal" placeholder="Enter reading" required /></label>
                    <label>Appearance<select name="appearance" defaultValue="" required><option value="" disabled>Select result</option><option value="pass">Pass</option><option value="fail">Fail</option></select></label>
                  </div>
                )}
                <label>{identity === 'qa' ? 'Correction reason' : 'Remarks'}<textarea name="notes" rows="3" maxLength="1000" /></label>
                <div className="form-actions">
                  {identity === 'qa' ? <>
                    <button className="primary" type="submit" value="approve">Approve inspection</button>
                    <button className="secondary" type="submit" value="return">Return for correction</button>
                  </> : <button className="primary" type="submit">Save inspection</button>}
                  {saving && <span role="status">Saving…</span>}
                </div>
              </fieldset>
            </form>
          )}
          <div className="history">
            <h4>Reading history</h4>
            {task.readings.length === 0 ? <p>No readings recorded.</p> : (
              <ol>
                {[...task.readings].reverse().map((reading, position) => (
                  <li key={position}>
                    <div><strong>{reading.dimension} mm · Appearance {reading.appearance}</strong><small>{reading.actor} · {new Date(reading.at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })} · {timeOf(reading.at)} IST</small></div>
                    <Status value={reading.result} />
                    {reading.notes && <p>{reading.notes}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
