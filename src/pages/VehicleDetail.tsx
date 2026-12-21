import { useState, type FormEvent, type ReactNode } from 'react';
import './VehicleDetail.css';
import { ALERT_TYPES, ESCALATE_AFTER, dateTime, duration, health, isEmail, isOpen, lastCheckIn, type AlertKey, type Channel, type Person, type Vehicle } from '../domain';
import { useStore } from '../store';
import { Eyebrow, Field, HealthPill } from '../ui';
import { AlertBands } from './Vehicles';

type Tone = 'ok' | 'bad' | 'warn' | 'plain';
const Row = ({ label, tone = 'plain', children }: { label: string; tone?: Tone; children: ReactNode }) => (
  <div className="vehicledetail-row"><dt>{label}</dt><dd className={tone}>{children}</dd></div>
);

function RightNow({ x, now, open }: { x: Vehicle; now: number; open: AlertKey[] }) {
  const state = health(x, now);
  const at = lastCheckIn(x, now);
  const silent = x.silentSince !== undefined;
  const good: Tone = silent ? 'plain' : 'ok';
  const sensor = (key: AlertKey, alarm: string, normal: string, fault?: string) => {
    if (open.includes(key)) return { tone: 'bad' as Tone, text: alarm };
    if (fault) return { tone: 'warn' as Tone, text: 'Unknown, sensor not reporting' };
    if (silent) return { tone: 'warn' as Tone, text: 'Unknown' };
    return { tone: 'ok' as Tone, text: normal };
  };
  const heat = sensor('heat', 'HIGH HEAT', 'Normal', x.sensorFault);
  const supp = sensor('suppression', 'DISCHARGED', 'Clear');
  const panic = sensor('panic', 'PRESSED', 'Not pressed');
  return (
    <section className="card" data-tour="vehicle-health">
      <Eyebrow tag="CORE-06">Right now</Eyebrow>
      {x.sensorFault && <p className="note warn">{x.sensorFault}</p>}
      {state === 'parked' && <p className="note">Off duty until {x.offDutyUntil}, no alerts for silence.</p>}
      {silent && <p className={`note${state === 'parked' ? '' : ' warn'}`}>This unit is not checking in. Readings below are from {dateTime(at)}.</p>}
      <dl>
        <Row label="High heat / fire" tone={heat.tone}>{heat.text}</Row>
        <Row label="Fire suppression" tone={supp.tone}>{supp.text}</Row>
        <Row label="Driver panic button" tone={panic.tone}>{panic.text}</Row>
        <Row label="Ignition">{x.ignition}</Row>
        <Row label="Vehicle power" tone={open.includes('power') ? 'bad' : good}>{open.includes('power') ? 'Cut' : `Connected, ${x.volts}V`}</Row>
        <p className="vehicledetail-hint">Turning the ignition off does not send a power alert.</p>
        <Row label="Backup battery" tone={open.includes('battery') ? 'bad' : good}>{x.backup}%</Row>
        <Row label="Movement">{x.moving ? 'Moving' : 'Parked'}</Row>
        <Row label="Location"><a href={`https://maps.google.com/?q=${x.at.replace(/\s/g, '')}`} target="_blank" rel="noreferrer">{x.at}</a></Row>
        <Row label="Last check-in">{dateTime(at)}</Row>
      </dl>
    </section>
  );
}

function AlertSwitches({ x }: { x: Vehicle }) {
  const { toggleAlert } = useStore();
  const [saved, setSaved] = useState<AlertKey | null>(null);
  const flip = (key: AlertKey) => {
    toggleAlert(x.id, key);
    setSaved(key);
    setTimeout(() => setSaved((k) => (k === key ? null : k)), 2500);
  };
  return (
    <section>
      <Eyebrow>Alerts for {x.name}</Eyebrow>
      <p className="muted small">Open an alert to change it. Each one saves on its own.</p>
      <ul className="vehicledetail-alerts">
        {ALERT_TYPES.map((t) => {
          const on = !x.off.includes(t.key);
          return (
            <li key={t.key} className="card">
              <div>
                <h3>{t.name}</h3>
                <p>{t.help}</p>
                <p className="vehicledetail-wire">{t.wire}</p>
                {!on && t.critical && <p className="vehicledetail-off">Nobody will be texted for this.</p>}
              </div>
              <div className="vehicledetail-toggle">
                <button type="button" role="switch" aria-checked={on} aria-label={t.name} onClick={() => flip(t.key)}>
                  <span className="vehicledetail-track" aria-hidden="true" /><span aria-hidden="true">{on ? 'On' : 'Off'}</span>
                </button>
                <span className="small muted" aria-live="polite">{saved === t.key ? 'Saved' : ''}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const day = (t: number) => dateTime(t).split(',')[0];
const consent = (p: Person) => {
  if (p.by === 'Email') return { tone: 'plain', text: 'Email only. No texts are sent.' };
  if (p.consent === 'agreed') return { tone: 'ok', text: `Agreed to texts${p.consentAt ? ` ${day(p.consentAt)}` : ''}` };
  if (p.consent === 'stopped') return { tone: 'bad', text: `Replied STOP${p.consentAt ? ` on ${day(p.consentAt)}` : ''}. Texts are blocked.` };
  return { tone: 'warn', text: 'Waiting for them to agree' };
};
const digits = (s: string) => s.replace(/\D/g, '');
const focusSoon = (id: string) => setTimeout(() => document.getElementById(id)?.focus(), 0);

function PersonForm({ person, onlyFirst, onDone }: { person?: Person; onlyFirst: boolean; onDone: () => void }) {
  const { state, savePerson } = useStore();
  const [d, setD] = useState({ name: person?.name ?? '', phone: person?.phone ?? '', email: person?.email ?? '', by: person?.by ?? ('Text and email' as Channel), level: person?.level ?? 1 });
  const [tried, setTried] = useState(false);
  const texts = d.by !== 'Email';
  const newNumber = !person || digits(person.phone) !== digits(d.phone);
  const errors = {
    name: d.name.trim() ? undefined : 'Enter their name.',
    phone: texts && digits(d.phone).length < 10 ? 'Enter a mobile number with area code.' : undefined,
    email: isEmail(d.email) ? undefined : 'Enter an email address like name@example.com.',
    level: onlyFirst && d.level === 2 ? 'Keep at least one person who is told first.' : undefined,
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    const wrong = (['name', 'phone', 'email', 'level'] as const).find((k) => errors[k]);
    if (wrong) return focusSoon(`person-${wrong}`);
    // Only the person can agree to texts, so a new number always goes back to waiting.
    savePerson({
      id: person?.id ?? `p-${state.now}`, role: person?.role ?? 'Contact', name: d.name.trim(), phone: d.phone.trim(), email: d.email.trim(), by: d.by, level: d.level,
      consent: newNumber ? 'waiting' : person.consent, consentAt: newNumber ? undefined : person.consentAt,
    });
    onDone();
  };
  const show = (k: keyof typeof errors) => (tried ? errors[k] : undefined);
  return (
    <form className="vehicledetail-form" onSubmit={submit} noValidate aria-label={person ? `Edit ${person.name}` : 'Add person'}>
      <Field name="person-name" label="Name" value={d.name} onChange={(name) => setD({ ...d, name })} error={show('name')} />
      <Field name="person-phone" label="Mobile number" type="tel" value={d.phone} onChange={(phone) => setD({ ...d, phone })} error={show('phone')} />
      <Field name="person-email" label="Email" type="email" value={d.email} onChange={(email) => setD({ ...d, email })} error={show('email')} />
      <div className="field">
        <label htmlFor="person-by">Alerts by</label>
        <select id="person-by" value={d.by} onChange={(e) => setD({ ...d, by: e.target.value as Channel })}>
          <option>Text</option><option>Email</option><option>Text and email</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="person-level">When they are told</label>
        <select id="person-level" value={d.level} onChange={(e) => setD({ ...d, level: Number(e.target.value) as 1 | 2 })} aria-describedby={show('level') ? 'person-level-note' : undefined}>
          <option value={1}>Told first</option><option value={2}>Told next</option>
        </select>
        {show('level') && <p id="person-level-note" className="error">{errors.level}</p>}
      </div>
      {texts && newNumber && <p className="note">They get a text asking them to agree. No alerts are texted until they do.</p>}
      <div className="row"><button type="submit" className="btn primary">Save</button><button type="button" className="btn" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

function PersonItem({ p, onlyFirst, editing, onEdit, onDone }: { p: Person; onlyFirst: boolean; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const { removePerson } = useStore();
  const [removing, setRemoving] = useState(false);
  const [asked, setAsked] = useState(false);
  const status = consent(p);
  if (editing) return <li><PersonForm person={p} onlyFirst={onlyFirst} onDone={() => { onDone(); focusSoon(`edit-${p.id}`); }} /></li>;
  return (
    <li>
      <p className="vehicledetail-who"><strong>{p.name}</strong> <span className="muted small">{p.role}</span></p>
      <p className="small muted num">{[p.phone, p.by].filter(Boolean).join(' · ')}</p>
      <p className={`vehicledetail-consent ${status.tone}`}>{status.text}</p>
      {p.by !== 'Email' && p.consent === 'waiting' && (
        <p aria-live="polite">{asked ? <span className="small vehicledetail-sent">Request sent</span> : <button type="button" className="link" onClick={() => setAsked(true)}>Ask again</button>}</p>
      )}
      {!removing ? (
        <div className="row">
          <button type="button" id={`edit-${p.id}`} className="btn" onClick={onEdit} aria-label={`Edit ${p.name}`}>Edit</button>
          <button type="button" id={`remove-${p.id}`} className="btn" onClick={() => { setRemoving(true); focusSoon(`keep-${p.id}`); }} aria-label={`Remove ${p.name}`}>Remove</button>
        </div>
      ) : (
        <div className="vehicledetail-confirm" role="group" aria-label={`Remove ${p.name}`}>
          <p>{onlyFirst ? `${p.name} is the only person told first. Add another person to Told first before removing them.` : `Remove ${p.name}? They stop getting alerts for every vehicle.`}</p>
          <div className="row">
            {!onlyFirst && <button type="button" className="btn dark" onClick={() => { removePerson(p.id); focusSoon('add-person'); }}>Remove</button>}
            <button type="button" id={`keep-${p.id}`} className="btn" onClick={() => { setRemoving(false); focusSoon(`remove-${p.id}`); }}>{onlyFirst ? 'OK' : 'Keep'}</button>
          </div>
        </div>
      )}
    </li>
  );
}

function Recipients() {
  const { state } = useStore();
  /** A person id, 'new', or nothing: one form open at a time, so field ids stay unique. */
  const [editing, setEditing] = useState<string | null>(null);
  const first = state.people.filter((p) => p.level === 1);
  const group = (title: string, level: 1 | 2, help?: string) => {
    const list = state.people.filter((p) => p.level === level);
    return (
      <div className="vehicledetail-group">
        <h3>{title}</h3>
        {help && <p className="small muted">{help}</p>}
        {list.length === 0 && <p className="small muted">Nobody yet. Add a second person so alerts can escalate.</p>}
        <ul>
          {list.map((p) => <PersonItem key={p.id} p={p} onlyFirst={level === 1 && first.length === 1} editing={editing === p.id} onEdit={() => { setEditing(p.id); focusSoon('person-name'); }} onDone={() => setEditing(null)} />)}
        </ul>
      </div>
    );
  };
  return (
    <section className="card vehicledetail-people" data-tour="recipients">
      <Eyebrow tag="CORE-11">Who gets the alerts</Eyebrow>
      <p>These people get alerts for every vehicle.</p>
      {group('Told first', 1)}
      {group('Told next if nobody responds', 2, `After ${duration(ESCALATE_AFTER)}`)}
      {editing === 'new'
        ? <PersonForm onlyFirst={false} onDone={() => { setEditing(null); focusSoon('add-person'); }} />
        : <button type="button" id="add-person" className="btn wide" onClick={() => { setEditing('new'); focusSoon('person-name'); }}>Add person</button>}
    </section>
  );
}

export default function VehicleDetail({ id }: { id: string }) {
  const { state } = useStore();
  const x = state.vehicles.find((v) => v.id === id);
  if (!x) {
    return (
      <main className="page">
        <h1 className="page-title">We cannot find that vehicle</h1>
        <p className="muted vehicledetail-lost">It may have been removed, or the link is wrong. <a href="#/vehicles">Back to vehicles</a></p>
      </main>
    );
  }
  const open = state.alerts.filter((a) => a.vehicleId === x.id && isOpen(a));
  return (
    <main className="page vehicledetail-page" key={x.id}>
      <nav className="crumbs" aria-label="Breadcrumb"><a href="#/vehicles">Vehicles</a> / <span aria-current="page">{x.name}</span></nav>
      <div className="row"><h1 className="page-title">{x.name}</h1><HealthPill value={health(x, state.now)} /></div>
      <p className="muted vehicledetail-sub">{x.type}, unit ends {x.unitEnds}</p>
      <AlertBands alerts={open} now={state.now} />
      <div className="vehicledetail-cols">
        <div className="vehicledetail-main">
          <RightNow x={x} now={state.now} open={open.map((a) => a.key)} />
          <AlertSwitches x={x} />
        </div>
        <Recipients />
      </div>
    </main>
  );
}
