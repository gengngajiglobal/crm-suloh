import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = await new Promise((res) => { const s = createServer().listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const fail = [];
let browser;
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/index.html`)).ok) break; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  const isNet = (t) => /Failed to load resource|net::ERR|ERR_|Failed to fetch/i.test(t);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !isNet(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForSelector('#login:not([hidden])', { timeout: 10000 });
  const title = await page.title();
  if (title !== 'CRM Carian Surau') fail.push(`tajuk salah: ${title}`);
  if (!(await page.locator('#login').isVisible())) fail.push('borang log masuk tidak kelihatan');
  if (!(await page.locator('.login-logo img[src="assets/suloh-logo.png"]').isVisible())) fail.push('logo SuLOh tiada di login');
  // pageerror kerana supabase-js tak dimuat (rangkaian disekat) diabaikan jika berpunca daripadanya
  const real = errors.filter((e) => !/supabase/i.test(e));
  if (real.length) fail.push('ralat console: ' + real.join(' | '));
} catch (e) { fail.push(String(e)); }
finally { if (browser) await browser.close(); server.kill(); }
if (fail.length) { console.error('GAGAL:\n' + fail.join('\n')); process.exit(1); }
console.log('OK');
