import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Embedded API middleware for /api/chat
      {
        name: 'api-chat-dev-server',
        configureServer(server) {
          server.middlewares.use('/api/chat', async (req, res, next) => {
            if (req.method !== 'POST') {
              return next();
            }

            try {
              let bodyStr = '';
              req.on('data', (chunk) => {
                bodyStr += chunk;
              });

              req.on('end', async () => {
                try {
                  const body = JSON.parse(bodyStr || '{}');
                  const { handleChatApi } = await server.ssrLoadModule('/src/api/chatHandler.ts');
                  const webResponse = await handleChatApi(body);

                  res.statusCode = webResponse.status;
                  webResponse.headers.forEach((val, key) => {
                    res.setHeader(key, val);
                  });

                  if (webResponse.body) {
                    const reader = webResponse.body.getReader();
                    while (true) {
                      const { done, value } = await reader.read();
                      if (done) {
                        res.end();
                        break;
                      }
                      res.write(value);
                    }
                  } else {
                    res.end();
                  }
                } catch (err: any) {
                  console.error('API middleware error:', err);
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: err?.message || 'Server error' }));
                }
              });
            } catch (err: any) {
              console.error('Request read error:', err);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err?.message || 'Server error' }));
            }
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'motion/react',
        'lucide-react',
        'gsap',
        'gsap/ScrollTrigger',
        'lenis',
        'three',
        '@assistant-ui/react',
        '@assistant-ui/ai-sdk',
        'ai',
      ],
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
