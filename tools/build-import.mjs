// Jana SQL import DB_Surau / DB_Log -> Supabase (idempotent). Tidak menjalankan apa-apa terhadap DB.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SURAU = createRequire(import.meta.url)('../surau.js');

export function lit(v) { return "'" + String(v).replace(/'/g, "''") + "'"; }
const nul = v => (v == null || v === '' ? 'null' : lit(v));
const s = v => (v == null ? '' : String(v).trim());

export function parseDate(v) {
  v = s(v);
  let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s.*)?$/), y, mo, d;
  if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else return null;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const p = n => String(n).padStart(2, '0');
  return y + '-' + p(mo) + '-' + p(d);
}
const ts = d => lit(d + 'T00:00:00+08:00') + '::timestamptz';
const dt = d => (d ? lit(d) + '::date' : 'null');

const OLD_STATUS = ['Kena call', 'Positif', 'KIV', 'Confirm', 'Selesai', 'Ditolak', 'Nombor invalid', 'Tunggu balasan', 'Follow-up', 'Belum hubungi'];
/** Tukar teks log status lama ("Status → Ditolak (…)") ke bentuk PRM ("Status → Reject (lama: Ditolak (…))")
 *  supaya rejectDate()/lockDate() di v15-dash.js menjumpainya. Teks yang tak dapat dihurai dikembalikan seperti asal (null). */
export function prmStatusText(teks) {
  const m = s(teks).match(/^Status\s*→\s*([\s\S]+)$/);
  if (!m) return null;
  const rest = m[1].trim();
  const old = OLD_STATUS.filter(k => rest === k || rest.startsWith(k + ' ') || rest.startsWith(k + '\n') || rest.startsWith(k + '(')).sort((a, b) => b.length - a.length)[0];
  if (!old) return null;
  return 'Status → ' + SURAU.mapStatus(old).status + ' (lama: ' + rest + ')';
}
const NEXT_ACTION_FIX = { 'Kitaran tamat: tentukan KIV / Ditolak': 'Kitaran tamat: tentukan Potensi / Reject' };
const ARCH_PREFIX = /^Dibuang dari senarai\s*:?\s*/;
/** "Dibuang dari senarai: Lain-lain\nmelaka" → "Lain-lain — melaka" (format sama seperti borang Buang dari senarai). */
export function archiveReasonFrom(teks) {
  const t = s(teks).replace(ARCH_PREFIX, '');
  if (!t) return null;
  const [head, ...more] = t.split(/\r?\n/);
  const note = more.join(' ').replace(/\s+/g, ' ').trim();
  return head.trim() + (note ? ' — ' + note : '');
}

export function rowsFromValues(values) {
  const h = values[0];
  return values.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] == null ? '' : r[i]])))
    .filter(r => Object.values(r).some(x => s(x) !== ''));
}

export function buildImportSql(surauRows, logRows, ownerId, cap) {
  cap = cap || 400000;
  const O = lit(ownerId) + '::uuid';
  const main = [], inter = [], fin = [];
  const known = {}, firstLog = {}, archLog = {};
  let archived_n = 0;
  logRows.forEach((g, i) => {
    const sid = s(g.SurauID), d = parseDate(g.Tarikh); if (!sid) return;
    if (d && (!firstLog[sid] || d < firstLog[sid])) firstLog[sid] = d;
    if (ARCH_PREFIX.test(s(g.Teks))) { const k = (d || '') + '|' + String(i).padStart(8, '0'); if (!archLog[sid] || k > archLog[sid].k) archLog[sid] = { k, t: s(g.Teks) }; }
  });
  for (const r of surauRows) {
    const id = s(r.ID); if (!id) continue;
    known[id] = r;
    const L = lit(id);
    const st = s(r.Status), sa = s(r.StatusAsal);
    const mp = SURAU.mapStatus(st);
    const notes = [s(r.Catatan), 'Status lama: ' + st + (sa && sa !== st ? ' | StatusAsal: ' + sa : '')].filter(Boolean).join('\n');
    const archived = parseDate(r.Dibuang);
    const archReason = archived && archLog[id] ? archiveReasonFrom(archLog[id].t) : null;
    const upd = parseDate(r.KemasKiniTerakhir), appr = parseDate(r.TarikhApproach);
    const born = appr || firstLog[id] || null, created = born ? ts(born) : 'now()';
    const fallback = upd ? ts(upd) : created;
    if (archReason) archived_n++;
    main.push('insert into public.orgs (owner_id, name, category, notes, legacy_id, archived_at, archive_reason, created_at) select ' + O + ', ' + lit(s(r.Nama)) + ', ' + lit(s(r.Kawasan) || 'Lain-Lain') + ', ' + nul(notes) + ', ' + L + ', ' + dt(archived) + ', ' + nul(archReason) + ', ' + created + ' where not exists (select 1 from public.orgs where legacy_id = ' + L + ');');
    let fasa = parseInt(s(r.Fasa), 10); if (isNaN(fasa)) fasa = 0; fasa = Math.max(0, Math.min(5, fasa));
    const rej = s(r.SebabTolak) || mp.reject_reason || '';
    let act = mp.next_action || s(r.Tindakan) || '';
    act = NEXT_ACTION_FIX[act] || act;
    main.push('insert into public.projects (owner_id, org_id, title, program, status, priority, next_followup, next_action, program_date, reject_reason, last_activity, legacy_id, fasa, pic_dalaman, created_at) select ' + O + ', o.id, ' + lit('SuLOh') + ', ' + lit('Suloh Percuma') + ', ' + lit(mp.status) + ', ' + lit(mp.priority) + ', ' + dt(parseDate(r.FollowUp)) + ', ' + nul(act) + ', ' + dt(parseDate(r.TarikhProgram)) + ', ' + nul(rej) + ', ' + fallback + ', ' + L + ', ' + fasa + ', ' + nul(s(r.Pemilik)) + ', ' + created + ' from public.orgs o where o.legacy_id = ' + L + ' and not exists (select 1 from public.projects where legacy_id = ' + L + ');');
    // Trigger interactions_activity menetapkan last_activity = now() bagi setiap log yang diimport; pulihkan tarikh sebenar.
    // updated_at tidak boleh ditetapkan di sini: trigger projects_touch (touch_updated_at, BEFORE UPDATE) menimpanya dengan now().
    fin.push('update public.projects set last_activity = coalesce(greatest(' + (upd ? ts(upd) : 'null::timestamptz') + ', (select max(i.happened_at) from public.interactions i where i.project_id = projects.id)), ' + fallback + ') where legacy_id = ' + L + ';');
    if (s(r.PIC) || s(r.NoTel)) {
      const nm = lit(s(r.PIC) || 'PIC'), ph = s(r.NoTel);
      main.push('insert into public.contacts (owner_id, org_id, full_name, phone) select ' + O + ', o.id, ' + nm + ', ' + nul(ph) + ' from public.orgs o where o.legacy_id = ' + L + ' and not exists (select 1 from public.contacts c where c.org_id = o.id and c.full_name = ' + nm + ' and coalesce(c.phone, \'\') = ' + lit(ph) + ');');
    }
  }
  let skipped = 0, rewritten = 0;
  for (const g of logRows) {
    const sid = s(g.SurauID), r = known[sid];
    if (!r) { skipped++; continue; }
    const L = lit(sid);
    const d = parseDate(g.Tarikh) || parseDate(r.TarikhApproach) || parseDate(r.KemasKiniTerakhir) || '2026-01-01';
    const ch = s(g.Jenis) === 'Status' ? 'Status' : 'Lain-lain';
    const prm = ch === 'Status' ? prmStatusText(g.Teks) : null;
    if (prm) rewritten++;
    const sum = lit((s(g.Oleh) ? '[' + s(g.Oleh) + '] ' : '') + (prm || s(g.Teks)));
    const T = ts(d);
    inter.push('insert into public.interactions (owner_id, org_id, project_id, channel, summary, happened_at) select ' + O + ', o.id, p.id, ' + lit(ch) + ', ' + sum + ', ' + T + ' from public.orgs o left join public.projects p on p.legacy_id = ' + L + ' where o.legacy_id = ' + L + ' and not exists (select 1 from public.interactions i where i.org_id = o.id and i.summary = ' + sum + ' and i.happened_at = ' + T + ');');
  }
  const chunks = [];
  let cur = [], size = 0;
  const flush = () => { if (cur.length) { chunks.push('begin;\n' + cur.join('\n') + '\ncommit;\n'); cur = []; size = 0; } };
  const add = st => { const b = Buffer.byteLength(st); if (size + b > cap - 50) flush(); cur.push(st); size += b + 1; };
  main.concat(inter).forEach(add);
  flush(); // kemas kini last_activity dalam chunk (transaksi) terakhir yang tersendiri, selepas semua log masuk
  fin.forEach(add);
  flush();
  chunks.skippedLogs = skipped;
  chunks.statusRewritten = rewritten;
  chunks.archiveReasons = archived_n;
  return chunks;
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const owner = process.argv[2];
  if (!/^[0-9a-f-]{36}$/i.test(owner || '')) { console.error('Guna: node tools/build-import.mjs <ownerUuid>'); process.exit(1); }
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
  const rd = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const sv = rd('db_surau.json'), lv = rd('db_log.json');
  const surau = rowsFromValues(sv.values || sv), log = rowsFromValues(lv.values || lv);
  const chunks = buildImportSql(surau, log, owner);
  chunks.forEach((c, i) => fs.writeFileSync(path.join(dir, 'import-' + String(i + 1).padStart(3, '0') + '.sql'), c));
  const all = chunks.join('\n'), n = re => (all.match(re) || []).length;
  const dist = {};
  surau.forEach(r => { const k = SURAU.mapStatus(s(r.Status)).status; dist[k] = (dist[k] || 0) + 1; });
  console.log(JSON.stringify({ surauRows: surau.length, logRows: log.length, chunks: chunks.length,
    orgs: n(/insert into public\.orgs/g), projects: n(/insert into public\.projects/g),
    contacts: n(/insert into public\.contacts/g), interactions: n(/insert into public\.interactions/g),
    lastActivityUpdates: n(/update public\.projects set last_activity/g), archiveReasons: chunks.archiveReasons,
    skippedLogs: chunks.skippedLogs, statusRewritten: chunks.statusRewritten, chunkKB: chunks.map(c => Math.round(Buffer.byteLength(c) / 1024)), statusDist: dist }));
}
