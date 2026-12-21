import './Status.css';
import { alertType, dateTime, health, history, isOpen, lastCheckIn, time, timeSec, type Alert, type AlertKey, type Vehicle } from '../domain';
import { useStore } from '../store';
import { Eyebrow, HealthPill, P1 } from '../ui';

type RowKey = 'heat' | 'suppression' | 'panic' | 'power' | 'battery' | 'movement';
const ROW_FOR: Record<AlertKey, RowKey> = { heat: 'heat', suppression: 'suppression', panic: 'panic', power: 'power', battery: 'battery', crash: 'movement', rollover: 'movement', speed: 'movement' };
const ALARM_VALUE: Record<AlertKey, string> = { heat: 'HIGH HEAT', suppression: 'DISCHARGED', panic: 'PRESSED', power: 'POWER CUT', battery: 'LOW', crash: 'POSSIBLE CRASH', rollover: 'POSSIBLE ROLLOVER', speed: 'OVER THE LIMIT' };
const BAR: Record<AlertKey, string> = { heat: 'High heat / fire', suppression: 'Fire suppression', panic: 'Driver panic button', power: 'Vehicle power', battery: 'Backup battery', crash: 'Possible crash', rollover: 'Possible rollover', speed: 'Speed limit' };

export default function Status() {
  const { state } = useStore();
  const { vehicles, alerts, now, org } = state;
  const open = alerts.filter(isOpen);
  // Unanswered alarms lead, then answered ones, then the rest in their usual order.
  const rank = (x: Vehicle) => (open.some((a) => a.vehicleId === x.id && a.ackAt === undefined) ? 0 : open.some((a) => a.vehicleId === x.id) ? 1 : 2);
  const sorted = [...vehicles].sort((x, y) => rank(x) - rank(y));
  const alarmShown = sorted.length > 0 && rank(sorted[0]) < 2;

  const lead = open.find((a) => a.ackAt === undefined) ?? open[0];
  const offline = vehicles.filter((x) => health(x, now) === 'offline').length;
  const late = vehicles.filter((x) => health(x, now) === 'stale').length;
  const faults = vehicles.filter((x) => x.sensorFault).length;
  const problems = [offline && `${offline} ${offline === 1 ? 'unit' : 'units'} offline`, late && `${late} ${late === 1 ? 'unit' : 'units'} late`, faults && `${faults} sensor ${faults === 1 ? 'fault' : 'faults'}`].filter(Boolean).join(', ');
  const banner = lead ? 'Alarm active' : problems || !vehicles.length ? 'No active alarms' : 'All clear';
  const under = lead ? (lead.ackAt !== undefined ? `${lead.ackBy} has it, ${time(lead.ackAt)}` : '') : problems;
  const lines = history(alerts, vehicles, now);

  return (
    <div className="status-page">
      <header className={`status-head${lead ? '' : ' status-calm'}`}>
        <h1>{org}</h1>
        <p>AssetTXT Live Operations Console</p>
        <div className="status-banner" aria-live="polite">
          <p className="status-state">{banner}</p>
          {under && <p>{under}</p>}
        </div>
      </header>
      <p className="status-band num"><span>Live</span><span>{vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'}</span><span>Updated {timeSec(now)}</span></p>

      <main className="status-main">
        <section>
          <Eyebrow tag="CORE-03">Vehicles</Eyebrow>
          {vehicles.length === 0 ? <p className="card muted" data-tour="status-alarm">No vehicles yet</p> : (
            <ul className="status-grid" data-tour={alarmShown ? undefined : 'status-alarm'}>
              {sorted.map((x, i) => <Card key={x.id} x={x} alarms={open.filter((a) => a.vehicleId === x.id)} now={now} tour={alarmShown && i === 0} />)}
            </ul>
          )}
        </section>

        <section>
          <Eyebrow>Happening now</Eyebrow>
          {open.length === 0 ? <p className="status-quiet muted">No active alarms.</p> : (
            <ul>{open.map((a) => <li key={a.id} className="status-now"><span className="muted num">{timeSec(a.at)}</span><strong>{a.vehicleName}: {alertType(a.key).text}</strong></li>)}</ul>
          )}
        </section>

        <section>
          <Eyebrow>Alert history</Eyebrow>
          {lines.length === 0 ? <p className="card muted">No alerts yet.</p> : (
            <ul className="status-history">
              {lines.map((l) => <li key={`${l.alertId ?? l.name}-${l.at}`}><strong>{l.name}</strong><span className="muted num">{dateTime(l.at)}</span><p>{l.text}</p></li>)}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

function Card({ x, alarms, now, tour }: { x: Vehicle; alarms: Alert[]; now: number; tour: boolean }) {
  const h = health(x, now);
  const silent = h === 'offline' || h === 'stale';
  const good = h === 'parked' ? '' : 'status-good';
  /** An open alarm wins; otherwise never show a reading we cannot vouch for. */
  const row = (key: RowKey, label: string, value: string, tone = good) => {
    const a = alarms.find((y) => ROW_FOR[y.key] === key);
    const unknown = silent || (key === 'heat' && !!x.sensorFault);
    const [text, cls] = a ? [ALARM_VALUE[a.key], 'status-bad'] : h === 'parked' ? ['Not reporting', ''] : unknown ? ['Unknown', 'status-unsure'] : [value, tone];
    return <div><dt>{label}</dt><dd className={cls}>{text}</dd></div>;
  };
  return (
    <li className={`status-card${alarms.length ? ' status-alarmed' : ''}`} data-tour={tour ? 'status-alarm' : undefined}>
      {alarms.map((a) => <p key={a.id} className="status-bar">{BAR[a.key]}</p>)}
      <div className="status-name"><h3>{x.name}</h3><HealthPill value={h} /></div>
      {alarms.map((a) => (
        <p key={a.id} className="status-ack">
          {a.ackAt !== undefined ? <>Acknowledged by {a.ackBy} at {timeSec(a.ackAt)} <P1 id="CORE-07" /></> : 'Nobody has responded yet'}
        </p>
      ))}
      {h === 'parked' && <p className="status-off muted">Off duty until {x.offDutyUntil}</p>}
      <dl>
        {row('heat', 'High heat / fire', 'Normal')}
        {row('suppression', 'Fire suppression', 'Clear')}
        {row('panic', 'Driver panic button', 'Not pressed')}
        {row('power', 'Vehicle power', `${x.volts.toFixed(1)}V`)}
        {row('battery', 'Backup battery', `${x.backup}%`)}
        {row('movement', 'Movement', x.moving ? 'Moving' : 'Parked', '')}
        <div><dt>Location</dt><dd><a href={`https://maps.google.com/?q=${x.at.replace(' ', '')}`} target="_blank" rel="noreferrer" aria-label={`${x.at}, map for ${x.name}, opens in a new tab`}>{x.at}</a></dd></div>
        <div><dt>Last check-in</dt><dd className={silent ? 'status-unsure' : ''}>{dateTime(lastCheckIn(x, now))}</dd></div>
      </dl>
    </li>
  );
}
