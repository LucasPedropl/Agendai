import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      proxy: {
        // Logos e imagens que a API serve da pasta wwwroot (ver src/lib/apiAssetUrl.ts).
        '/comercios': {
          target: 'https://agendaai.bixs.com.br',
          changeOrigin: true,
          secure: false,
        },
        '/api': {
          target: 'https://agendaai.bixs.com.br',
          changeOrigin: true,
          secure: false,
        },
        '/Profissionais': {
          target: 'https://agendaai.bixs.com.br',
          changeOrigin: true,
          secure: false,
        },
        '/Config-Estabelecimento': {
          target: 'https://agendaai.bixs.com.br',
          changeOrigin: true,
          secure: false,
        },
        '/Editar-Atendimento': {
          target: 'https://agendaai.bixs.com.br',
          changeOrigin: true,
          secure: false,
        },
        '/Editar': {
          target: 'https://agendaai.bixs.com.br',
          changeOrigin: true,
          secure: false,
        }
      }
    },
  };
});
