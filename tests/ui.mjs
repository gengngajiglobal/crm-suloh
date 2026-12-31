// Ujian UI (Playwright) atas tests/harness.html dengan klien Supabase palsu. Cetak OK atau GAGAL (exit 1).
// SHOTS=<dir> node tests/ui.mjs  → simpan tangkapan skrin dashboard & halaman projek ke <dir>.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

// harness.html mesti muat skrip aplikasi yang sama (dan urutan sama) seperti index.html
const appScripts = (html) => [...html.matchAll(/<script src="(?:\.\.\/)?([\w-]+\.js)\?v=/g)].map((m) => m[1]).filter((n) => n !== 'config.js');
const idx = appScripts(readFileSync(join(root, 'index.html'), 'utf8')), har = appScripts(readFileSync(join(root, 'tests/harness.html'), 'utf8'));
check(JSON.stringify(idx) === JSON.stringify(har), `skrip harness (${har}) tidak sama dengan index.html (${idx})`);

const port = await new Promise((res) => { const s = createServer().listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const base = `http://127.0.0.1:${port}/tests/harness.html`;
let browser;
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch (e) {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  await page.route('**/*', (r) => (r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort()));
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/i.test(m.text())) errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  const main = () => page.locator('#main').innerText();
  const nav = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(150); };
  const settle = () => page.waitForTimeout(300);

  await page.goto(base + '#/dashboard');
  await page.waitForSelector('#app:not([hidden]) .kcards', { timeout: 10000 });

  // (1) Dashboard tidak papar surau dibuang (worklist, hari ini, KPI)
  let t = await main();
  check(!t.includes('Masjid Dibuang'), '(1) dashboard memaparkan "Masjid Dibuang"');
  check(!t.includes('Tugasan Masjid Dibuang'), '(1) tugasan surau dibuang muncul di dashboard');
  check(t.includes('Surau Aktif Zul'), '(1) dashboard tidak papar follow-up "Surau Aktif Zul"');
  const kOrgs = await page.locator('.kc.k-black .kc-v').innerText();
  check(kOrgs.trim() === '2', `(1) KPI jumlah surau = ${kOrgs} (jangka 2, surau dibuang dikecualikan)`);
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'ui-dashboard.png'), fullPage: false });
  await nav('#/tasks'); t = await main();
  check(!t.includes('Tugasan Masjid Dibuang'), '(1) Tindakan memaparkan tugasan surau dibuang');
  // (17) Tindakan: tiada Boss; follow-up projek digabung
  check(!/Boss/.test(t), '(17) halaman Tindakan masih ada "Boss"');
  check(t.includes('Surau Aktif Zul') && t.includes('Follow-up Hari ke-7'), '(17) follow-up projek lewat tiada dalam Tindakan: ' + t.slice(0, 300).replace(/\n/g, ' | '));
  check((await page.locator('#main .trow a[href="#/org/org-a"]').count()) > 0, '(17) baris follow-up tiada pautan ke profil');
  await page.click('#main [data-act="new-task"]'); await page.waitForSelector('#modal-root .modal');
  check((await page.locator('#modal-root [name="assignee"]').count()) === 0, '(17) borang tindakan masih ada medan Siapa');
  await page.keyboard.press('Escape');
  await page.fill('#main form[data-form="qtask"] [name="description"]', 'Tindakan Ujian 17'); await page.click('#main form[data-form="qtask"] [type="submit"]'); await page.waitForTimeout(400);
  t = await main();
  check(t.includes('Tindakan Ujian 17'), '(17) tindakan manual baharu tak keluar dalam Hari ini');
  check((await page.locator('#main form[data-form="qtask"] [name="assignee"]').count()) === 0, '(17) borang pantas masih ada medan Siapa');
  await page.evaluate(() => { window.__MOCK.tasks = window.__MOCK.tasks.filter((x) => x.description !== 'Tindakan Ujian 17'); return window.PRM_RELOAD(); });
  await nav('#/calendar'); await page.click('[data-tab="ctab:agenda"]'); t = await main();
  check(!t.includes('Masjid Dibuang'), '(1) Kalendar/agenda memaparkan surau dibuang');
  check(t.includes('Surau Aktif Zul'), '(1) agenda tiada follow-up Surau Aktif Zul');

  // (6) Peti Conteng & Susun dengan AI dibuang sepenuhnya
  check((await page.locator('[data-act="conteng"], [data-go="inbox"]').count()) === 0, '(6) butang / menu Conteng masih ada');
  check(!(await page.evaluate(() => window.__MOCK_CALLS.some((c) => JSON.stringify(c).includes('inbox')))), '(6) jadual inbox masih dibaca');
  await nav('#/inbox'); await settle();
  check((await page.locator('#nav [data-go="dashboard"][aria-current="page"]').count()) === 1, '(6) pautan lama #/inbox tidak kembali ke Dashboard');
  await nav('#/settings'); await page.click('[data-tab="stab:data"]'); t = await main();
  check(!/Susun dengan AI|conteng/i.test(t), '(6) Conteng / AI kelihatan di Tetapan');
  await page.evaluate(() => { location.hash = '#/dashboard'; }); await settle();
  await page.setViewportSize({ width: 390, height: 844 });
  const qb = await page.locator('.quickbar button').evaluateAll((L) => L.map((b) => Math.round(b.getBoundingClientRect().width)));
  check(qb.length === 2 && qb.every((w) => w > 160), '(6) bar telefon tidak dibahagi dua: ' + qb.join(','));
  await page.setViewportSize({ width: 1366, height: 900 });

  // (2) Pipeline + penapis PIC dalaman
  await nav('#/pipeline'); await page.click('[data-tab="ptab:list"]'); await settle();
  t = await main();
  check(t.includes('Surau Firdaus') && t.includes('Surau Aktif Zul'), '(2) senarai projek tanpa penapis tidak lengkap');
  check(!t.includes('Masjid Dibuang'), '(2) pipeline memaparkan surau dibuang');
  await page.selectOption('[data-f="ppic"]', 'Zul'); await settle();
  t = await main();
  check(t.includes('Surau Aktif Zul') && !t.includes('Surau Firdaus'), '(2) penapis PIC Zul (senarai) salah');
  await page.click('[data-tab="ptab:board"]'); await settle(); t = await main();
  check(t.includes('Surau Aktif Zul') && !t.includes('Surau Firdaus'), '(2) penapis PIC Zul (papan) salah');
  check(await page.locator('[data-f="ppic"] option', { hasText: 'Firdaus' }).count() === 1, '(2) pilihan PIC Firdaus tiada');
  await page.selectOption('[data-f="ppic"]', ''); await settle();

  // (3) Halaman projek: badge fasa + WhatsApp bertemplat
  await nav('#/project/p-a'); await settle();
  t = await main();
  check(t.includes('Fasa 2 · Hari ke-7'), '(3) badge "Fasa 2 · Hari ke-7" tiada');
  const waBtn = page.locator('#main a[href^="https://api.whatsapp.com/send?phone="]', { hasText: 'WhatsApp fasa 2' });
  check((await waBtn.count()) === 1, '(3) butang "WhatsApp fasa 2" tiada');
  const waText = async () => { const href = await waBtn.first().getAttribute('href'); return decodeURIComponent(href.split('&text=')[1] || ''); };
  if (await waBtn.count()) {
    check((await waBtn.first().getAttribute('href')).startsWith('https://api.whatsapp.com/send?phone=60123456789&text='), '(3) nombor wa.me salah');
    const msg = await waText();
    check(msg.includes('Ust Ahmad') && msg.includes('Surau Aktif Zul'), '(3) mesej tiada PIC / nama surau');
    check(!msg.includes('{LinkVideo}') && !msg.includes('Video testimoni:'), '(3) baris video kekal tanpa pautan: ' + msg);
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'ui-projek.png'), fullPage: false });
    await page.evaluate(() => { window.__MOCK.app_settings.push({ owner_id: 'u1', link_kk: '', link_video: 'https://v.example/t', link_poster: '' }); return window.PRM_RELOAD(); });
    await settle();
    check((await waText()).includes('Video testimoni: https://v.example/t'), '(3) pautan video tidak dimasukkan bila ada');
  }

  // (4) Log dengan follow-up → fasa 3
  await page.click('#main [data-act="log"]'); await page.waitForSelector('#modal-root .modal');
  const cb = page.locator('#modal-root input[name="as_followup"]');
  check((await cb.count()) === 1 && (await cb.isChecked()), '(4) kotak "Rekod sebagai follow-up" tiada / tidak ditanda');
  check((await page.locator('#modal-root').innerText()).includes('Rekod sebagai follow-up Hari ke-7'), '(4) label follow-up salah');
  await page.fill('#modal-root [name="summary"]', 'WhatsApp fasa 2 dihantar');
  await page.click('#modal-root [type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 5000 }).catch(() => fail.push('(4) modal log tidak tertutup'));
  const pa = await page.evaluate(() => window.__MOCK.projects.find((p) => p.id === 'p-a'));
  check(pa.fasa === 3, `(4) fasa selepas log = ${pa.fasa} (jangka 3)`);
  check(pa.next_action === 'Follow-up Hari ke-14', `(4) next_action = ${pa.next_action}`);
  check(pa.next_followup > new Date().toISOString().slice(0, 10), `(4) next_followup tidak ke hadapan: ${pa.next_followup}`);
  check((await page.locator('#main').innerText()).includes('Fasa 3 · Hari ke-14'), '(4) badge tidak dikemas kini ke fasa 3');

  // (5) Buang / Pulihkan
  await nav('#/org/org-a'); await settle();
  await page.click('#main [data-act="org-archive"]'); await page.waitForSelector('#modal-root .modal');
  await page.selectOption('#modal-root [name="archive_reason"]', 'Nombor tidak sah');
  await page.click('#modal-root [type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 5000 }).catch(() => fail.push('(5) modal buang tidak tertutup'));
  const oa = await page.evaluate(() => window.__MOCK.orgs.find((o) => o.id === 'org-a'));
  check(!!oa.archived_at && oa.archive_reason === 'Nombor tidak sah', '(5) archived_at/archive_reason tidak disimpan');
  check((await main()).includes('Dibuang dari senarai'), '(5) banner dibuang tiada pada halaman surau');
  await nav('#/orgs'); await settle(); t = await main();
  check(!t.includes('Surau Aktif Zul') && t.includes('Surau Firdaus'), '(5) senarai lalai masih papar surau dibuang');
  await page.click('[data-pf="oarch:dibuang"]'); await settle(); t = await main();
  check(t.includes('Surau Aktif Zul') && t.includes('Masjid Dibuang') && !t.includes('Surau Firdaus'), '(5) penapis Dibuang salah');
  await nav('#/dashboard'); await settle();
  check(!(await main()).includes('Surau Aktif Zul'), '(5) surau dibuang masih di dashboard');
  await nav('#/org/org-a'); await settle();
  await page.click('#main [data-act="org-restore"]'); await settle();
  const ob = await page.evaluate(() => window.__MOCK.orgs.find((o) => o.id === 'org-a'));
  check(!ob.archived_at && !ob.archive_reason, '(5) Pulihkan tidak mengosongkan medan arkib');
  await nav('#/orgs'); await page.click('[data-pf="oarch:"]'); await settle(); t = await main();
  check(t.includes('Surau Aktif Zul'), '(5) surau dipulihkan tidak kembali ke senarai');

  // (7) Kawasan dari data
  const kaw = await page.locator('[data-f="ocat"] option').allInnerTexts();
  check(JSON.stringify(kaw) === JSON.stringify(['Semua kawasan', 'Gombak', 'Klang', 'Petaling']), '(7) pilihan kawasan bukan dari data: ' + kaw);

  // (8) Tetapan: Template WhatsApp disimpan ke wa_templates & app_settings
  await nav('#/settings'); await page.click('[data-tab="stab:wa"]'); await settle();
  check((await page.locator('#main textarea[name^="tpl_"]').count()) === 5, '(8) 5 kotak template tiada');
  await page.fill('#main textarea[name="tpl_0"]', 'Salam {PIC} dari {Nama}. Video: {LinkVideo2}');
  await page.fill('#main [name="link_video2"]', 'https://kk.example/a');
  check((await page.locator('#main [data-wa-preview]').innerText()).includes('Video: https://kk.example/a'), '(8) pratonton tidak dikemas kini');
  await page.click('#main form[data-form="watpl"] [type="submit"]'); await page.waitForTimeout(500);
  const st = await page.evaluate(() => ({ w: window.__MOCK.wa_templates.map((x) => [x.fasa, x.body]), a: window.__MOCK.app_settings }));
  check(st.w.length === 5 && st.w.some((x) => x[0] === 0 && x[1].startsWith('Salam {PIC}')), '(8) wa_templates tidak disimpan: ' + JSON.stringify(st.w).slice(0, 200));
  check(st.a.length === 1 && st.a[0].link_video2 === 'https://kk.example/a', '(8) app_settings tidak diupsert: ' + JSON.stringify(st.a));

  // (9) Tetapan → Data: tiada kad import CSV PRM, ada nota import teknikal
  await nav('#/settings'); await page.click('[data-tab="stab:data"]'); await settle();
  check((await page.locator('#main form[data-form="import"]').count()) === 0, '(9) kad import CSV PRM masih dipaparkan');
  check((await main()).includes('Import data surau dibuat sekali oleh pasukan teknikal'), '(9) nota import teknikal tiada');

  // (10) Laporan ikut kawasan: hanya kawasan dengan surau aktif (Klang hanya ada surau dibuang)
  await nav('#/report'); await settle();
  const kawRows = await page.locator('#main section.card', { hasText: 'Prestasi ikut kawasan' }).locator('tbody tr td:first-child').allInnerTexts();
  check(kawRows.includes('Petaling') && kawRows.includes('Gombak') && !kawRows.includes('Klang'), '(10) baris kawasan salah: ' + kawRows);

  // (11) Sebab reject semasa yang tiada dalam senarai dikekalkan
  await page.evaluate(() => { window.__MOCK.projects.find((p) => p.id === 'p-c').reject_reason = 'Sebab lama import'; return window.PRM_RELOAD(); });
  await nav('#/project/p-c'); await settle();
  await page.click('#main [data-act="status"]'); await page.waitForSelector('#modal-root .modal');
  check((await page.locator('#modal-root [name="reject_reason"]').inputValue()) === 'Sebab lama import', '(11) sebab reject semasa ditukar senyap');
  check((await page.locator('#modal-root [name="reject_reason"] option', { hasText: 'Nombor invalid' }).count()) === 1, '(11) pilihan "Nombor invalid" tiada');
  await page.click('#modal-root [data-close]');
  check((await page.locator('#main .btn.primary', { hasText: /WhatsApp/ }).count()) === 0, '(11) halaman projek masih ada butang WhatsApp primary');

  // (12) Hari ini: maksimum 15 baris + pautan "+N lagi follow-up lewat" (dashboard & agenda)
  await page.evaluate(() => {
    const M = window.__MOCK, d = new Date(); d.setDate(d.getDate() - 10); const late = d.toISOString().slice(0, 10);
    for (let i = 0; i < 20; i++) {
      M.orgs.push({ id: 'org-l' + i, owner_id: 'u1', name: 'Surau Lewat ' + i, category: 'Petaling', relationship: 'Baru', address: null, notes: null, archived_at: null, archive_reason: null, created_at: d.toISOString() });
      M.projects.push({ id: 'p-l' + i, owner_id: 'u1', org_id: 'org-l' + i, title: 'SuLOh 2026', program: 'Suloh Percuma', status: 'Kenalan baru', priority: 'Sederhana', fasa: 1, pic_dalaman: 'Zul', next_followup: late, next_action: 'Follow-up Hari ke-3', program_date: null, value_rm: null, reject_reason: null, last_activity: d.toISOString(), created_at: d.toISOString(), updated_at: d.toISOString() });
    }
    return window.PRM_RELOAD();
  });
  await nav('#/dashboard'); await settle();
  const todayCard = page.locator('#main section.card', { has: page.locator('h2', { hasText: /^Hari ini$/ }) });
  const nRows = await todayCard.locator('ol.today > li:not(.today-more)').count();
  check(nRows === 15, `(12) dashboard Hari ini papar ${nRows} baris (jangka 15)`);
  const more = todayCard.locator('[data-more-late]');
  check((await more.count()) === 1 && (await more.getAttribute('href')) === '#/pipeline', '(12) pautan "+N lagi" (fallback #/pipeline) tiada');
  if (await more.count()) { const mt = (await more.innerText()).trim(), mn = +(mt.match(/^\+(\d+) lagi follow-up lewat$/) || [])[1]; check(mn >= 5, '(12) teks pautan salah: ' + mt); }
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'ui-dashboard-lewat.png'), fullPage: true });
  await nav('#/calendar'); await page.click('[data-tab="ctab:agenda"]'); await settle();
  const aday = page.locator('#main section.aday').first();
  check((await aday.locator('a.aitem:not(.amore)').count()) === 15, '(12) agenda hari ini tidak dihadkan kepada 15');
  check((await aday.locator('a.amore[data-more-late]').count()) === 1, '(12) agenda hari ini tiada pautan "+N lagi"');
  // Klik pautan → Pipeline · Semua projek ikut tarikh: projek lewat yang tersembunyi (Surau Lewat 19) kelihatan
  await page.evaluate(() => { S.f.ptab = 'board'; S.f.lsort = 'value'; S.f.ldir = -1; S.f.lst = 'Reject'; });
  await aday.locator('a.amore[data-more-late]').click(); await settle();
  check(await page.evaluate(() => location.hash) === '#/pipeline', '(12) pautan "+N lagi" tidak ke #/pipeline');
  check((await page.locator('[data-tab="ptab:list"][aria-selected="true"]').count()) === 1, '(12) Pipeline tidak dibuka pada tab Semua projek');
  t = await main();
  check(t.includes('Surau Lewat 19'), '(12) projek lewat tersembunyi tiada dalam Pipeline · Semua projek');
  const firstRow = await page.locator('#main table tbody tr').first().innerText();
  check(/Surau Lewat/.test(firstRow), '(12) senarai tidak disusun ikut tarikh follow-up (lewat di atas): ' + firstRow.slice(0, 80));

  // (13) Surau baharu: medan PIC (nama, telefon, e-mel) cipta kenalan sekali
  await nav('#/orgs'); await page.click('[data-act="new-org"]'); await page.waitForSelector('#modal-root .modal');
  await page.fill('#modal-root [name="name"]', 'Surau Ujian PIC');
  check((await page.locator('#modal-root [name="pic_phone"]').count()) === 1 && (await page.locator('#modal-root [name="pic_email"]').count()) === 1, '(13) borang surau baharu tiada medan telefon / e-mel');
  await page.fill('#modal-root [name="pic_phone"]', '012-000 0000');
  await page.fill('#modal-root [name="pic_email"]', 'pic@contoh.my');
  await page.click('#modal-root [type="submit"]'); await settle();
  const nc = await page.evaluate(() => { const o = window.__MOCK.orgs.find((x) => x.name === 'Surau Ujian PIC'); return o && window.__MOCK.contacts.filter((c) => c.org_id === o.id); });
  check(nc && nc.length === 1 && nc[0].phone === '012-000 0000' && nc[0].email === 'pic@contoh.my' && nc[0].full_name === 'PIC Surau Ujian PIC', '(13) kenalan PIC tidak dicipta betul: ' + JSON.stringify(nc));
  await nav('#/orgs'); await page.click('[data-act="new-org"]'); await page.waitForSelector('#modal-root .modal');
  await page.fill('#modal-root [name="name"]', 'Surau Tanpa PIC');
  await page.fill('#modal-root [name="category"]', '  HULU   langat ');
  await page.click('#modal-root [type="submit"]'); await settle();
  const nc2 = await page.evaluate(() => { const o = window.__MOCK.orgs.find((x) => x.name === 'Surau Tanpa PIC'); return o && window.__MOCK.contacts.filter((c) => c.org_id === o.id).length; });
  check(nc2 === 0, '(13) kenalan kosong dicipta bila medan PIC kosong');
  const cat2 = await page.evaluate(() => (window.__MOCK.orgs.find((x) => x.name === 'Surau Tanpa PIC') || {}).category);
  check(cat2 === 'Hulu Langat', '(13) kawasan tidak diseragamkan: ' + cat2);

  // (14) Template berbilang bubble: butang bernombor, mesej ikut bubble, tanda ✓ selepas ditekan
  await page.evaluate(() => { localStorage.clear(); const k = Math.min(window.__MOCK.projects.find((x) => x.id === 'p-a').fasa, 4); window.__MOCK.wa_templates = window.__MOCK.wa_templates.filter((x) => Number(x.fasa) !== k); window.__MOCK.wa_templates.push({ id: 'wt-b', owner_id: 'u1', fasa: k, body: 'Salam {PIC}.\n---\nSaya {Pemilik} dari SuLOh.\n---\nTerima kasih' }); return window.PRM_RELOAD(); });
  await nav('#/project/p-a'); await settle();
  const bub = page.locator('#main [data-wa-bubble]');
  check((await bub.count()) === 3, '(14) butang bubble = ' + (await bub.count()) + ' (jangka 3)');
  if ((await bub.count()) === 3) {
    const txt = async (i) => decodeURIComponent((await bub.nth(i).getAttribute('href')).split('&text=')[1] || '');
    check((await txt(0)) === 'Salam Ust Ahmad.' && (await txt(1)) === 'Saya Zul dari SuLOh.' && (await txt(2)) === 'Terima kasih', '(14) teks bubble salah: ' + [await txt(0), await txt(1), await txt(2)].join(' | '));
    await page.evaluate(() => { window.open = () => null; document.addEventListener('click', (e) => { if (e.target.closest('[data-wa-bubble]')) e.preventDefault(); }, true); });
    await bub.nth(0).click(); await page.waitForTimeout(100);
    check(/✓/.test(await bub.nth(0).innerText()) && !/✓/.test(await bub.nth(1).innerText()), '(14) tanda ✓ tidak muncul pada bubble 1 sahaja');
    await nav('#/dashboard'); await nav('#/project/p-a'); await settle();
    check(/✓/.test(await page.locator('#main [data-wa-bubble]').nth(0).innerText()), '(14) tanda ✓ hilang selepas papar semula');
  }
  await nav('#/settings'); await page.click('[data-tab="stab:wa"]'); await settle();
  const kf = await page.evaluate(() => Math.min(window.__MOCK.projects.find((x) => x.id === 'p-a').fasa, 4));
  await page.locator('[name="tpl_' + kf + '"]').focus(); await settle();
  check((await page.locator('[data-wa-preview] pre').count()) === 3, '(14) pratonton tidak papar 3 bubble');

  // (15) Template & jadual ikut program
  await page.evaluate(() => { localStorage.clear(); const p = window.__MOCK.projects.find((x) => x.id === 'p-a'); p.program = 'Projek 585'; p.fasa = 1;
    window.__MOCK.wa_templates = [{ id: 'wt-p1', owner_id: 'u1', program: 'Suloh Percuma', fasa: 1, body: 'PERCUMA {PIC}' }, { id: 'wt-5851', owner_id: 'u1', program: 'Projek 585', fasa: 1, body: 'JABATAN {PIC}' }]; return window.PRM_RELOAD(); });
  await nav('#/project/p-a'); await settle();
  t = await main();
  check(t.includes('Fasa 1 · Hari ke-7'), '(15) label fasa Projek 585 bukan "Hari ke-7"');
  const w585 = page.locator('#main a[href^="https://api.whatsapp.com/send?phone="]', { hasText: 'WhatsApp fasa 1' });
  check((await w585.count()) > 0 && decodeURIComponent((await w585.first().getAttribute('href')).split('&text=')[1] || '') === 'JABATAN Ust Ahmad', '(15) butang WhatsApp tidak guna template Projek 585');
  await page.evaluate(() => { window.__MOCK.projects.find((x) => x.id === 'p-a').program = 'Suloh Lanjutan'; return window.PRM_RELOAD(); }); await settle();
  check(decodeURIComponent((await page.locator('#main a[href^="https://api.whatsapp.com/send?phone="]', { hasText: 'WhatsApp fasa 1' }).first().getAttribute('href')).split('&text=')[1] || '') === 'PERCUMA Ust Ahmad', '(15) Lanjutan tanpa template tidak guna template Percuma');
  t = await main(); check(t.includes('Fasa 1 · Hari ke-3'), '(15) label fasa Lanjutan bukan "Hari ke-3"');
  // toast selepas log follow-up guna label program (585 fasa 2 → 3 = Hari ke-21)
  await page.evaluate(() => { const p = window.__MOCK.projects.find((x) => x.id === 'p-a'); p.program = 'Projek 585'; p.fasa = 2; return window.PRM_RELOAD(); }); await settle();
  await page.click('#main [data-act="log"]'); await page.waitForSelector('#modal-root .modal');
  check((await page.locator('#modal-root').innerText()).includes('Rekod sebagai follow-up Hari ke-14'), '(15) label kotak follow-up 585 salah');
  await page.fill('#modal-root [name="summary"]', 'Follow-up jabatan');
  await page.click('#modal-root [type="submit"]');
  const toastT = await page.locator('.toast', { hasText: 'Log disimpan' }).first().innerText().catch(() => '');
  check(toastT.includes('Fasa 3 · Hari ke-21'), '(15) toast log guna label salah: ' + toastT);
  await nav('#/settings'); await page.click('[data-tab="stab:wa"]'); await settle();
  check((await page.locator('[name="link_kk"]').count()) === 0 && (await page.locator('[name="link_poster"]').count()) === 0, '(15) medan Kertas kerja / Poster masih ada');
  check((await page.locator('[name="link_video2"]').count()) === 1, '(15) medan Video testimoni 2 tiada');
  check((await page.locator('[data-wapg]').count()) === 3, '(15) tab program bukan 3');
  await page.click('[data-wapg="Suloh Lanjutan"]'); await settle();
  check((await page.locator('[name="tpl_1"]').inputValue()) === 'PERCUMA {PIC}', '(15) tab Lanjutan tidak bermula dengan salinan Percuma');
  check(/Hari ke-3/.test(await page.locator('form[data-form="watpl"]').innerText()), '(15) label tab Lanjutan salah');
  await page.click('[data-wapg="Projek 585"]'); await settle();
  check(/Hari ke-21/.test(await page.locator('form[data-form="watpl"]').innerText()), '(15) label tab 585 tiada "Hari ke-21"');
  await page.click('[data-wapg="Suloh Lanjutan"]'); await settle();
  await page.fill('[name="tpl_1"]', 'LANJUTAN {PIC}'); await page.fill('[name="link_video2"]', 'https://v.example/2');
  await page.click('form[data-form="watpl"] [type="submit"]'); await settle();
  const sv = await page.evaluate(() => ({ w: window.__MOCK.wa_templates.map((x) => [x.program, x.fasa, x.body]), a: window.__MOCK.app_settings[0] }));
  check(sv.w.some((x) => x[0] === 'Suloh Lanjutan' && x[1] === 1 && x[2] === 'LANJUTAN {PIC}'), '(15) template Lanjutan tidak disimpan: ' + JSON.stringify(sv.w));
  check(sv.w.some((x) => x[0] === 'Suloh Percuma' && x[1] === 1 && x[2] === 'PERCUMA {PIC}'), '(15) template Percuma ditimpa');
  check(sv.w.some((x) => x[0] === 'Projek 585' && x[2] === 'JABATAN {PIC}'), '(15) template 585 ditimpa');
  check(sv.a && sv.a.link_video2 === 'https://v.example/2', '(15) link_video2 tidak disimpan');

  // (16) Agensi: tab, senarai ditapis, KPI pecahan, cipta & tukar jenis
  await page.evaluate(() => { window.__MOCK.orgs.push({ id: 'org-ag', owner_id: 'u1', name: 'PAWE Ujian', category: 'Bangi', relationship: 'Baru', jenis: 'Agensi', archived_at: null, archive_reason: null, created_at: new Date().toISOString() },
    { id: 'org-ag2', owner_id: 'u1', name: 'PAWE Dibuang', category: 'Bangi', relationship: 'Baru', jenis: 'Agensi', archived_at: '2026-12-01', archive_reason: 'x', created_at: new Date().toISOString() }); return window.PRM_RELOAD(); });
  check((await page.locator('#nav [data-go="agensi"]').count()) === 1, '(16) tab Agensi tiada dalam menu');
  await nav('#/agensi'); await settle(); t = await main();
  check(t.includes('PAWE Ujian') && !t.includes('Surau Aktif Zul'), '(16) senarai Agensi salah');
  check((await page.locator('#nav [data-go="agensi"][aria-current="page"]').count()) === 1, '(16) tab Agensi tidak aktif');
  await nav('#/orgs'); await settle(); t = await main();
  check(t.includes('Surau Aktif Zul') && !t.includes('PAWE Ujian'), '(16) senarai Surau / Masjid papar agensi (atau org jenis kosong hilang)');
  await nav('#/dashboard'); await settle();
  const kc = await page.locator('.kc.k-black').innerText();
  const nS = await page.evaluate(() => window.__MOCK.orgs.filter((o) => !o.archived_at && (o.jenis || 'Surau / Masjid') === 'Surau / Masjid').length);
  check(kc.includes('Jumlah tempat') && kc.includes(nS + ' surau / masjid') && kc.includes('1 agensi'), '(16) KPI pecahan salah: ' + kc.replace(/\n/g, ' | '));
  await nav('#/agensi'); await page.click('#main [data-act="new-org"]'); await page.waitForSelector('#modal-root .modal');
  check((await page.locator('#modal-root [name="jenis"]').inputValue()) === 'Agensi', '(16) borang dari tab Agensi tidak default Agensi');
  check(/Agensi baharu/.test(await page.locator('#modal-root .modal').innerText()), '(16) tajuk borang bukan "Agensi baharu"');
  await page.fill('#modal-root [name="name"]', 'Jabatan Ujian'); await page.click('#modal-root [type="submit"]'); await settle();
  const jb = await page.evaluate(() => (window.__MOCK.orgs.find((o) => o.name === 'Jabatan Ujian') || {}).jenis);
  check(jb === 'Agensi', '(16) org dari tab Agensi disimpan sebagai ' + jb);
  check((await page.locator('#nav [data-go="agensi"][aria-current="page"]').count()) === 1, '(16) profil agensi tidak aktifkan tab Agensi');
  check((await page.locator('#main a.back').innerText()).includes('agensi'), '(16) pautan balik profil agensi salah');
  await page.click('#main [data-act="edit-org"]'); await page.waitForSelector('#modal-root .modal');
  await page.selectOption('#modal-root [name="jenis"]', 'Surau / Masjid'); await page.click('#modal-root [type="submit"]'); await settle();
  await nav('#/orgs'); await settle();
  check((await main()).includes('Jabatan Ujian'), '(16) tukar jenis tidak pindahkan ke tab Surau / Masjid');

  // (16b) Penapis tidak dibawa antara tab; padam agensi kembali ke tab Agensi
  await nav('#/orgs'); await settle();
  await page.fill('#main [data-f2="oq"]', 'Surau Aktif'); await settle();
  await nav('#/agensi'); await settle();
  check((await main()).includes('PAWE Ujian'), '(16b) carian tab Surau dibawa ke tab Agensi');
  const kawA = await page.locator('#main select[aria-label="Kawasan"] option').allInnerTexts();
  check(kawA.includes('Bangi') && !kawA.includes('Gombak'), '(16b) dropdown kawasan Agensi ada kawasan surau sahaja: ' + kawA.join(','));
  await nav('#/orgs'); await page.fill('#main [data-f2="oq"]', ''); await settle();
  await nav('#/org/org-ag'); await settle();
  await page.click('#main [data-act="edit-org"]'); await page.waitForSelector('#modal-root .modal');
  await page.click('#modal-root [data-act="del-org"]'); await settle();
  check(await page.evaluate(() => location.hash) === '#/agensi', '(16b) padam agensi tidak kembali ke tab Agensi: ' + await page.evaluate(() => location.hash));

  // (16c) Pilih jenis berbeza dari tab semasa: simpan ke tempat betul, toast jelas
  const toastTxt = async () => (await page.locator('.toast').last().innerText().catch(() => ''));
  const lands = async (name, J, tag) => {
    const jj = await page.evaluate((n) => (window.__MOCK.orgs.find((o) => o.name === n) || {}).jenis, name);
    check(jj === J, tag + ' disimpan sebagai ' + jj);
    const tab = J === 'Agensi' ? 'agensi' : 'orgs', other = J === 'Agensi' ? 'orgs' : 'agensi';
    check((await page.locator('#nav [data-go="' + tab + '"][aria-current="page"]').count()) === 1, tag + ' profil tidak aktifkan tab ' + tab);
    await nav('#/' + tab); await settle(); check((await main()).includes(name), tag + ' tiada dalam tab ' + tab);
    await nav('#/' + other); await settle(); check(!(await main()).includes(name), tag + ' tersalah masuk tab ' + other);
  };
  await nav('#/orgs'); await settle(); await page.click('#main [data-act="new-org"]'); await page.waitForSelector('#modal-root .modal');
  check((await page.locator('#modal-root [name="jenis"]').inputValue()) === 'Surau / Masjid', '(16c) borang tab Surau tidak default Surau / Masjid');
  const jOpts = await page.locator('#modal-root [name="jenis"] option').allInnerTexts();
  check(jOpts.includes('Surau / Masjid') && jOpts.includes('Agensi'), '(16c) pilihan jenis tak lengkap: ' + jOpts.join(','));
  await page.fill('#modal-root [name="name"]', 'Jabatan Silang'); await page.selectOption('#modal-root [name="jenis"]', 'Agensi');
  await page.click('#modal-root [type="submit"]'); await settle();
  check(/tab Agensi/.test(await toastTxt()), '(16c) toast tak beritahu tab Agensi: ' + await toastTxt());
  await lands('Jabatan Silang', 'Agensi', '(16c) tab Surau→Agensi');
  await nav('#/agensi'); await settle(); await page.click('#main [data-act="new-org"]'); await page.waitForSelector('#modal-root .modal');
  await page.fill('#modal-root [name="name"]', 'Surau Silang'); await page.selectOption('#modal-root [name="jenis"]', 'Surau / Masjid');
  await page.click('#modal-root [type="submit"]'); await settle();
  check(/tab Surau \/ Masjid/.test(await toastTxt()), '(16c) toast tak beritahu tab Surau / Masjid: ' + await toastTxt());
  await lands('Surau Silang', 'Surau / Masjid', '(16c) tab Agensi→Surau');
  const sid = await page.evaluate(() => window.__MOCK.orgs.find((o) => o.name === 'Surau Silang').id);
  await nav('#/org/' + sid); await settle(); await page.click('#main [data-act="edit-org"]'); await page.waitForSelector('#modal-root .modal');
  await page.selectOption('#modal-root [name="jenis"]', 'Agensi'); await page.click('#modal-root [type="submit"]'); await settle();
  check(/tab Agensi/.test(await toastTxt()), '(16c) toast edit tukar jenis tak jelas: ' + await toastTxt());
  await lands('Surau Silang', 'Agensi', '(16c) edit Surau→Agensi');

  // (18) Status "Follow up" antara Kenalan baru dan Potensi
  await nav('#/pipeline'); await page.click('[data-tab="ptab:board"]'); await settle();
  const kh = await page.locator('#main .bcol-h b').allInnerTexts();
  check(kh.join(',') === 'Kenalan baru,Follow up,Potensi,Tunggu lulus,Confirm,Selesai', '(18) susunan lajur Pipeline salah: ' + kh.join(','));
  const tops = await page.locator('#main .bcol').evaluateAll((L) => L.map((e) => Math.round(e.getBoundingClientRect().top)));
  check(tops.length === 6 && new Set(tops).size === 1, '(18) lajur Pipeline tidak sebaris: ' + tops.join(','));
  await nav('#/project/p-a'); await settle();
  await page.click('#main [data-act="status"]'); await page.waitForSelector('#modal-root .modal');
  const ms = await page.locator('#modal-root [data-ms]').evaluateAll((L) => L.map((b) => b.dataset.ms));
  check(ms.indexOf('Follow up') === ms.indexOf('Kenalan baru') + 1 && ms.indexOf('Potensi') === ms.indexOf('Follow up') + 1, '(18) susunan status salah: ' + ms.join(','));
  await page.click('#modal-root [data-ms="Follow up"]'); await page.click('#modal-root [type="submit"]'); await settle();
  check(await page.evaluate(() => window.__MOCK.projects.find((p) => p.id === 'p-a').status) === 'Follow up', '(18) status Follow up tidak disimpan');

  // (19) Laporan: kad sasaran setahun, ikut bulan program; bilangan program dikira walau tiada nilai RM
  const yr = new Date().getFullYear() + 1;
  await page.evaluate((y) => { ['prm-target', 'prm-floor'].forEach((k) => localStorage.removeItem(k));
    [['g1', y + '-03-05', 30000], ['g2', y + '-03-20', 20000], ['g3', y + '-02-10', null], ['g4', null, 900]].forEach(([id, d, v]) => window.__MOCK.projects.push({ id, owner_id: 'u1', org_id: 'org-a', title: 'Ujian ' + id, program: 'Suloh Percuma', status: 'Selesai', priority: 'Sederhana', fasa: 0, program_date: d, value_rm: v, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }));
    return window.PRM_RELOAD(); }, yr);
  await nav('#/report'); await settle(); await page.click('[data-gy="' + yr + '"]'); await settle();
  check((await page.locator('.goal .gm').count()) === 12, '(19) bukan 12 bulan');
  let gy = await page.locator('.goal .gyear').innerText();
  check(/RM\s?50,000/.test(gy) && /RM\s?600,000/.test(gy) && gy.includes('3 program') && gy.includes('1/12'), '(19) jumlah setahun salah: ' + gy);
  const feb = await page.locator('[data-gm="1"]').innerText(), mac = await page.locator('[data-gm="2"]').innerText();
  check(feb.includes('1 program') && mac.includes('2 program') && mac.includes('✓'), '(19) bulatan bulan salah: ' + feb + ' / ' + mac);
  check((await page.locator('.goal .glist h3').innerText()).includes('Februari'), '(19) bulan pertama ada program tidak dipilih');
  check((await page.locator('.goal .gwarn').innerText()).startsWith('2 projek'), '(19) amaran tiada nilai/tarikh salah');
  await page.click('[data-gm="2"]'); await settle();
  check((await page.locator('.goal .gsteps .ok').count()) === 2 && (await page.locator('.goal .glist .listrow').count()) === 2, '(19) klik bulan tidak tukar butiran');
  await page.evaluate(() => { const d = new Date(); window.__MOCK.projects.find((p) => p.id === 'g1').status = 'Confirm'; window.__MOCK.projects.find((p) => p.id === 'g1').program_date = new Date(Date.UTC(d.getFullYear(), d.getMonth() + 1, 15)).toISOString().slice(0, 10); return window.PRM_RELOAD(); });
  await page.setViewportSize({ width: 390, height: 844 }); await settle();
  check((await main()).includes('TARIKH PROGRAM') && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '(19) Laporan terkeluar ke tepi pada telefon');
  await page.setViewportSize({ width: 1366, height: 900 });
  await nav('#/settings'); await page.click('[data-tab="stab:data"]'); await settle();
  await page.fill('form[data-form="target"] [name="target"]', '60000'); await page.fill('form[data-form="target"] [name="floor"]', '20000'); await page.click('form[data-form="target"] [type="submit"]'); await settle();
  await nav('#/report'); await settle(); gy = await page.locator('.goal').innerText();
  check(/RM\s?720,000/.test(gy) && /RM\s?20,000/.test(gy) && gy.includes('0/12'), '(19) sasaran baharu tidak dipakai');

  // (20) Dashboard: kad & carta RM ikut bulan program, sama dengan Laporan
  await page.evaluate(() => { const d = new Date(), iso = (n) => new Date(Date.UTC(d.getFullYear(), d.getMonth() + n, 15)).toISOString().slice(0, 10);
    [['h1', iso(0), 1234], ['h2', iso(1), 9000]].forEach(([id, pd, v]) => window.__MOCK.projects.push({ id, owner_id: 'u1', org_id: 'org-a', title: 'Ujian ' + id, program: 'Suloh Percuma', status: 'Confirm', priority: 'Sederhana', fasa: 0, program_date: pd, value_rm: v, created_at: d.toISOString(), updated_at: d.toISOString() })); return window.PRM_RELOAD(); });
  await nav('#/dashboard'); await settle();
  const kb = await page.locator('.kc.k-blue').innerText();
  check(/^Program · /.test(kb) && /RM\s?1,234/.test(kb) && kb.includes('1 program'), '(20) kad Program salah: ' + kb.replace(/\n/g, ' | '));
  t = await main(); check(t.includes('Ikut bulan program berlangsung') && !/dikunci/i.test(t), '(20) Dashboard masih guna RM dikunci');
  await nav('#/report'); await settle();
  check(/RM\s?1,234/.test(await page.locator('.rks .rk').first().innerText()), '(20) Laporan bulan ini tak sama dengan Dashboard');

  // (21) Tindakan: butang Log pada baris follow-up; selepas log, follow-up lewat berpindah ke hadapan
  await page.evaluate(() => { Object.assign(window.__MOCK.projects.find((x) => x.id === 'p-a'), { status: 'Follow up', fasa: 1, program: 'Suloh Percuma', next_followup: new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10), next_action: 'Log ujian 21', created_at: new Date().toISOString() }); return window.PRM_RELOAD(); });
  await nav('#/tasks'); await page.click('[data-tab="ttab:today"]'); await settle();
  const r21 = page.locator('#main .trow', { hasText: 'Log ujian 21' });
  check((await r21.locator('[data-act="log"]').count()) === 1, '(21) butang Log tiada pada baris follow-up');
  await page.setViewportSize({ width: 390, height: 844 }); await settle();
  check((await r21.locator('.ti').evaluate((e) => e.getBoundingClientRect().width)) > 200, '(21) tajuk follow-up terhimpit pada telefon');
  await page.setViewportSize({ width: 1366, height: 900 });
  await r21.locator('[data-act="log"]').click(); await page.waitForSelector('#modal-root .modal');
  check((await page.locator('#modal-root [name="org_id"]').inputValue()) === 'org-a' && (await page.locator('#modal-root [name="project_id"]').inputValue()) === 'p-a', '(21) borang Log tidak pilih tempat / projek');
  await page.fill('#modal-root [name="summary"]', 'Dah WhatsApp imam'); await page.click('#modal-root [type="submit"]'); await settle();
  const l21 = await page.evaluate(() => ({ p: window.__MOCK.projects.find((x) => x.id === 'p-a'), i: window.__MOCK.interactions.some((x) => x.project_id === 'p-a' && x.summary === 'Dah WhatsApp imam') }));
  check(l21.i && l21.p.fasa === 2 && l21.p.next_followup > new Date().toISOString().slice(0, 10), '(21) log tidak disimpan / follow-up tidak bergerak: ' + JSON.stringify([l21.i, l21.p.fasa, l21.p.next_followup]));
  check(await page.evaluate(() => location.hash) === '#/tasks' && !(await main()).includes('Log ujian 21'), '(21) baris masih dalam Hari ini selepas log');

  if (errors.length) fail.push('ralat console: ' + errors.join(' | '));
} catch (e) { fail.push(String(e && e.stack || e)); }
finally { if (browser) await browser.close(); server.kill(); }
if (fail.length) { console.error('GAGAL:\n' + fail.join('\n')); process.exit(1); }
console.log('OK');
