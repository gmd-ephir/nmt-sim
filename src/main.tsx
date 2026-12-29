/**
 * @fileoverview Коренева точка монтування React-застосунку в DOM-елемент `#root`.
 */

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
