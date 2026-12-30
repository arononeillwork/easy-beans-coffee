import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { fetchTextWithin, timedCachedJson, UpstreamStatusError } from '@/server/timedFetch';
import { agentFeed } from '@/server/businessAgent/feed';

/**
 * No page may wait on someone else's server for longer than its timeout
 * (src/server/timedFetch.ts). On 22 December 2026 the Business Agent's
 * database stopped answering and pages across the site hung until Vercel
 * killed them at 300 seconds: Next takes the abort signal off a cached fetch
 * while it refreshes a stale answer, so the 4-second limit never applied.
 *
 * These run against a real server that misbehaves the way a stuck upstream
 * does: it takes the connection and never answers, or sends the headers and
 * half a body and stops. And the last test reads the source, so the pattern
 * that caused it can't come back unnoticed.
 */

let server: http.Server;
let base = '';
let open = 0;

before(async () => {
  server = http.createServer((req, res) => {
    open += 1;
    res.on('close', () => { open -= 1; });
    if (req.url === '/ok') { res.setHeader('content-type', 'application/json'); res.end('{"version":1,"n":7}'); return; }
    if (req.url === '/gone') { res.statusCode = 404; res.end('{}'); return; }
    if (req.url === '/down') { res.statusCode = 503; res.end('{}'); return; }
    if (req.url === '/half') { res.writeHead(200, { 'content-type': 'application/json' }); res.write('{"version":1,'); return; }
    // /silent: the connection is taken and nothing is ever said.
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

/** How long `run` took to fail, and with what. */
async function failsWithin(run: () => Promise<unknown>): Promise<{ ms: number; error: unknown }> {
  const started = Date.now();
  try {
    await run();
  } catch (error) {
    return { ms: Date.now() - started, error };
  }
  throw new Error('expected it to give up, and it answered');
}

/** The server sees the connection go: nothing is left waiting on it. */
async function nothingLeftOpen() {
  for (let i = 0; i < 50 && open > 0; i += 1) await new Promise((done) => setTimeout(done, 20));
  assert.equal(open, 0, 'a request was left open on the upstream');
}

test('a good answer is read', async () => {
  assert.equal(await fetchTextWithin(`${base}/ok`, 1000), '{"version":1,"n":7}');
  assert.deepEqual(await timedCachedJson(`${base}/ok`, { revalidateSeconds: 60, timeoutMs: 1000 }), { version: 1, n: 7 });
});

test('an upstream that never answers is given up on at the timeout, and the connection let go', async () => {
  const { ms, error } = await failsWithin(() => fetchTextWithin(`${base}/silent`, 300));
  assert.ok(ms >= 250 && ms < 2000, `gave up after ${ms} ms`);
  assert.equal((error as Error).name, 'TimeoutError');
  await nothingLeftOpen();
});

test('an upstream that sends the headers and then stops is given up on too: the limit covers the body', async () => {
  const { ms } = await failsWithin(() => fetchTextWithin(`${base}/half`, 300));
  assert.ok(ms >= 250 && ms < 2000, `gave up after ${ms} ms`);
  await nothingLeftOpen();
});

test('a status that isn’t 200 throws with the status, straight away', async () => {
  const gone = await failsWithin(() => fetchTextWithin(`${base}/gone`, 1000));
  assert.ok(gone.error instanceof UpstreamStatusError);
  assert.equal((gone.error as UpstreamStatusError).status, 404);
  const down = await failsWithin(() => timedCachedJson(`${base}/down`, { revalidateSeconds: 60, timeoutMs: 1000 }));
  assert.equal((down.error as UpstreamStatusError).status, 503);
  await nothingLeftOpen();
});

test('a feed whose agent goes silent serves the last answer within its timeout, and recovers', async () => {
  const realWarn = console.warn;
  console.warn = () => undefined;
  try {
    process.env.TEST_FEED_URL = `${base}/ok`;
    const read = agentFeed<{ n: number }>({
      name: 'test', path: 'test', env: 'TEST_FEED_URL', revalidateSeconds: 60, timeoutMs: 300,
      parse: (raw) => (raw && typeof raw === 'object' && 'n' in raw ? (raw as { n: number }) : null),
    });
    assert.deepEqual(await read(), { version: 1, n: 7 });

    for (const stuck of ['silent', 'half', 'down']) {
      process.env.TEST_FEED_URL = `${base}/${stuck}`;
      const started = Date.now();
      assert.deepEqual(await read(), { version: 1, n: 7 }, `${stuck}: the last answer`);
      assert.ok(Date.now() - started < 2000, `${stuck}: answered in ${Date.now() - started} ms`);
    }
    await nothingLeftOpen();

    process.env.TEST_FEED_URL = `${base}/ok`;
    assert.deepEqual(await read(), { version: 1, n: 7 });
  } finally {
    console.warn = realWarn;
    delete process.env.TEST_FEED_URL;
  }
});

test('a feed never read, its agent silent: nothing, within the timeout, and no throw', async () => {
  const realWarn = console.warn;
  console.warn = () => undefined;
  try {
    process.env.TEST_FEED_URL = `${base}/silent`;
    const read = agentFeed<{ n: number }>({ name: 'test', path: 'test', env: 'TEST_FEED_URL', revalidateSeconds: 60, timeoutMs: 300, parse: () => null });
    const started = Date.now();
    assert.equal(await read(), null);
    assert.ok(Date.now() - started < 2000);
  } finally {
    console.warn = realWarn;
    delete process.env.TEST_FEED_URL;
  }
});

/** Every .ts/.tsx file the server runs: src/server and src/app (client components leave by their 'use client'). */
function serverSources(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) serverSources(full, found);
    else if (/\.tsx?$/.test(entry.name)) found.push(full);
  }
  return found;
}

test('no server code calls fetch without a time limit, or caches one through fetch itself', () => {
  const root = path.resolve(__dirname, '../../src');
  const files = [...serverSources(path.join(root, 'server')), ...serverSources(path.join(root, 'app'))];
  const untimed: string[] = [];
  const cachedByFetch: string[] = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    if (/^\s*['"]use client['"]/m.test(source)) continue;
    const name = path.relative(root, file);
    // Each call to fetch, to its closing bracket (brackets counted, so nested objects and calls are inside).
    for (const match of source.matchAll(/(?<![.\w])fetch\(/g)) {
      let depth = 1;
      let end = match.index + match[0].length;
      while (depth > 0 && end < source.length) {
        if (source[end] === '(') depth += 1;
        else if (source[end] === ')') depth -= 1;
        end += 1;
      }
      const call = source.slice(match.index, end);
      const line = source.slice(0, match.index).split('\n').length;
      // Not the ones in comments.
      if (/^\s*(\*|\/\/|\/\*)/.test(source.split('\n')[line - 1])) continue;
      // `...init` is let through where the function itself sets a signal beside it (checked by the first rule).
      if (!/\bsignal\b/.test(call)) untimed.push(`${name}:${line}`);
      // Next takes the signal off such a fetch when it refreshes a stale answer: timedFetch.ts is the way.
      if (/\bnext\s*:/.test(call) || /\brevalidate\s*:/.test(call)) cachedByFetch.push(`${name}:${line}`);
    }
  }
  assert.deepEqual(untimed, [], 'fetch without a signal (give it AbortSignal.timeout, or use src/server/timedFetch.ts)');
  assert.deepEqual(cachedByFetch, [], 'fetch with next.revalidate loses its timeout when stale: use timedCachedJson (src/server/timedFetch.ts)');
});
