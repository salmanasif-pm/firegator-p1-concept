import './Alerts.css';
import { alertType, dateTime, duration, history, isOpen, stage, time, type Alert } from '../domain';
import { useStore } from '../store';
import { Eyebrow, StagePill } from '../ui';

const outcome = (a: Alert) => (a.ackAt !== undefined ? `${a.ackBy} acknowledged in ${duration(a.ackAt - a.at)}` : 'Nobody has responded yet');

export default function Alerts() {
  const { state } = useStore();
  const { alerts, vehicles, now } = state;
  const open = alerts.filter(isOpen);
  const lines = history(alerts, vehicles, now);
  return (
    <main className="page">
      <h1 className="page-title">Alerts</h1>

      <section className="alerts-section">
        <Eyebrow>Open</Eyebrow>
        <div aria-live="polite">
          {open.length === 0 ? <p className="card muted">Nothing needs attention right now.</p> : (
            <ul className="alerts-open">
              {open.map((a) => (
                <li key={a.id}>
                  <a href={`#/alerts/${a.id}`} className={`alerts-row alerts-${stage(a, now)}`}>
                    <span className="alerts-vehicle">{a.vehicleName}</span>
                    <span className="alerts-what">{alertType(a.key).text}</span>
                    <span className="alerts-time num">{time(a.at)}</span>
                    <StagePill value={stage(a, now)} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="alerts-section">
        <Eyebrow>Alert history</Eyebrow>
        {lines.length === 0 ? <p className="card muted">No alerts yet.</p> : (
          <ul className="alerts-history">
            {lines.map((l) => {
              const a = alerts.find((x) => x.id === l.alertId);
              const body = (
                <>
                  <span className="alerts-name">{l.name}</span>
                  <span className="alerts-when num">{dateTime(l.at)}</span>
                  <span className="alerts-text">{l.text}</span>
                  {a && <span className="alerts-end">{outcome(a)}</span>}
                </>
              );
              return <li key={`${l.alertId ?? l.name}-${l.at}`}>{a ? <a href={`#/alerts/${a.id}`}>{body}</a> : <div>{body}</div>}</li>;
            })}
          </ul>
        )}
        <p className="alerts-kept muted small">Kept for six months</p>
      </section>
    </main>
  );
}
