// Pure rules and sample data for the P1 concept. No React, no storage, no network.
// Every person, vehicle, phone number and unit here is fictional.

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** The demo always opens at Tue 22 Dec 2026, 1:29 PM, whatever day it is shown. */
export const START = Date.UTC(2026, 11, 22, 13, 29, 0);

// Example policy values. FireGator confirms the real ones in the Week 1 audit.
export const STALE_AFTER = 15 * MIN;
export const OFFLINE_AFTER = 60 * MIN;
export const ESCALATE_AFTER = 2 * MIN;

// ---------------------------------------------------------------- formatting
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o });
const T = f({ hour: 'numeric', minute: '2-digit' });
const TS = f({ hour: 'numeric', minute: '2-digit', second: '2-digit' });
const D = f({ month: 'short', day: 'numeric' });
export const time = (t: number) => T.format(t);
export const timeSec = (t: number) => TS.format(t);
export const dateTime = (t: number) => `${D.format(t)}, ${T.format(t)}`;
export const duration = (ms: number) => {
  const s = Math.max(0, Math.round(ms / SEC));
  if (s < 60) return `${s} sec`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m} min ${s % 60} sec` : `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} hr ${m % 60} min` : `${Math.floor(h / 24)} days ${h % 24} hr`;
};
export const clockLeft = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / SEC));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---------------------------------------------------------------- people
export type Channel = 'Text' | 'Email' | 'Text and email';
export type Consent = 'agreed' | 'waiting' | 'stopped';
export interface Person {
  id: string; name: string; role: string; phone: string; email: string; by: Channel;
  /** 1 = told first. 2 = told only if nobody in level 1 responds. */
  level: 1 | 2;
  consent: Consent; consentAt?: number;
}
export const PEOPLE: Person[] = [
  { id: 'dana', name: 'Dana Whitfield', role: 'Transportation director', phone: '(555) 010-0142', email: 'dana@demo-district.example', by: 'Text and email', level: 1, consent: 'agreed', consentAt: Date.UTC(2026, 10, 9, 9, 12) },
  { id: 'priya', name: 'Priya Shah', role: 'Dispatcher', phone: '(555) 010-0117', email: 'priya@demo-district.example', by: 'Text', level: 1, consent: 'agreed', consentAt: Date.UTC(2026, 10, 9, 9, 20) },
  { id: 'luis', name: 'Luis Ortega', role: 'Night supervisor', phone: '(555) 010-0163', email: 'luis@demo-district.example', by: 'Text and email', level: 1, consent: 'stopped', consentAt: Date.UTC(2026, 11, 3, 18, 5) },
  { id: 'marcus', name: 'Marcus Lee', role: 'Shop manager', phone: '(555) 010-0188', email: 'marcus@demo-district.example', by: 'Text and email', level: 2, consent: 'agreed', consentAt: Date.UTC(2026, 10, 10, 7, 45) },
];
export const canText = (p: Person) => p.by !== 'Email' && p.consent === 'agreed';
export const canEmail = (p: Person) => p.by !== 'Text';

// ---------------------------------------------------------------- alert types (same names as the current product)
export type AlertKey = 'heat' | 'suppression' | 'power' | 'panic' | 'battery' | 'crash' | 'rollover' | 'speed';
export interface AlertType { key: AlertKey; name: string; help: string; wire: string; text: string; critical: boolean }
export const ALERT_TYPES: AlertType[] = [
  { key: 'heat', name: 'Temperature Sensor', help: 'Texts when the 300°F heat sensor trips.', wire: 'Yellow wire', text: 'High heat detected', critical: true },
  { key: 'suppression', name: 'Suppression System', help: 'Texts when the fire suppression system discharges.', wire: 'Light gray wire', text: 'Fire suppression discharged', critical: true },
  { key: 'power', name: 'Power Loss / Theft Alert', help: 'Texts when vehicle power is cut. Turning the ignition off does not count.', wire: 'Red wire', text: 'Vehicle power cut', critical: true },
  { key: 'panic', name: 'Driver Panic Button', help: 'Texts when the driver presses the panic button.', wire: 'Panic button input (DIN2)', text: 'Driver pressed the panic button', critical: true },
  { key: 'battery', name: 'Internal Battery Level', help: 'Texts when the unit’s backup battery runs low.', wire: 'Built in', text: 'Backup battery low', critical: false },
  { key: 'crash', name: 'Crash', help: 'Texts when the unit feels a sudden, hard jolt.', wire: 'Built in', text: 'Possible crash', critical: true },
  { key: 'rollover', name: 'Rollover', help: 'Texts when the vehicle tips past its set angle.', wire: 'Built in', text: 'Possible rollover', critical: true },
  { key: 'speed', name: 'Speed Limit', help: 'Texts when the vehicle goes over the limit you set.', wire: 'Built in', text: 'Over the speed limit', critical: false },
];
export const alertType = (k: AlertKey) => ALERT_TYPES.find((a) => a.key === k)!;

// ---------------------------------------------------------------- vehicles
export type Health = 'online' | 'stale' | 'offline' | 'fault' | 'parked';
export const HEALTH_LABEL: Record<Health, string> = { online: 'Online', stale: 'Late', offline: 'Offline', fault: 'Sensor fault', parked: 'Off duty' };
export interface Vehicle {
  id: string; name: string; type: string; unitEnds: string;
  /** Seconds offset, so live units do not all check in at the same moment. */
  offset: number;
  /** Set when the unit has stopped checking in. */
  silentSince?: number;
  /** Planned time off: silence is expected and raises no alert. */
  offDutyUntil?: string;
  sensorFault?: string;
  ignition: 'On' | 'Off'; volts: number; backup: number; moving: boolean; at: string;
  off: AlertKey[];
}
const v = (id: string, name: string, type: string, unitEnds: string, offset: number, rest: Partial<Vehicle> = {}): Vehicle => ({
  id, name, type, unitEnds, offset, ignition: 'On', volts: 13.8, backup: 100, moving: true, at: '34.1954, -82.1618', off: [], ...rest,
});
export const FLEET: Vehicle[] = [
  v('bus-21', 'Bus 21', 'School bus', '3171', 12, { volts: 13.4, moving: false, at: '34.1889, -82.1733' }),
  v('bus-12', 'Bus 12', 'School bus', '8402', 31),
  v('bus-14', 'Bus 14', 'School bus', '0000', 47, { ignition: 'Off', volts: 12.6, backup: 98, moving: false, at: '34.2041, -82.1502' }),
  v('bus-08', 'Bus 8', 'School bus', '5518', 22, { sensorFault: 'Heat sensor is not reporting. Check the yellow wire.', at: '34.1790, -82.1655' }),
  v('bus-23', 'Bus 23', 'School bus', '6027', 0, { silentSince: START - 22 * MIN, at: '34.2113, -82.1440' }),
  v('bus-17', 'Bus 17', 'School bus', '4493', 0, { silentSince: START - (3 * HOUR + 14 * MIN), moving: false, at: '34.1702, -82.1811' }),
  v('bus-05', 'Bus 5', 'Spare bus', '7736', 0, { silentSince: START - 3 * DAY, offDutyUntil: 'Jan 4', ignition: 'Off', volts: 12.4, moving: false, at: '34.1893, -82.1729' }),
  v('gen-3', 'Generator 3', 'Standby generator', '6342', 55, { ignition: 'Off', volts: 12.9, moving: false, at: '34.1888, -82.1740' }),
];
export const NEW_UNIT_ENDS = '9130';
/** The offset that makes `now` the unit's latest check-in. */
export const checkInAt = (now: number) => (60 - ((now / SEC) % 60)) % 60;
export const newVehicle = (name: string, type: string, now: number): Vehicle => v('new-unit', name, type, NEW_UNIT_ENDS, checkInAt(now), { ignition: 'Off', volts: 12.7, moving: false, at: '34.1890, -82.1736' });

/** Live units check in every minute; a silent unit keeps its last known time. */
export const lastCheckIn = (x: Vehicle, now: number) => x.silentSince ?? now - (((now / SEC + x.offset) % 60) * SEC);

/** Order matters: planned time off is never "offline", and a broken sensor never reads as "normal". */
export function health(x: Vehicle, now: number): Health {
  if (x.offDutyUntil) return 'parked';
  const age = now - lastCheckIn(x, now);
  if (age >= OFFLINE_AFTER) return 'offline';
  if (age >= STALE_AFTER) return 'stale';
  return x.sensorFault ? 'fault' : 'online';
}

// ---------------------------------------------------------------- alerts
export interface Alert {
  id: string; vehicleId: string; vehicleName: string; key: AlertKey; at: number; place: string;
  /** Who was on the list when it fired. Later list changes do not rewrite history. */
  people: Person[];
  ackAt?: number; ackBy?: string;
  closedAt?: number; note?: string;
}
export type AlertStage = 'waiting' | 'escalated' | 'acknowledged' | 'closed';
export const STAGE_LABEL: Record<AlertStage, string> = { waiting: 'Waiting for a response', escalated: 'Escalated', acknowledged: 'Acknowledged', closed: 'Closed' };
export type EventKind = 'alarm' | 'info' | 'sent' | 'delivered' | 'problem' | 'escalated' | 'ack' | 'closed';
export interface AlertEvent { at: number; kind: EventKind; title: string; detail?: string }
export interface Delivery { person: Person; channel: 'Text' | 'Email'; status: 'Queued' | 'Sent' | 'Retrying' | 'Delivered' | 'Not sent'; at?: number; acknowledged: boolean }

export const escalatesAt = (a: Alert) => a.at + ESCALATE_AFTER;
export const didEscalate = (a: Alert, now: number) => now >= escalatesAt(a) && (a.ackAt === undefined || a.ackAt >= escalatesAt(a));
export function stage(a: Alert, now: number): AlertStage {
  if (a.closedAt !== undefined && now >= a.closedAt) return 'closed';
  if (a.ackAt !== undefined && now >= a.ackAt) return 'acknowledged';
  return didEscalate(a, now) ? 'escalated' : 'waiting';
}
export const isOpen = (a: Alert) => a.closedAt === undefined;

interface Send { person: Person; channel: 'Text' | 'Email'; sent: number; failed?: number; delivered: number }
/** One text per level fails once and is retried, so the demo shows the retry path. */
function sends(people: Person[], from: number): Send[] {
  const out: Send[] = [];
  people.forEach((person, i) => {
    if (canText(person)) {
      const retry = person.id === 'priya';
      out.push({ person, channel: 'Text', sent: from + 2 * SEC, failed: retry ? from + 7 * SEC : undefined, delivered: from + (retry ? 24 : 5 + i) * SEC });
    }
    if (canEmail(person)) out.push({ person, channel: 'Email', sent: from + 2 * SEC, delivered: from + (8 + i) * SEC });
  });
  return out;
}
const allSends = (a: Alert, now: number) => [
  ...sends(a.people.filter((p) => p.level === 1), a.at),
  ...(didEscalate(a, now) ? sends(a.people.filter((p) => p.level === 2), escalatesAt(a)) : []),
];

/** The full record up to `now`, oldest first. */
export function timeline(a: Alert, now: number): AlertEvent[] {
  const e: AlertEvent[] = [
    { at: a.at, kind: 'alarm', title: alertType(a.key).text, detail: `${a.vehicleName} reported it at ${a.place}.` },
    { at: a.at + SEC, kind: 'info', title: 'Saved before anything is sent', detail: 'The alert is stored first, so a restart cannot lose it.' },
  ];
  for (const s of allSends(a, now)) {
    const what = s.channel === 'Text' ? 'Text' : 'Email';
    e.push({ at: s.sent, kind: 'sent', title: `${what} sent to ${s.person.name}` });
    if (s.failed) e.push({ at: s.failed, kind: 'problem', title: `${what} to ${s.person.name} did not go through`, detail: 'Trying again automatically.' });
    e.push({ at: s.delivered, kind: 'delivered', title: `${what} delivered to ${s.person.name}`, detail: 'Delivered to the phone or inbox. Nobody has confirmed they saw it yet.' });
  }
  for (const p of a.people.filter((x) => x.level === 1 && x.by !== 'Email' && x.consent !== 'agreed')) {
    e.push({ at: a.at + 2 * SEC, kind: 'info', title: `No text to ${p.name}`, detail: p.consent === 'stopped' ? 'They replied STOP, so texts are blocked.' : 'They have not agreed to texts yet.' });
  }
  if (didEscalate(a, now)) {
    const next = a.people.filter((p) => p.level === 2).map((p) => p.name).join(' and ');
    e.push({ at: escalatesAt(a), kind: 'escalated', title: next ? `No response in ${duration(ESCALATE_AFTER)}. Escalated to ${next}` : `No response in ${duration(ESCALATE_AFTER)}. No second contact is set`, detail: next ? undefined : 'Add a second contact so alerts can escalate.' });
  }
  if (a.ackAt !== undefined) e.push({ at: a.ackAt, kind: 'ack', title: `${a.ackBy} acknowledged`, detail: `${duration(a.ackAt - a.at)} after the alarm. Escalation stopped.` });
  if (a.closedAt !== undefined) e.push({ at: a.closedAt, kind: 'closed', title: 'Alert closed', detail: a.note });
  return e.filter((x) => x.at <= now).sort((x, y) => x.at - y.at);
}

export function deliveries(a: Alert, now: number): Delivery[] {
  const list: Delivery[] = allSends(a, now).map((s) => ({
    person: s.person, channel: s.channel, acknowledged: a.ackBy === s.person.name && a.ackAt !== undefined && a.ackAt <= now,
    status: now >= s.delivered ? 'Delivered' : s.failed && now >= s.failed ? 'Retrying' : now >= s.sent ? 'Sent' : 'Queued',
    at: now >= s.delivered ? s.delivered : now >= s.sent ? s.sent : undefined,
  }));
  for (const p of a.people) if (p.level === 1 && p.by !== 'Email' && p.consent !== 'agreed') list.push({ person: p, channel: 'Text', status: 'Not sent', acknowledged: false });
  return list;
}

export const PAST_ALERTS: Alert[] = [
  { id: 'a-1041', vehicleId: 'bus-12', vehicleName: 'Bus 12', key: 'panic', at: Date.UTC(2026, 11, 18, 14, 30, 4), place: '34.2008, -82.1571', people: PEOPLE, ackAt: Date.UTC(2026, 11, 18, 14, 30, 45), ackBy: 'Dana Whitfield', closedAt: Date.UTC(2026, 11, 18, 14, 41, 10), note: 'Pressed by accident. Driver confirmed by phone.' },
  { id: 'a-1038', vehicleId: 'bus-14', vehicleName: 'Bus 14', key: 'speed', at: Date.UTC(2026, 11, 16, 11, 30, 12), place: '34.2101, -82.1490', people: PEOPLE, ackAt: Date.UTC(2026, 11, 16, 11, 31, 30), ackBy: 'Priya Shah', closedAt: Date.UTC(2026, 11, 16, 11, 35, 0), note: 'Back under the speed limit.' },
];
export interface HistoryLine { at: number; name: string; text: string; alertId?: string }
export function history(alerts: Alert[], vehicles: Vehicle[], now: number): HistoryLine[] {
  const lines: HistoryLine[] = alerts.map((a) => ({ at: a.at, name: a.vehicleName, text: alertType(a.key).text, alertId: a.id }));
  for (const x of vehicles) if (health(x, now) === 'offline') lines.push({ at: x.silentSince! + OFFLINE_AFTER, name: x.name, text: 'Unit stopped checking in' });
  return lines.sort((a, b) => b.at - a.at);
}

// ---------------------------------------------------------------- unit and its QR code
export type UnitStage = 'made' | 'tested' | 'shipped' | 'active';
export const UNIT_STAGES: { key: UnitStage; label: string }[] = [
  { key: 'made', label: 'Code made' }, { key: 'tested', label: 'Test passed' }, { key: 'shipped', label: 'Shipped' }, { key: 'active', label: 'Active' },
];
export const SELF_TEST = ['Unit powers on', 'Cellular signal', 'GPS location', 'Heat sensor input', 'Suppression input', 'Panic button input', 'Backup battery'];
export type ScanResult = 'ok' | 'not-ready' | 'used' | 'expired';
/** What a customer's scan does. A FireGator test scan never uses up the customer's activation. */
export const customerScan = (s: UnitStage, expired: boolean): ScanResult => (s === 'active' ? 'used' : expired ? 'expired' : s === 'shipped' ? 'ok' : 'not-ready');

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
