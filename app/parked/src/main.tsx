import { createRoot } from 'react-dom/client';
import '@fontsource-variable/national-park';
import '@fontsource-variable/atkinson-hyperlegible-next';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles.css';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(<App />);
