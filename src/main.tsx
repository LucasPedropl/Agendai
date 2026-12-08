import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { GoogleOAuthProvider } from '@react-oauth/google';

/**
 * Client ID do Google usado pela API (Google:ClientId do appsettings) para validar o idToken.
 * É público por natureza; a variável de ambiente só serve para trocar em outro ambiente.
 * Antes o padrão era 'mock_google_id' e o login com Google não funcionava em produção.
 */
const GOOGLE_CLIENT_ID_PADRAO = '667946770552-n58a3dstqfpd49tm63of8jhikhfdaq15.apps.googleusercontent.com';

createRoot(document.getElementById('root')!).render(
  <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID_PADRAO}>
    <StrictMode>
      <App />
    </StrictMode>
  </GoogleOAuthProvider>,
);
