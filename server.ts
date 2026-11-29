import express from 'express';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createZipBuffer, generateAndroidApkProjectFiles} from './src/utils/apkKitBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.disable('x-powered-by');

  // Lightweight zero-cache echo endpoint for genuine RTT / jitter measurement
  app.get('/api/ping', (req, res) => {
    const seqRaw = typeof req.query.seq === 'string' ? req.query.seq : '0';
    const seq = Number.parseInt(seqRaw, 10);
    const bytesRaw = typeof req.query.bytes === 'string' ? req.query.bytes : '0';
    const requestedBytes = Math.min(Math.max(Number.parseInt(bytesRaw, 10) || 0, 0), 32768);

    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      'Surrogate-Control': 'no-store',
      'Timing-Allow-Origin': '*',
    });

    const payload = requestedBytes > 0 ? 'p'.repeat(requestedBytes) : undefined;

    res.status(200).json({
      ok: true,
      seq: Number.isFinite(seq) ? seq : 0,
      serverTime: Date.now(),
      bytes: requestedBytes,
      ...(payload ? {payload} : {}),
    });
  });

  // Burst payload endpoint to stress small-packet scheduling and expose bufferbloat
  app.get('/api/burst', (req, res) => {
    const idxRaw = typeof req.query.idx === 'string' ? req.query.idx : '0';
    const idx = Number.parseInt(idxRaw, 10);

    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    });

    res.status(200).json({
      ok: true,
      idx: Number.isFinite(idx) ? idx : 0,
      serverTime: Date.now(),
      chunk: 'x'.repeat(2048),
    });
  });

  // Serves a ready-to-build Android Kotlin/Gradle + GitHub Actions APK project ZIP
  app.get('/api/apk-kit.zip', (req, res) => {
    const requestedUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const fallbackOrigin =
      process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const files = generateAndroidApkProjectFiles(requestedUrl || fallbackOrigin);
    const zipBytes = createZipBuffer(files);

    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="PitchPing-Android-APK-Kit.zip"',
      'Cache-Control': 'no-store',
    });
    res.status(200).send(Buffer.from(zipBytes));
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PitchPing server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PitchPing server:', err);
  process.exit(1);
});
