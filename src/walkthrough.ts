// The guided story, as data. `prepare` puts the demo in the right state, so any step works after Reset or a jump.
import type { Store } from './store';
import { MIN, SEC, didEscalate, escalatesAt, isOpen, type Alert } from './domain';

export interface Step { title: string; say: string; route: (s: Store) => string; target: string; panel?: 'left'; prepare?: (s: Store) => void; action?: { label: string; run: (s: Store) => void } }

const live = (s: Store): Alert | undefined => s.get().alerts.find((a) => a.vehicleId === 'bus-21' && a.key === 'heat');
const signedUp = (s: Store) => { if (!s.get().firstDay && s.get().unit.stage !== 'active') s.signUp({ name: 'Dana Whitfield', org: 'Demo School District', email: 'dana@demo-district.example', phone: '(555) 010-0142', textConsent: true, second: { name: 'Marcus Lee', phone: '(555) 010-0188', email: 'marcus@demo-district.example' } }); };
const shipped = (s: Store) => { signedUp(s); const u = s.get().unit; if (u.expired) s.setExpired(false); if (u.stage === 'made') s.testPassed(); if (s.get().unit.stage === 'tested') s.ship(); };
const activated = (s: Store) => { shipped(s); if (s.get().unit.stage === 'shipped') s.activate('Bus 30', 'School bus'); };
const fleet = (s: Store) => { activated(s); s.loadFleet(); };
const alarmed = (s: Store): Alert => { fleet(s); const found = live(s); if (found) return found; if (s.get().vehicles.find((v) => v.id === 'bus-21')?.off.includes('heat')) s.toggleAlert('bus-21', 'heat'); s.trigger('bus-21', 'heat'); return live(s)!; };
const escalated = (s: Store): Alert => { const a = alarmed(s); if (a.ackAt === undefined && !didEscalate(a, s.get().now)) s.skip(escalatesAt(a) - s.get().now + 6 * SEC); return live(s)!; };
const acknowledged = (s: Store): Alert => { const a = escalated(s); if (a.ackAt === undefined) { s.skip(20 * SEC); s.acknowledge(a.id, 'Marcus Lee'); } return live(s)!; };
const closed = (s: Store) => { const a = acknowledged(s); if (isOpen(a)) { s.skip(6 * MIN); s.close(a.id, 'Coolant leak found. Bus pulled from service.'); } };
const alertRoute = (s: Store) => `/alerts/${live(s)?.id ?? ''}`;

export const STEPS: Step[] = [
  { title: 'The customer signs up on their own', say: 'Today this is a request form, and your team sets the account up by hand. In Phase 1 the customer does it, including who gets the texts and their consent.', route: () => '/signup', target: 'signup' },
  { title: 'FireGator tests the unit before it ships', say: 'Your team scans the code in Pre-Shipment Test Mode. It proves the unit works and leaves the customer’s one-time activation untouched.', route: () => '/activate/test', target: 'activate-phone', panel: 'left', prepare: signedUp },
  { title: 'The customer scans the same code', say: 'They name the vehicle and the unit goes live. A used, expired or unshipped code is refused and recorded.', route: () => '/activate', target: 'activate-phone', panel: 'left', prepare: shipped },
  { title: 'One list, honest status', say: 'This is your current vehicle list with a status added. A parked bus or a holiday break is not reported as offline, and a broken sensor never shows as normal.', route: () => '/vehicles', target: 'vehicle-table', prepare: fleet },
  { title: 'Alerts and people for each vehicle', say: 'Your alert cards stay the same. Phase 1 adds who is told first, who is told next, and proof that each person agreed to texts.', route: () => '/vehicles/bus-21', target: 'recipients', panel: 'left', prepare: fleet },
  { title: 'High heat on Bus 21', say: 'Press the button to trip the heat sensor. Texts go out within seconds in this demo, and one of them fails and is retried.', route: (s) => (live(s) ? alertRoute(s) : '/vehicles/bus-21'), target: 'vehicle-health', prepare: fleet, action: { label: 'Trip the heat sensor', run: alarmed } },
  { title: 'Delivered is not the same as seen', say: 'Every text shows sent, retried or delivered. The timer keeps running until a person responds. Two minutes is an example; you set the policy.', route: alertRoute, target: 'timeline', prepare: alarmed, action: { label: 'Skip two minutes with no response', run: escalated } },
  { title: 'Nobody answered, so it escalates', say: 'Marcus is the second contact. The text has a link to acknowledge, with no app and no login.', route: alertRoute, target: 'alert-phone', panel: 'left', prepare: escalated, action: { label: 'Marcus taps acknowledge', run: acknowledged } },
  { title: 'Everyone can see who has it', say: 'Your live status page keeps its look. It now shows that someone has responded, so people stop calling each other.', route: () => '/status', target: 'status-alarm', prepare: acknowledged },
  { title: 'The full record is kept', say: 'What happened, who was told, who responded and how long it took. The final layout is confirmed with you after the Week 1 audit.', route: alertRoute, target: 'timeline', prepare: closed },
];
