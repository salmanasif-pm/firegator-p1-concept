/* Activate */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { NEW_UNIT_ENDS, SELF_TEST, UNIT_STAGES, customerScan, dateTime, time, type ScanResult } from '../domain';
import { useStore } from '../store';
import { Field, P1, Phone, Qr } from '../ui';
import './Activate.css';

const TYPES = ['School bus', 'Fleet truck', 'Service truck', 'Standby generator'];

/** Moves focus to the phone's heading when its screen changes, but not on first load. */
function useScreenFocus(view: string) {
  const ref = useRef<HTMLHeadingElement>(null);
  const shown = useRef(view);
  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    ref.current?.focus({ preventScroll: true });
  }, [view]);
  return ref;
}

const ScanScreen = ({ onScan, children }: { onScan: () => void; children: ReactNode }) => (
  <>
    {children}
    <div className="activate-finder"><Qr /><span className="activate-line" aria-hidden="true" /></div>
    <button className="btn primary wide" onClick={onScan}>Scan code</button>
  </>
);

type View = 'scan' | 'ok' | 'waiting' | 'live' | Exclude<ScanResult, 'ok'>;

function CustomerPhone() {
  const store = useStore();
  const { unit, vehicles } = store.state;
  const [view, setView] = useState<View>('scan');
  const [name, setName] = useState('Bus 30');
  const [type, setType] = useState(TYPES[0]);
  const [error, setError] = useState<string>();
  const [checkIn, setCheckIn] = useState(0);
  const head = useScreenFocus(view);

  useEffect(() => {
    if (view !== 'waiting') return;
    const t = setTimeout(() => { setCheckIn(store.get().now); setView('live'); }, 1200);
    return () => clearTimeout(t);
  }, [view, store.get]);

  const refused = {
    'not-ready': { title: 'This unit has not finished testing', why: unit.stage === 'made' ? 'FireGator still needs to test it before you can use it.' : 'It passed testing but FireGator has not marked it as shipped.', next: 'Contact FireGator, then scan the code again.', log: 'Customer scan before the unit was shipped' },
    used: { title: 'This code has already been used', why: 'A code activates one unit, one time.', next: 'Check your vehicles. If you did not activate this unit, contact FireGator.', log: 'Customer scan of a code that was already used' },
    expired: { title: 'This code has expired', why: 'It can no longer activate the unit.', next: 'Ask FireGator for a new code.', log: 'Customer scan of an expired code' },
  };
  const scan = () => {
    const result = customerScan(unit.stage, unit.expired);
    if (result !== 'ok') store.rejectScan(refused[result].log);
    setView(result);
  };
  const activate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Enter a vehicle name.'); document.getElementById('activate-name')?.focus(); return; }
    store.activate(name.trim(), type);
    setView('waiting');
  };
  const unitName = vehicles.find((x) => x.id === 'new-unit');

  if (view === 'scan') return (
    <ScanScreen onScan={scan}>
      <h2 ref={head} tabIndex={-1}>Scan the code on your unit</h2>
      <p className="muted">Point your camera at the code on the unit’s label.</p>
    </ScanScreen>
  );
  if (view === 'ok') return (
    <form className="stack" noValidate onSubmit={activate}>
      <h2 ref={head} tabIndex={-1}>Unit found</h2>
      <p className="note good">Unit ending {NEW_UNIT_ENDS}<br />Tested by FireGator</p>
      <Field name="activate-name" label="Vehicle name" value={name} error={error} onChange={(v) => { setName(v); setError(undefined); }} />
      <div className="field">
        <label htmlFor="activate-type">Type</label>
        <select id="activate-type" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
      </div>
      <button className="btn primary wide" type="submit">Activate</button>
    </form>
  );
  if (view === 'waiting') return (
    <div className="activate-wait">
      <span className="activate-spin" aria-hidden="true" />
      <h2 ref={head} tabIndex={-1}>Waiting for first check-in</h2>
      <p className="muted">This takes a moment.</p>
    </div>
  );
  if (view === 'live') return (
    <div className="stack">
      <h2 ref={head} tabIndex={-1} className="activate-live">{unitName?.name ?? name} is live</h2>
      <dl className="card activate-readings">
        <div><dt>First check-in</dt><dd>{time(checkIn)}</dd></div>
        <div><dt>Heat sensor</dt><dd className="ok">Normal</dd></div>
        <div><dt>Fire suppression</dt><dd className="ok">Clear</dd></div>
        <div><dt>Vehicle power</dt><dd className="ok">{unitName?.volts ?? 12.7}V</dd></div>
      </dl>
      <a className="btn primary wide activate-go" href="#/vehicles">See it in your vehicles</a>
    </div>
  );
  const r = refused[view];
  return (
    <div className="stack">
      <h2 ref={head} tabIndex={-1}>{r.title}</h2>
      <p className="note warn">{r.why}</p>
      <p><strong>What to do next</strong><br />{r.next}</p>
      {view === 'used' && <a className="btn dark wide activate-go" href="#/vehicles">Go to vehicles</a>}
      <button className="btn wide" onClick={() => setView('scan')}>Scan again</button>
    </div>
  );
}

function TestPhone() {
  const store = useStore();
  const { stage } = store.state.unit;
  const [view, setView] = useState<'scan' | 'running' | 'result'>(stage === 'made' ? 'scan' : 'result');
  const [done, setDone] = useState(0);
  const head = useScreenFocus(view === 'result' ? `result-${stage}` : view);

  useEffect(() => {
    if (view !== 'running') return;
    const t = setTimeout(() => {
      if (done < SELF_TEST.length) { setDone(done + 1); return; }
      const now = store.get().unit.stage;
      if (now === 'made' || now === 'tested') store.testPassed();
      setView('result');
    }, 350);
    return () => clearTimeout(t);
  }, [view, done, store.get, store.testPassed]);

  const run = () => { setDone(0); setView('running'); };
  const passed = view === 'result' ? SELF_TEST.length : done;

  return (
    <>
      <p className="activate-strip"><strong>Test Mode,</strong> FireGator staff</p>
      {view === 'scan' ? (
        <ScanScreen onScan={run}>
          <h2 ref={head} tabIndex={-1}>Scan the unit before it ships</h2>
          <p className="muted">This checks the unit. It does not use the customer’s code.</p>
        </ScanScreen>
      ) : (
        <div className="stack">
          <h2 ref={head} tabIndex={-1}>{view === 'running' ? 'Testing' : 'Test passed for'} unit ending {NEW_UNIT_ENDS}</h2>
          <div aria-live="polite">
            {view === 'result' && stage === 'tested' && <p className="note good">All checks passed. The customer’s code is still unused.</p>}
            {view === 'result' && stage === 'shipped' && <p className="note good">Shipped. The customer can activate it now.</p>}
            {view === 'result' && stage === 'active' && <p className="note">All checks passed. This unit is already active with the customer.</p>}
          </div>
          <ul className="activate-tests">
            {SELF_TEST.map((label, i) => {
              const s = i < passed ? 'Passed' : i === passed ? 'Checking' : 'Waiting';
              return <li key={label}><span>{label}</span><b className={s.toLowerCase()}>{s}</b></li>;
            })}
          </ul>
          {view === 'result' && (
            <div className="activate-actions">
              {stage === 'tested' && <button className="btn primary wide" onClick={store.ship}>Mark as shipped</button>}
              {stage === 'shipped' && <a className="btn primary wide activate-go" href="#/activate">Go to customer activation</a>}
              <button className="btn wide" onClick={run}>Run the test again</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function Activate({ test }: { test: boolean }) {
  const store = useStore();
  const { unit } = store.state;
  const reached = UNIT_STAGES.findIndex((s) => s.key === unit.stage);
  return (
    <>
      <header className="topbar"><div className="in">
        <a className="wordmark" href="#/vehicles">AssetTXT<small>by FireGator</small></a>
      </div></header>
      <main className="page activate">
        <div className="activate-head">
          <h1 className="page-title">Activate a unit <P1 id="CORE-09" /></h1>
          <p className="muted">One code per unit. FireGator tests it, then the customer activates it.</p>
          <nav className="activate-switch" aria-label="Scan mode">
            <a href="#/activate" aria-current={test ? undefined : 'page'}>Customer activation</a>
            <a href="#/activate/test" aria-current={test ? 'page' : undefined}>Pre-Shipment Test Mode</a>
          </nav>
        </div>
        <div className="activate-phone" data-tour="activate-phone">
          <Phone label={test ? 'FireGator staff phone' : 'Customer phone'}>
            {/* Keys reset the screen and its timers when the mode or the code's expiry changes. */}
            {test ? <TestPhone key="test" /> : <CustomerPhone key={`customer-${unit.expired}`} />}
          </Phone>
        </div>
        <div className="activate-body">
          <section>
            <h2 className="eyebrow">Unit ending {NEW_UNIT_ENDS}</h2>
            <ol className="activate-journey">
              {UNIT_STAGES.map((s, i) => (
                <li key={s.key} className={i <= reached ? 'done' : ''} aria-current={i === reached ? 'step' : undefined}>
                  <b>{s.label}</b><span>{i <= reached ? 'Done' : 'Not yet'}</span>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h2 className="eyebrow">Code activity</h2>
            <ul className="activate-log card" aria-live="polite">
              {[...unit.log].reverse().map((e, i) => (
                <li key={unit.log.length - i}>
                  <time>{dateTime(e.at)}</time>
                  <span>{e.bad && <b className="pill h-stale">Refused</b>} {e.text}</span>
                </li>
              ))}
            </ul>
          </section>
          <label className="check activate-expired">
            <input type="checkbox" checked={unit.expired} onChange={(e) => store.setExpired(e.target.checked)} />
            Demo only: treat this code as expired
          </label>
        </div>
      </main>
    </>
  );
}
