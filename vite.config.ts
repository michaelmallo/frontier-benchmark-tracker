import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

function dataDirectoryPlugin(): Plugin {
  const dataRoot = path.resolve(__dirname, 'data');

  return {
    name: 'frontier-benchmark-data',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const filePath = path.resolve(dataRoot, '.' + reqPath);
        if (!filePath.startsWith(dataRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          next();
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const contentType =
          ext === '.csv'
            ? 'text/csv; charset=utf-8'
            : ext === '.json'
              ? 'application/json; charset=utf-8'
              : 'application/octet-stream';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(filePath).pipe(res);
      });

      server.middlewares.use('/api/refresh', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        const scriptPath = path.resolve(__dirname, 'scripts', 'fetch-benchmarks.mjs');
        execFile(process.execPath, [scriptPath], { cwd: __dirname, timeout: 120_000 }, (err, stdout, stderr) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          if (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ ok: false, error: err.message, stderr }));
            return;
          }
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, output: stdout }));
        });
      });
    },
    writeBundle(options) {
      const outDir = options.dir || path.resolve(__dirname, 'dist');
      const targetDataDir = path.resolve(outDir, 'data');
      fs.cpSync(dataRoot, targetDataDir, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), dataDirectoryPlugin()],
  base: './',
});
