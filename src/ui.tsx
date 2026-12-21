// Shared pieces in AssetTXT's current look.
import { createContext, useContext, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import { HEALTH_LABEL, STAGE_LABEL, type AlertStage, type Health } from './domain';

export const TagsContext = createContext(true);
/** Marks what Phase 1 adds. The id is the line in the Roadmap & Estimate. Hidden with the presenter's P1 tags switch. */
export const P1 = ({ id }: { id: string }) => (useContext(TagsContext) ? <span className="p1-tag">New in P1<b>{id}</b></span> : null);

export const HealthPill = ({ value }: { value: Health }) => <span className={`pill h-${value}`}>{HEALTH_LABEL[value]}</span>;
export const StagePill = ({ value }: { value: AlertStage }) => <span className={`pill s-${value}`}>{STAGE_LABEL[value]}</span>;

export const Eyebrow = ({ children, tag }: { children: ReactNode; tag?: string }) => <h2 className="eyebrow">{children}{tag && <P1 id={tag} />}</h2>;

export const Phone = ({ children, label }: { children: ReactNode; label: string }) => (
  <div className="phone" role="group" aria-label={label}><div className="phone-notch" /><div className="phone-screen">{children}</div></div>
);

export function Field({ label, value, onChange, type = 'text', error, help, name, placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; error?: string; help?: string; name: string; placeholder?: string }) {
  const note = error ?? help;
  return (
    <div className={`field${error ? ' bad' : ''}`}>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} value={value} placeholder={placeholder} autoComplete="off" aria-invalid={!!error} aria-describedby={note ? `${name}-note` : undefined} onChange={(e) => onChange(e.target.value)} />
      {note && <p id={`${name}-note`} className={error ? 'error' : 'help'}>{note}</p>}
    </div>
  );
}

/** A real, scannable code. It holds plain text, not a working link. */
export function Qr({ text = 'AssetTXT P1 concept. Sample code, not a real unit.' }: { text?: string }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return <svg className="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="Sample unit code" shapeRendering="crispEdges"><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={d} fill="#2a2a2a" /></svg>;
}
