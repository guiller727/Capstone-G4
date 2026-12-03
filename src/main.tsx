import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/archivo/400.css';
import '@fontsource/archivo/500.css';
import '@fontsource/archivo/600.css';
import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import './index.css';
import App from './App';
import { FeedbackProvider } from './lib/feedback';
import { StoreProvider } from './lib/store';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FeedbackProvider>
      <StoreProvider>
        <App />
      </StoreProvider>
    </FeedbackProvider>
  </StrictMode>,
);
