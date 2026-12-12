import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * En desarrollo, sirve la API (api/_lib/handler.ts) desde el mismo servidor de Vite,
 * así `npm run dev` funciona igual que en Vercel sin instalar nada más.
 */
function localApi(): Plugin {
  return {
    name: 'vipers-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (path !== '/api' && path !== '/api/') return next();
        try {
          const mod = (await server.ssrLoadModule('/api/_lib/handler.ts')) as typeof import('./api/_lib/handler');
          await mod.handle(req, res);
        } catch (error) {
          server.ssrFixStacktrace(error as Error);
          console.error(error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Error en la API local.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Las variables del servidor (DATABASE_URL, AUTH_SECRET, ADMIN_EMAILS) se leen de .env.local.
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['DATABASE_URL', 'POSTGRES_URL', 'AUTH_SECRET', 'ADMIN_EMAILS']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }
  return {
    plugins: [react(), localApi()],
    server: { port: 5173, host: true },
  };
});
