import { useState } from 'react';
import './Vehicles.css';
import { MIN, dateTime, duration, health, isOpen, lastCheckIn, stage, timeSec, HEALTH_LABEL, type Alert, type Health, type Vehicle } from '../domain';
import { alertTitle, useStore } from '../store';
import { Eyebrow, HealthPill, StagePill } from '../ui';

const LINK = 'https://assettxt.app/status/demo-fleet';
const FILTERS: (Health | 'all')[] = ['all', 'online', 'stale', 'offline', 'fault', 'parked'];
const ORDER: Record<Health, number> = { offline: 1, fault: 2, stale: 3, online: 4, parked: 5 };

/** One red band per open alert. Also used on the vehicle page. */
export function AlertBands({ alerts, now }: { alerts: Alert[]; now: number }) {
  return (
    <div aria-live="polite">
      {alerts.map((a) => (
        <div className="vehicles-band" key={a.id}>
          <strong>{alertTitle(a)}</strong>
          <StagePill value={stage(a, now)} />
          <a className="btn push" href={`#/alerts/${a.id}`}>Open alert</a>
        </div>
      ))}
    </div>
  );
}

function reason(x: Vehicle, state: Health, now: number) {
  if (state === 'stale' || state === 'offline') return `No check-in for ${duration(Math.floor((now - lastCheckIn(x, now)) / MIN) * MIN)}`;
  if (state === 'fault') return `${x.sensorFault!.split('. ')[0]}.`;
  if (state === 'parked') return `Until ${x.offDutyUntil}, no alerts for silence`;
  return null;
}

function StatusLink({ org }: { org: string }) {
  const [said, setSaid] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(LINK); setSaid('Copied'); } catch { setSaid('Could not copy. Select the link and copy it.'); }
    setTimeout(() => setSaid(''), 3000);
  };
  return (
    <section className="vehicles-section">
      <Eyebrow>Public status link</Eyebrow>
      <p className="muted small">A live, read-only view of {org}’s vehicles. No login needed, so share it only with people who should see it.</p>
      <div className="vehicles-link">
        <input readOnly value={LINK} aria-label="Public status link" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn primary" onClick={copy}>Copy</button>
      </div>
      <p className="small muted vehicles-said" aria-live="polite">{said}</p>
    </section>
  );
}

export default function Vehicles() {
  const { state } = useStore();
  const { now, vehicles } = state;
  const [filter, setFilter] = useState<Health | 'all'>('all');
  const open = state.alerts.filter(isOpen);
  const alarmed = new Set(open.map((a) => a.vehicleId));
  const rank = (x: Vehicle) => (alarmed.has(x.id) ? 0 : ORDER[health(x, now)]);
  const shown = vehicles.filter((x) => filter === 'all' || health(x, now) === filter).sort((a, b) => rank(a) - rank(b));
  const count = (f: Health | 'all') => (f === 'all' ? vehicles.length : vehicles.filter((x) => health(x, now) === f).length);
  const checkIn = (x: Vehicle) => {
    const t = lastCheckIn(x, now);
    return x.silentSince ? dateTime(t) : `${dateTime(t).split(', ')[0]}, ${timeSec(t)}`;
  };

  return (
    <main className="page vehicles-page">
      <h1 className="page-title">{state.org}</h1>
      <StatusLink org={state.org} />
      <section className="vehicles-section">
        <Eyebrow tag={vehicles.length ? 'CORE-03' : undefined}>Vehicles</Eyebrow>
        {vehicles.length === 0 ? (
          <div className="card vehicles-empty" data-tour="vehicle-table">
            <h3>No vehicles yet</h3>
            <p className="muted">A vehicle shows here as soon as its unit is activated.</p>
            <a className="btn primary" href="#/activate">Activate your first unit</a>
          </div>
        ) : (
          <>
            <AlertBands alerts={open} now={now} />
            <div className="vehicles-tools">
              <div className="vehicles-filters" role="group" aria-label="Filter by status">
                {FILTERS.map((f) => (
                  <button type="button" key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                    {f === 'all' ? 'All' : HEALTH_LABEL[f]}<span className="num">{count(f)}</span>
                  </button>
                ))}
              </div>
              <a className="btn primary" href="#/activate">Add vehicle</a>
            </div>
            <div className="vehicles-wrap" data-tour="vehicle-table">
              {shown.length === 0 ? (
                <p className="vehicles-none">No vehicles in this group right now. <button type="button" className="link" onClick={() => setFilter('all')}>Show all</button></p>
              ) : (
                <table className="vehicles-table">
                  <thead><tr><th>Vehicle</th><th>Unit</th><th>Type</th><th>Status</th><th>Alerts</th><th>Last check-in</th><th><span className="vehicles-sr">Open</span></th></tr></thead>
                  <tbody>
                    {shown.map((x) => {
                      const h = health(x, now);
                      const why = reason(x, h, now);
                      return (
                        <tr key={x.id} className={alarmed.has(x.id) ? 'alarm' : undefined}>
                          <td className="vehicles-name">
                            <a href={`#/vehicles/${x.id}`}>{x.name}</a>
                            {x.id === 'new-unit' && <span className="vehicles-new">Just added</span>}
                          </td>
                          <td data-label="Unit" className="num muted">ends {x.unitEnds}</td>
                          <td data-label="Type">{x.type}</td>
                          <td data-label="Status"><HealthPill value={h} />{why && <span className="vehicles-why">{why}</span>}</td>
                          <td data-label="Alerts">{x.off.length ? <span className="pill h-stale">{x.off.length} off</span> : <span className="pill h-online">Alerts on</span>}</td>
                          <td data-label="Last check-in" className="num">{checkIn(x)}</td>
                          <td className="vehicles-go"><a className="btn dark" href={`#/vehicles/${x.id}`} aria-label={`Alerts for ${x.name}`}>Alerts</a></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <p className="muted small vehicles-foot">New vehicles start with their plan’s alerts on. Use Alerts to change them.</p>
          </>
        )}
      </section>
    </main>
  );
}
