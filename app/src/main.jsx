import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@shared/styles/vektor.css';
import { ThemeProvider, Root } from '@shared/lib/theme';
import { AuthProvider } from '@shared/lib/auth';
import { ToastProvider } from '@shared/lib/toast';
import ErrorBoundary from '@shared/components/ErrorBoundary';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <Root><ErrorBoundary><App /></ErrorBoundary></Root>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);
