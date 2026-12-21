import { createRoot } from 'react-dom/client';
import './styles.css';
import { StoreProvider } from './store';
import { Demo } from './demo';

createRoot(document.getElementById('root')!).render(<StoreProvider><Demo /></StoreProvider>);
