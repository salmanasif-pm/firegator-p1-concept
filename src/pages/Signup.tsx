/* Signup */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { isEmail } from '../domain';
import { useStore } from '../store';
import { Field, P1 } from '../ui';
import './Signup.css';

const STEPS = ['Your details', 'Confirm your email', 'Who gets the alerts'];
const NEXT = [
  ['Set up your account', 'Your details and the people to tell.'],
  ['Scan the code on each unit', 'Name the vehicle and it goes live.'],
  ['Alerts go live', 'The people you chose are told when a unit triggers an event.'],
];
type Errors = Partial<Record<'name' | 'org' | 'email' | 'phone' | 'sName' | 'sPhone' | 'sEmail', string>>;

const emailError = (v: string) => (!v.trim() ? 'Enter a work email.' : !isEmail(v) ? 'Enter an email like name@district.org.' : undefined);

/** The presenter's Reset can be pressed while already on this page. The clock going back is how to tell. */
export default function Signup() {
  const { now } = useStore().state;
  const last = useRef(now);
  const run = useRef(0);
  if (now < last.current) run.current += 1;
  last.current = now;
  return <SignupSteps key={run.current} />;
}

function SignupSteps() {
  const store = useStore();
  const [step, setStep] = useState(0); // 3 = done
  const [form, setForm] = useState({ name: 'Dana Whitfield', org: 'Demo School District', email: 'dana@demo-district.example', phone: '(555) 010-0142', sName: 'Marcus Lee', sPhone: '(555) 010-0188', sEmail: 'marcus@demo-district.example' });
  const [consent, setConsent] = useState(false);
  const [skip, setSkip] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [resent, setResent] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);

  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);

  const field = (key: keyof typeof form, label: string, type = 'text', help?: string) => (
    <Field name={`signup-${key}`} label={label} type={type} help={help} value={form[key]} error={errors[key]}
      onChange={(v) => { setForm({ ...form, [key]: v }); setErrors({ ...errors, [key]: undefined }); }} />
  );
  const goTo = (n: number) => { setErrors({}); setResent(0); setStep(n); };
  /** Shows the errors and returns true when there are none. */
  const check = (found: Errors) => {
    setErrors(found);
    const first = Object.entries(found).find(([, message]) => message);
    if (first) document.getElementById(`signup-${first[0]}`)?.focus();
    return !first;
  };

  const submitDetails = (e: FormEvent) => {
    e.preventDefault();
    const taken = form.email.trim().toLowerCase() === 'taken@demo-district.example';
    if (check({
      name: form.name.trim() ? undefined : 'Enter your name.',
      org: form.org.trim() ? undefined : 'Enter your organization.',
      email: taken ? 'This email already has an account. Sign in instead.' : emailError(form.email),
      phone: form.phone.trim() ? undefined : 'Enter a mobile number.',
    })) goTo(1);
  };
  const finish = (e: FormEvent) => {
    e.preventDefault();
    if (!skip && !check({
      sName: form.sName.trim() ? undefined : 'Enter a name, or skip for now.',
      sPhone: form.sPhone.trim() ? undefined : 'Enter a mobile number, or skip for now.',
      sEmail: emailError(form.sEmail),
    })) return;
    store.signUp({
      name: form.name.trim(), org: form.org.trim(), email: form.email.trim(), phone: form.phone.trim(), textConsent: consent,
      second: skip ? undefined : { name: form.sName.trim(), phone: form.sPhone.trim(), email: form.sEmail.trim() },
    });
    goTo(3);
  };

  return (
    <>
      <header className="topbar"><div className="in">
        <a className="wordmark" href="#/signup">AssetTXT<small>by FireGator</small></a>
        <span className="push signup-bar-note">Set up your account</span>
      </div></header>
      <main className="page signup">
        {step < 3 ? (
          <>
            <p className="signup-kicker">Get started</p>
            <h1 className="page-title">Set up your fleet <P1 id="CORE-08" /></h1>
            <ol className="signup-steps" aria-label="Setup steps">
              {STEPS.map((label, i) => (
                <li key={label} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}>
                  <b>{label}</b>
                  <span>Step {i + 1}: {i < step ? 'done' : i === step ? 'current' : 'to do'}</span>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        <div className="signup-cols">
          <div className="card signup-card" data-tour="signup">
            {step === 0 && (
              <form className="stack" noValidate onSubmit={submitDetails}>
                <h2 ref={heading} tabIndex={-1}>Your details</h2>
                {field('name', 'Your name')}
                {field('org', 'Organization')}
                {field('email', 'Work email', 'email', 'We send a link here to confirm it is yours.')}
                {field('phone', 'Mobile number', 'tel')}
                <button className="btn primary" type="submit">Continue</button>
              </form>
            )}

            {step === 1 && (
              <div className="stack">
                <h2 ref={heading} tabIndex={-1}>Confirm your email</h2>
                <p>We sent a link to <strong>{form.email.trim()}</strong>. Open it to confirm the address is yours.</p>
                <div className="row">
                  <button className="btn primary" onClick={() => goTo(2)}>I opened the link</button>
                  <button className="btn" onClick={() => goTo(0)}>Back</button>
                  <button className="link signup-link" onClick={() => setResent(resent + 1)}>Send again</button>
                </div>
                <div aria-live="polite">{resent > 0 && <p className="note good">Sent again to {form.email.trim()}.</p>}</div>
              </div>
            )}

            {step === 2 && (
              <form className="stack" noValidate onSubmit={finish}>
                <h2 ref={heading} tabIndex={-1}>Who gets the alerts <P1 id="CORE-11" /></h2>
                <section className="signup-person">
                  <h3>Told first</h3>
                  <p><strong>{form.name}</strong></p>
                  <p className="muted small signup-wrap">{form.phone} · {form.email}</p>
                </section>
                <div className="signup-consent">
                  <label className="check">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-describedby="signup-consent-text signup-consent-help" />
                    <strong>Text me AssetTXT alerts.</strong>
                  </label>
                  <p id="signup-consent-text">I agree to receive recurring automated texts from AssetTXT at {form.phone} when a tracked asset triggers an event. Message frequency varies. Message and data rates may apply. Reply HELP for help and STOP to cancel. See the <a href="https://assettxt.app/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</a> and <a href="https://assettxt.app/terms" target="_blank" rel="noreferrer">Terms</a>.</p>
                  <p id="signup-consent-help" className="muted">Leave this off to get email only.</p>
                </div>

                <section className="signup-second">
                  <h3>Told next if nobody responds</h3>
                  {skip ? (
                    <div className="row">
                      <p className="muted">No second contact yet. You can add one later.</p>
                      <button type="button" className="link signup-link" onClick={() => setSkip(false)}>Add a second contact</button>
                    </div>
                  ) : (
                    <div className="stack">
                      {field('sName', 'Name')}
                      <div className="signup-pair">
                        {field('sPhone', 'Mobile number', 'tel')}
                        {field('sEmail', 'Email', 'email')}
                      </div>
                      <p className="muted small">They get their own text asking them to agree.</p>
                      <button type="button" className="link signup-link" onClick={() => { setSkip(true); setErrors({}); }}>Skip for now</button>
                    </div>
                  )}
                </section>
                <div className="row">
                  <button className="btn primary" type="submit">Finish setup</button>
                  <button className="btn" type="button" onClick={() => goTo(1)}>Back</button>
                </div>
              </form>
            )}

            {step === 3 && (
              <div className="stack">
                <h1 ref={heading} tabIndex={-1} className="page-title">Your account is ready</h1>
                <dl className="signup-summary">
                  <div><dt>Organization</dt><dd>{form.org}</dd></div>
                  <div><dt>Told first</dt><dd>{form.name}<span>{consent ? 'Text and email' : 'Email only'}</span></dd></div>
                  <div><dt>Told next</dt><dd>{skip ? 'Not set yet' : form.sName}{!skip && <span>Asked by text to agree</span>}</dd></div>
                </dl>
                <div className="row">
                  <a className="btn primary signup-go" href="#/activate">Activate your first unit</a>
                  <a className="btn signup-go" href="#/vehicles">Go to vehicles</a>
                </div>
              </div>
            )}
          </div>

          <aside className="card signup-next" aria-labelledby="signup-next-title">
            <h2 id="signup-next-title">What happens next</h2>
            <ol>
              {NEXT.map(([title, text], i) => (
                <li key={title}><i aria-hidden="true">{i + 1}</i><div><b>{title}</b><p>{text}</p></div></li>
              ))}
            </ol>
          </aside>
        </div>
      </main>
    </>
  );
}
