import { renderToString } from 'react-dom/server';
import { App } from './App.tsx';

/** Used once, while building, to put the text of the site into the page itself. */
export const render = () => renderToString(<App />);
