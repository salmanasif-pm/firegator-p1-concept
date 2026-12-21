// Presenter layer: not part of the product. Hide it for a clean screen.
import { useEffect, useState } from 'react';
import './demo.css';
import { Screen } from './App';
import { MIN, isOpen, timeSec } from './domain';
import { go, useRoute } from './router';
import { useStore } from './store';
import { TagsContext } from './ui';
import { STEPS } from './walkthrough';

const SCREENS = [['Sign-up', '/signup'], ['Activate', '/activate'], ['Vehicles', '/vehicles'], ['Vehicle', '/vehicles/bus-21'], ['Alert', '/alerts'], ['Live status', '/status']] as const;

export function Demo() {
  const store = useStore();
  const { state } = store;
  const path = useRoute();
  const [step, setStep] = useState<number | null>(null);
  const [tags, setTags] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [message, setMessage] = useState('');
  const current = step === null ? null : STEPS[step];

  const open = (i: number) => { STEPS[i].prepare?.(store); setStep(i); go(STEPS[i].route(store)); };
  const act = () => { current!.action!.run(store); open(step! + 1); };
  const trip = () => {
    setMessage('');
    if (state.firstDay) store.loadFleet();
    const id = store.trigger('bus-21', 'heat');
    if (id) go(`/alerts/${id}`); else setMessage('Temperature alerts are off for Bus 21. Turn them on first.');
  };
  const reset = () => { store.reset(); setStep(null); setMessage(''); go('/signup'); };

  // Outline the part of the screen the presenter is talking about.
  useEffect(() => {
    if (!current) return;
    let el: Element | null = null;
    const t = setTimeout(() => {
      el = document.querySelector(`[data-tour="${current.target}"]`);
      el?.classList.add('tour-target');
      const top = el?.getBoundingClientRect().top ?? 0;
      if (el && (top < 190 || top > window.innerHeight * 0.55)) window.scrollTo({ top: window.scrollY + top - 210 });
    }, 120);
    return () => { clearTimeout(t); el?.classList.remove('tour-target'); };
  }, [current, path]);

  return (
    <TagsContext.Provider value={tags}>
      {hidden ? <button className="demo-show" onClick={() => setHidden(false)}>Presenter</button> : (
        <div className="demo-bar" role="region" aria-label="Presenter controls">
          <span className="tag">Presenter</span>
          <button className="go" onClick={() => open(0)}>Start the story</button>
          <span className="screens">{SCREENS.map(([label, to]) => <a key={to} href={`#${to}`} aria-current={path === to || (to === '/alerts' && path.startsWith('/alerts')) || (to === '/activate' && path.startsWith('/activate')) ? 'page' : undefined}>{label}</a>)}</span>
          <button onClick={trip}>Trip heat sensor</button>
          <button onClick={() => store.skip(2 * MIN)} disabled={!state.alerts.some(isOpen)}>Skip 2 min</button>
          <button aria-pressed={tags} onClick={() => setTags(!tags)}>P1 tags</button>
          <button onClick={reset}>Reset</button>
          <button onClick={() => { setHidden(true); setStep(null); }}>Hide</button>
          <span className="clock">{timeSec(state.now)}</span>
          {message && <span role="alert">{message}</span>}
        </div>
      )}
      <p className="concept">P1 concept by PureLogics with sample data, not the live AssetTXT service. Final layout confirmed after the Week 1 audit.</p>
      <Screen />
      {current && (
        <aside className={`guide${current.panel === 'left' ? ' left' : ''}`} aria-label="Guided story">
          <div className="top"><span>Step {step! + 1} of {STEPS.length}</span><button className="push" onClick={() => setStep(null)}>Close</button></div>
          <div aria-live="polite"><h2>{current.title}</h2><p>{current.say}</p></div>
          <div className="bar"><i style={{ width: `${((step! + 1) / STEPS.length) * 100}%` }} /></div>
          <div className="btns">
            <button disabled={step === 0} onClick={() => open(step! - 1)}>Back</button>
            {current.action ? <button className="main" onClick={act}>{current.action.label}</button>
              : <button className="main" onClick={() => (step === STEPS.length - 1 ? setStep(null) : open(step! + 1))}>{step === STEPS.length - 1 ? 'Finish' : 'Next'}</button>}
          </div>
        </aside>
      )}
    </TagsContext.Provider>
  );
}
