// Shared state for every screen. Kept in sessionStorage so a refresh mid-demo keeps the story; Reset restores the seed.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FLEET, PAST_ALERTS, PEOPLE, SEC, START, alertType, checkInAt, isOpen, newVehicle, type Alert, type AlertKey, type Person, type UnitStage, type Vehicle } from './domain';

export interface UnitEvent { at: number; text: string; bad?: boolean }
export interface State {
  now: number;
  org: string;
  /** true while the customer has just signed up and has no other vehicles yet. */
  firstDay: boolean;
  vehicles: Vehicle[];
  people: Person[];
  alerts: Alert[];
  unit: { stage: UnitStage; expired: boolean; log: UnitEvent[] };
}
const seed = (): State => ({
  now: START, org: 'Demo School District', firstDay: false, vehicles: FLEET, people: PEOPLE, alerts: PAST_ALERTS,
  unit: { stage: 'made', expired: false, log: [{ at: Date.UTC(2026, 11, 14, 10, 2), text: 'One-time code made for unit ending 9130' }] },
});

const KEY = 'firegator-p1-concept-v1';
const load = (): State => { try { const s = sessionStorage.getItem(KEY); return s ? (JSON.parse(s) as State) : seed(); } catch { return seed(); } };

export interface SignupForm { name: string; org: string; email: string; phone: string; textConsent: boolean; second?: { name: string; phone: string; email: string } }

function useStoreValue() {
  const [state, setState] = useState<State>(load);
  const ref = useRef(state);
  /** Updates are applied to the ref first, so several actions can run one after another in the same tick. */
  const change = (fn: (s: State) => State) => { ref.current = fn(ref.current); setState(ref.current); };

  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* works in memory */ } }, [state]);
  useEffect(() => { const t = setInterval(() => change((s) => ({ ...s, now: s.now + SEC })), 1000); return () => clearInterval(t); }, []);

  const actions = useMemo(() => {
    const log = (s: State, text: string, bad?: boolean): State => ({ ...s, unit: { ...s.unit, log: [...s.unit.log, { at: s.now, text, bad }] } });
    const patchAlert = (id: string, p: (a: Alert, s: State) => Partial<Alert>) => change((s) => ({ ...s, alerts: s.alerts.map((a) => (a.id === id ? { ...a, ...p(a, s) } : a)) }));
    return {
      get: () => ref.current,
      reset: () => change(seed),
      skip: (ms: number) => change((s) => ({ ...s, now: s.now + ms })),

      // sign-up -----------------------------------------------------------
      signUp: (form: SignupForm) => change((s) => {
        const people: Person[] = [{ id: 'dana', name: form.name, role: 'Account owner', phone: form.phone, email: form.email, by: form.textConsent ? 'Text and email' : 'Email', level: 1, consent: form.textConsent ? 'agreed' : 'waiting', consentAt: form.textConsent ? s.now : undefined }];
        if (form.second) people.push({ id: 'marcus', name: form.second.name, role: 'Second contact', phone: form.second.phone, email: form.second.email, by: 'Text and email', level: 2, consent: 'waiting' });
        return { ...s, org: form.org, firstDay: true, vehicles: [], alerts: [], people };
      }),
      /** Jumps from day one to a fleet in service. Keeps the new unit if it was activated. */
      loadFleet: () => change((s) => (s.firstDay ? { ...s, firstDay: false, vehicles: [...FLEET, ...s.vehicles], people: PEOPLE.map((p) => (p.id === 'dana' ? { ...p, name: s.people[0].name, email: s.people[0].email } : p)), alerts: PAST_ALERTS } : s)),

      // unit --------------------------------------------------------------
      testPassed: () => change((s) => log({ ...s, unit: { ...s.unit, stage: 'tested' } }, 'Test Mode scan by FireGator: all checks passed. Customer code not used')),
      ship: () => change((s) => log({ ...s, unit: { ...s.unit, stage: 'shipped' } }, 'Marked as shipped')),
      setExpired: (expired: boolean) => change((s) => ({ ...s, unit: { ...s.unit, expired } })),
      rejectScan: (why: string) => change((s) => log(s, why, true)),
      activate: (name: string, type: string) => change((s) => log({ ...s, vehicles: [...s.vehicles.filter((x) => x.id !== 'new-unit'), newVehicle(name, type, s.now)], unit: { ...s.unit, stage: 'active' } }, `Activated by ${s.org} on ${name}`)),

      // vehicles and people -----------------------------------------------
      toggleAlert: (vehicleId: string, key: AlertKey) => change((s) => ({ ...s, vehicles: s.vehicles.map((x) => (x.id === vehicleId ? { ...x, off: x.off.includes(key) ? x.off.filter((k) => k !== key) : [...x.off, key] } : x)) })),
      savePerson: (p: Person) => change((s) => ({ ...s, people: s.people.some((x) => x.id === p.id) ? s.people.map((x) => (x.id === p.id ? p : x)) : [...s.people, p] })),
      removePerson: (id: string) => change((s) => ({ ...s, people: s.people.filter((p) => p.id !== id) })),

      // alerts ------------------------------------------------------------
      /** Returns the alert id, or null when that alert is switched off for the vehicle. */
      trigger: (vehicleId: string, key: AlertKey): string | null => {
        const s = ref.current;
        const x = s.vehicles.find((y) => y.id === vehicleId);
        if (!x || x.off.includes(key)) return null;
        const open = s.alerts.find((a) => a.vehicleId === vehicleId && a.key === key && isOpen(a));
        if (open) return open.id; // a sensor that keeps tripping does not text everyone again
        const id = `a-${1042 + s.alerts.length - PAST_ALERTS.length}`;
        change((st) => ({ ...st, vehicles: st.vehicles.map((y) => (y.id === vehicleId ? { ...y, offset: checkInAt(st.now) } : y)), alerts: [{ id, vehicleId, vehicleName: x.name, key, at: st.now, place: x.at, people: st.people }, ...st.alerts] }));
        return id;
      },
      acknowledge: (id: string, by: string) => patchAlert(id, (a, s) => (a.ackAt === undefined && isOpen(a) ? { ackAt: s.now, ackBy: by } : {})),
      close: (id: string, note: string) => patchAlert(id, (a, s) => (a.ackAt !== undefined && isOpen(a) ? { closedAt: s.now, note } : {})),
    };
  }, []);
  return { state, ...actions };
}
export type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={useStoreValue()}>{children}</Ctx.Provider>;
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('StoreProvider missing'); return s; };
export const alertTitle = (a: Alert) => `${a.vehicleName}: ${alertType(a.key).text}`;
