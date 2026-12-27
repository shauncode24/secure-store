import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerServiceWorker } from './pwa/updates.ts';
import { startTheme } from './state/theme.ts';
import './styles/colors.css';
import './styles/global.css';
import { App } from './ui/App.tsx';

startTheme();
registerServiceWorker();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
