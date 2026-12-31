#!/usr/bin/env node
/**
 * MCP smoke test — spawns the built stdio server and exercises core tools.
 * Runs in CI after `npm run build`.
 */
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverPath = path.join(root, 'dist', 'mcp', 'server.js');
const child = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'pipe'] });

let buffer = '';
const pending = new Map();
let nextId = 1;
child.stdout.setEncoding('utf8');
child.stderr.setEncoding('utf8');
child.stderr.on('data', (chunk) => { process.stderr.write(`[mcp-server] ${chunk}`); });
child.on('exit', (code, signal) => {
  for (const [, p] of pending) p.reject(new Error(`MCP server exited (code=${code}, signal=${signal})`));
  pending.clear();
});
child.stdout.on('data', (chunk) => {
  buffer += chunk;
  let idx;
  while ((idx = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      }
    } catch { /* ignore non-JSON lines */ }
  }
});

function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`MCP RPC "${method}" timed out`));
    }, 15000);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (err) => { clearTimeout(timer); reject(err); },
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

try {
  await rpc('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'mcp-smoke', version: '1.0.0' },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');
  const list = await rpc('tools/list');
  const names = list.tools.map(t => t.name);
  assert(names.length >= 14, `Expected >= 14 MCP tools, got ${names.length}`);
  for (const required of ['validate_syntax', 'format_perchance', 'diff_perchance', 'generate_perchance', 'scrape_generator']) {
    assert(names.includes(required), `Missing MCP tool: ${required}`);
  }

  const validCode = 'output\n  [greeting], traveller!\ngreeting\n  Hello^2\n  Greetings\n';
  const badCode = 'output\n  [unclosed\n';
  const vGood = JSON.parse((await rpc('tools/call', { name: 'validate_syntax', arguments: { code: validCode } })).content[0].text);
  assert(vGood.valid === true, 'validate_syntax rejected a valid generator');
  const vBad = JSON.parse((await rpc('tools/call', { name: 'validate_syntax', arguments: { code: badCode } })).content[0].text);
  assert(vBad.valid === false && vBad.errors.some(e => e.code === 'E001'), 'validate_syntax missed E001');

  const fmt = JSON.parse((await rpc('tools/call', { name: 'format_perchance', arguments: { code: 'output\n    hi  \n' } })).content[0].text);
  assert(fmt.code === 'output\n  hi\n' && fmt.changed === true, 'format_perchance returned unexpected output');

  const diff = JSON.parse((await rpc('tools/call', { name: 'diff_perchance', arguments: { before: validCode, after: validCode + '\nextra\n  one\n' } })).content[0].text);
  assert(diff.addedLists.includes('extra'), 'diff_perchance missed added list');

  console.log(`✅ MCP smoke passed: ${names.length} tools, validate/format/diff OK`);
} finally {
  child.kill();
}
