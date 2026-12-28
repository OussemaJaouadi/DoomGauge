import { createRoot } from 'react-dom/client';

import '../../ui/styles/app.css';
import { PopupApp } from '../../ui/PopupApp';
import { applyTheme, readTheme } from '../../ui/theme';

// Theme first, so the first paint already has the right colours.
applyTheme(readTheme());
createRoot(document.getElementById('root')!).render(<PopupApp />);
