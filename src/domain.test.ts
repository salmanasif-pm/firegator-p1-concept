import { describe, expect, it } from 'vitest';
import { FLEET, MIN, PEOPLE, SEC, START, customerScan, deliveries, health, history, isEmail, lastCheckIn, newVehicle, stage, timeline, type Alert } from './domain';

const alert = (over: Partial<Alert> = {}): Alert => ({ id: 'x', vehicleId: 'bus-21', vehicleName: 'Bus 21', key: 'heat', at: START, place: 'here', people: PEOPLE, ...over });
const titles = (a: Alert, now: number) => timeline(a, now).map((e) => e.title).join('|');
const byId = (id: string) => FLEET.find((x) => x.id === id)!;

describe('vehicle health', () => {
  it('separates online, late, offline, sensor fault and planned time off', () => {
    expect(['bus-21', 'bus-23', 'bus-17', 'bus-08', 'bus-05'].map((id) => health(byId(id), START))).toEqual(['online', 'stale', 'offline', 'fault', 'parked']);
  });
  it('turns a late unit offline as time passes and never flags planned time off', () => {
    expect(health(byId('bus-23'), START + 40 * MIN)).toBe('offline');
    expect(health(byId('bus-05'), START + 90 * MIN)).toBe('parked');
  });
  it('ignition off is not a problem', () => expect(health(byId('bus-14'), START)).toBe('online'));
  it('a new unit is online and its first check-in is the moment it was activated', () => {
    const now = START + 17 * SEC;
    const x = newVehicle('Bus 30', 'School bus', now);
    expect([health(x, now), lastCheckIn(x, now)]).toEqual(['online', now]);
  });
});

describe('alert lifecycle', () => {
  it('delivery alone is not an acknowledgement', () => {
    expect(titles(alert(), START + 30 * SEC)).toContain('Text delivered to Dana');
    expect(stage(alert(), START + 30 * SEC)).toBe('waiting');
  });
  it('escalates after two minutes with no response', () => {
    expect(stage(alert(), START + 2 * MIN)).toBe('escalated');
    expect(titles(alert(), START + 2 * MIN + 10 * SEC)).toContain('Text delivered to Marcus');
  });
  it('an early acknowledgement stops the escalation for good', () => {
    const a = alert({ ackAt: START + 40 * SEC, ackBy: 'Dana Whitfield' });
    expect(titles(a, START + 10 * MIN)).not.toContain('Escalated');
    expect(stage(a, START + 10 * MIN)).toBe('acknowledged');
  });
  it('retries a failed text', () => {
    const at = (s: number) => deliveries(alert(), START + s * SEC).find((d) => d.person.id === 'priya')!.status;
    expect([at(3), at(10), at(30)]).toEqual(['Sent', 'Retrying', 'Delivered']);
  });
  it('never texts someone who replied STOP, but still emails them', () => {
    const luis = deliveries(alert(), START + MIN).filter((d) => d.person.id === 'luis');
    expect(luis.map((d) => `${d.channel}:${d.status}`).sort()).toEqual(['Email:Delivered', 'Text:Not sent']);
  });
  it('says so when no second contact exists', () => expect(titles(alert({ people: PEOPLE.filter((p) => p.level === 1) }), START + 3 * MIN)).toContain('No second contact is set'));
  it('keeps time order', () => { const e = timeline(alert(), START + 5 * MIN).map((x) => x.at); expect(e).toEqual([...e].sort((a, b) => a - b)); });
});

describe('unit code', () => {
  it('works once, only after shipping', () => {
    expect([customerScan('made', false), customerScan('tested', false), customerScan('shipped', false), customerScan('shipped', true), customerScan('active', false)]).toEqual(['not-ready', 'not-ready', 'ok', 'expired', 'used']);
  });
});

it('history lists offline units, newest first', () => {
  const h = history([], FLEET, START);
  expect(h.map((x) => x.name)).toEqual(['Bus 17']);
});
it('checks email shape', () => { expect(isEmail('a@b.co')).toBe(true); expect(isEmail('a@b')).toBe(false); });
