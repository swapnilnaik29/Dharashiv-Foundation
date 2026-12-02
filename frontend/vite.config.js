import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const pick = (viteKey, plainKey) =>
    fileEnv[viteKey] || process.env[viteKey] || fileEnv[plainKey] || process.env[plainKey] || '';

  return {
    plugins: [react()],
    server: {
      port: Number(fileEnv.PORT || process.env.PORT || 3000),
      strictPort: false
    },
    define: {
      __APP_ENV__: JSON.stringify({
        SUPABASE_URL: pick('VITE_SUPABASE_URL', 'SUPABASE_URL'),
        SUPABASE_ANON_KEY: pick('VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY'),
        API_BASE_URL: pick('VITE_API_BASE_URL', 'API_BASE_URL')
      })
    }
  };
});
