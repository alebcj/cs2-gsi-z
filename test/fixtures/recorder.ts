#!/usr/bin/env bun
/**
 * Minimal GSI recorder for fixture capture.
 *
 * Listens on :3000 (override with PORT env), appends every POST body to a
 * timestamped JSONL file under test/fixtures/recordings/. One record per line,
 * shape: { t: epoch_ms, payload: <raw GSI payload> }.
 *
 * Usage:
 *   bun run record
 *   # then point CS2 GSI to http://localhost:3000
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'http';
import { appendFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, 'recordings');
mkdirSync(OUT_DIR, { recursive: true });

const sessionId = new Date().toISOString().replace(/[:.]/g, '-');
const outFile = join(OUT_DIR, `session-${sessionId}.jsonl`);

const PORT = Number(process.env.PORT ?? 3000);

let count = 0;

const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  if (req.method !== 'POST') {
    res.writeHead(405).end();
    return;
  }

  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    try {
      const payload = JSON.parse(body);
      const record = JSON.stringify({ t: Date.now(), payload });
      appendFileSync(outFile, record + '\n');
      count++;
      if (count % 10 === 0) {
        process.stdout.write(`\r[gsi-recorder] captured ${count} updates`);
      }
      res.writeHead(200).end();
    } catch (err) {
      console.error('\n[gsi-recorder] invalid JSON:', err);
      res.writeHead(400).end();
    }
  });
});

server.listen(PORT, () => {
  console.log(`[gsi-recorder] listening on :${PORT}`);
  console.log(`[gsi-recorder] writing to ${outFile}`);
  console.log(`[gsi-recorder] point CS2 GSI to http://localhost:${PORT}`);
  console.log('[gsi-recorder] Ctrl+C to stop.\n');
});

process.on('SIGINT', () => {
  process.stdout.write('\n');
  console.log(`[gsi-recorder] stopped. Captured ${count} updates → ${outFile}`);
  process.exit(0);
});
