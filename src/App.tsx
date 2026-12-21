import type { ReactNode } from 'react';
import { isOpen } from './domain';
import { useStore } from './store';
import { useRoute } from './router';
import Signup from './pages/Signup';
import Activate from './pages/Activate';
import Vehicles from './pages/Vehicles';
import VehicleDetail from './pages/VehicleDetail';
import Alerts from './pages/Alerts';
import AlertDetail from './pages/AlertDetail';
import Status from './pages/Status';

function Shell({ on, children }: { on: 'vehicles' | 'alerts'; children: ReactNode }) {
  const { state } = useStore();
  const open = state.alerts.filter(isOpen).length;
  return (
    <>
      <header className="topbar"><div className="in">
        <a className="wordmark" href="#/vehicles">AssetTXT<small>by FireGator</small></a>
        <nav aria-label="Main">
          <a href="#/vehicles" aria-current={on === 'vehicles' ? 'page' : undefined}>Vehicles</a>
          <a href="#/alerts" aria-current={on === 'alerts' ? 'page' : undefined}>Alerts{open > 0 && <span className="count">{open}</span>}</a>
          <a href="#/status">Live status</a>
        </nav>
        <span className="org push">{state.org}</span>
      </div></header>
      {children}
    </>
  );
}

export function Screen() {
  const [, area, id] = useRoute().split('/');
  if (area === 'signup') return <Signup />;
  if (area === 'activate') return <Activate test={id === 'test'} />;
  if (area === 'status') return <Status />;
  if (area === 'alerts') return <Shell on="alerts">{id ? <AlertDetail id={id} /> : <Alerts />}</Shell>;
  return <Shell on="vehicles">{id ? <VehicleDetail id={id} /> : <Vehicles />}</Shell>;
}
