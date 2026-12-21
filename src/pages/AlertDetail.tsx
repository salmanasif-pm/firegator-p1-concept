import { useState, type FormEvent } from 'react';
import './AlertDetail.css';
import { ESCALATE_AFTER, alertType, clockLeft, deliveries, didEscalate, duration, escalatesAt, isOpen, stage, time, timeSec, timeline, type Alert, type Delivery, type EventKind } from '../domain';
import { useStore } from '../store';
import { Eyebrow, P1, Phone, StagePill } from '../ui';

const KIND: Record<EventKind, string> = { alarm: 'Alarm', info: 'Note', sent: 'Sent', delivered: 'Delivered', problem: 'Problem', escalated: 'Escalated', ack: 'Response', closed: 'Closed' };

export default function AlertDetail({ id }: { id: string }) {
  const { state } = useStore();
  const a = state.alerts.find((x) => x.id === id);
  if (!a) {
    return (
      <main className="page">
        <h1 className="page-title">We could not find that alert</h1>
        <p className="alertdetail-missing"><a href="#/alerts">Back to alerts</a></p>
      </main>
    );
  }
  // Keyed so the phone, note and name choices start fresh for each alert.
  return <Detail key={a.id} a={a} />;
}

function Detail({ a }: { a: Alert }) {
  const { state } = useStore();
  const { now } = state;
  const list = deliveries(a, now);
  let explained = false;
  return (
    <main className="page alertdetail">
      <p className="crumbs"><a href="#/alerts">Alerts</a> / {a.vehicleName}</p>
      <h1 className="page-title">{alertType(a.key).text}</h1>
      <div className="row alertdetail-sub">
        <a href={`#/vehicles/${a.vehicleId}`}>{a.vehicleName}</a>
        <span className="muted num">{time(a.at)}</span>
        <StagePill value={stage(a, now)} />
        <P1 id="CORE-07" />
      </div>

      <StatusPanel a={a} />

      <div className="alertdetail-cols">
        <div className="alertdetail-main stack">
          <section className="card" data-tour="timeline">
            <Eyebrow>What happened</Eyebrow>
            <ol className="alertdetail-line">
              {timeline(a, now).map((e) => {
                // The long "delivered is not seen" explanation is only needed once.
                const repeat = e.kind === 'delivered' && explained;
                if (e.kind === 'delivered') explained = true;
                return (
                  <li key={`${e.kind}-${e.at}-${e.title}`} className={`alertdetail-${e.kind}`}>
                    <div>
                      <span className="alertdetail-kind">{KIND[e.kind]}</span>
                      <p className="alertdetail-title">{e.title}</p>
                      {e.detail && !repeat && <p className="muted small">{e.detail}</p>}
                    </div>
                    <span className="alertdetail-at num">{timeSec(e.at)}</span>
                  </li>
                );
              })}
            </ol>
          </section>
          <Told list={list} />
        </div>
        <PhoneSide a={a} list={list} />
      </div>
    </main>
  );
}

function StatusPanel({ a }: { a: Alert }) {
  const { state, acknowledge, close } = useStore();
  const { now } = state;
  const s = stage(a, now);
  const second = a.people.filter((p) => p.level === 2).map((p) => p.name).join(' and ');
  const [who, setWho] = useState((a.people.find((p) => p.level === 1) ?? a.people[0])?.name ?? '');
  const [closing, setClosing] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState(false);
  const took = a.ackAt !== undefined ? duration(a.ackAt - a.at) : '';

  const head = s === 'waiting' ? 'Waiting for someone to respond'
    : s === 'escalated' ? `No response in ${duration(ESCALATE_AFTER)}. ${second ? `${second} has been told.` : 'No second contact is set.'}`
    : s === 'acknowledged' ? `${a.ackBy} has it` : 'Closed';

  const save = (e: FormEvent) => { e.preventDefault(); if (note.trim()) close(a.id, note.trim()); else setError(true); };

  return (
    <section className={`card alertdetail-status alertdetail-is-${s}`} aria-label="Response status">
      <div className="alertdetail-state">
        <div aria-live="polite">
          <p className="alertdetail-head">{head}</p>
          {s === 'acknowledged' && <p>Responded {took} after the alarm.</p>}
          {s === 'closed' && <p>{a.note}</p>}
          {s === 'closed' && a.ackBy && <p className="muted">{a.ackBy} responded {took} after the alarm.</p>}
        </div>
        {s === 'waiting' && (second ? (
          <>
            <p className="alertdetail-count">Escalates to {second} in <strong className="num">{clockLeft(escalatesAt(a) - now)}</strong></p>
            <div className="alertdetail-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, ((now - a.at) / ESCALATE_AFTER) * 100)}%` }} /></div>
          </>
        ) : <p>No second contact is set</p>)}
      </div>

      {isOpen(a) && a.ackAt === undefined && (
        <div className="alertdetail-actions">
          <label htmlFor="alertdetail-as">as</label>
          <select id="alertdetail-as" className="select" value={who} onChange={(e) => setWho(e.target.value)}>
            {a.people.map((p) => <option key={p.id}>{p.name}</option>)}
          </select>
          <button className="btn primary" disabled={!who} onClick={() => acknowledge(a.id, who)}>Acknowledge</button>
        </div>
      )}
      {isOpen(a) && a.ackAt !== undefined && (closing ? (
        <form className="alertdetail-close" onSubmit={save} noValidate>
          <div className={`field${error ? ' bad' : ''}`}>
            <label htmlFor="alertdetail-note">Closing note</label>
            <input id="alertdetail-note" value={note} maxLength={120} autoFocus placeholder="What did you find?" aria-invalid={error} aria-describedby={error ? 'alertdetail-note-error' : undefined} onChange={(e) => { setNote(e.target.value); setError(false); }} />
            {error && <p id="alertdetail-note-error" className="error">Add a short note before closing.</p>}
          </div>
          <button className="btn primary">Save and close</button>
        </form>
      ) : <div className="alertdetail-actions"><button className="btn primary" onClick={() => setClosing(true)}>Close alert</button></div>)}
    </section>
  );
}

function Told({ list }: { list: Delivery[] }) {
  return (
    <section className="card">
      <Eyebrow>Who was told</Eyebrow>
      <table className="alertdetail-table">
        <thead><tr><th scope="col">Person</th><th scope="col">Channel</th><th scope="col">Status</th><th scope="col">Time</th><th scope="col">Responded</th></tr></thead>
        <tbody>
          {list.map((d) => (
            <tr key={`${d.person.id}-${d.channel}`}>
              <th scope="row">{d.person.name}<span className="muted small">{d.person.role}</span></th>
              <td data-label="Channel">{d.channel}</td>
              <td data-label="Status"><span className={`pill alertdetail-s-${d.status.replace(' ', '-')}`}>{d.status}</span></td>
              <td data-label="Time" className="num">{d.at ? timeSec(d.at) : <span className="muted">None</span>}</td>
              <td data-label="Responded">{d.acknowledged ? <strong className="alertdetail-yes">Yes</strong> : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small alertdetail-caption">Delivered means it reached the phone or inbox. Responded means a person confirmed it.</p>
    </section>
  );
}

function PhoneSide({ a, list }: { a: Alert; list: Delivery[] }) {
  const { state, acknowledge } = useStore();
  const [chosen, setChosen] = useState('');
  const [page, setPage] = useState(false);
  const texts = list.filter((d) => d.channel === 'Text' && d.status !== 'Not sent');
  const preferred = (didEscalate(a, state.now) && texts.find((d) => d.person.level === 2)) || texts.find((d) => d.person.level === 1) || texts[0];
  const current = texts.find((d) => d.person.id === chosen) ?? preferred;
  const person = current?.person;
  const sent = current !== undefined && current.status !== 'Queued';
  const what = alertType(a.key).text;

  return (
    <aside className="alertdetail-side">
      {person && (
        <div className="alertdetail-whose">
          <label htmlFor="alertdetail-phone">Phone of</label>
          <select id="alertdetail-phone" className="select" value={person.id} onChange={(e) => { setChosen(e.target.value); setPage(false); }}>
            {texts.map((d) => <option key={d.person.id} value={d.person.id}>{d.person.name}</option>)}
          </select>
        </div>
      )}
      <div data-tour="alert-phone">
        <Phone label={person ? `${person.name}'s phone` : 'Phone'}>
          {page && person && sent ? (
            <div className="alertdetail-web">
              <button className="link alertdetail-back" onClick={() => setPage(false)}>Back to messages</button>
              <p className="alertdetail-webtitle">{a.vehicleName}, {what}, {time(a.at)}</p>
              <div aria-live="polite">
                {a.ackAt === undefined
                  ? <button className="btn primary wide alertdetail-have" onClick={() => acknowledge(a.id, person.name)}>I have this</button>
                  : a.ackBy === person.name
                    ? <p className="note good">You have acknowledged this alert. Everyone on the list can see it.</p>
                    : <p className="note">{a.ackBy} already has this.</p>}
              </div>
            </div>
          ) : (
            <>
              <div className="alertdetail-contact"><span aria-hidden="true">AT</span>AssetTXT Alerts</div>
              {sent ? (
                <div className="alertdetail-thread">
                  <p className="alertdetail-stamp">{time(current.at ?? a.at)}</p>
                  <div className="alertdetail-bubble">
                    <p>AssetTXT alert for {a.vehicleName}: {what}. Check the vehicle now.</p>
                    <p>Map: <span>maps.google.com/?q={a.place.replace(' ', '')}</span></p>
                    <p>Live status: <span>assettxt.app/status/demo-fleet</span></p>
                  </div>
                  <button className="alertdetail-bubble alertdetail-tap" onClick={() => setPage(true)}>Acknowledge</button>
                </div>
              ) : <p className="muted alertdetail-none">No messages yet</p>}
            </>
          )}
        </Phone>
      </div>
      <p className="muted small alertdetail-under">AssetTXT tells your contacts. It does not contact the fire department.</p>
    </aside>
  );
}
