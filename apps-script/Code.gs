/**
 * PORTAL DISMISSAL CARD — SEKOLAH TINTA
 * Enjin Google Apps Script.
 *
 * Parent masukkan No. IC murid + KOD KHAS. Enjin semak dengan Google Sheet:
 *   - Padan  → pulangkan nama, kelas, chop rasmi (dan PDF dari Drive jika ada)
 *   - Salah  → "notfound" (tidak beritahu sama ada IC atau kod yang salah)
 *
 * Google Sheet (baris pertama = tajuk lajur, susunan bebas):
 *   NO IC | NAMA | KELAS | KOD KHAS | NAMA KAD (pilihan) | TARIKH CETAK (pilihan)
 *
 *   NAMA KAD     : nama pendek yang dicetak besar pada kad (contoh "ALI AMSYAR").
 *                  Jika kosong, lajur NAMA digunakan.
 *   TARIKH CETAK : jika lajur ini wujud, enjin catat bila parent kali terakhir
 *                  muat turun kad. Senang sekolah tahu siapa belum ambil.
 *
 * Kod khas dibaca terus dari Sheet setiap kali carian. Jika sekolah ubah kod
 * dalam Sheet, kod baharu terus berkuat kuasa dan kod lama tidak boleh dipakai lagi.
 *
 * Drive (PILIHAN): folder induk → folder kelas → PDF dinamakan ikut No. IC.
 *   Jika PDF murid dijumpai, PDF itu yang diberi (portal akan tambah chop rasmi).
 *   Jika tiada, portal jana kad sendiri ikut reka bentuk Dismissal Card.
 */

// 1) Link atau ID Google Sheet. Kosongkan jika skrip ini dibuka dari Sheet itu
//    sendiri (Extensions → Apps Script).
const SHEET_ID = 'https://docs.google.com/spreadsheets/d/1rErXRKUZQuyGxB1jDpTNQ_z7MPjXzPsfkfyzeHpGx_E/edit';

// 2) Nama tab dalam Sheet. Kosongkan untuk guna tab pertama.
const SHEET_TAB = 'MURID';

// 3) Link atau ID fail chop rasmi (chop-rasmi.png) dalam Drive. WAJIB.
//    Chop disimpan dalam Drive (bukan dalam laman web) supaya hanya kad yang
//    dijana selepas IC + kod khas betul sahaja yang ada chop rasmi.
const CHOP_FILE_ID = 'TAMPAL_LINK_FAIL_CHOP_DI_SINI';

// 4) PILIHAN: link atau ID folder induk Dismissal Card dalam Drive.
//    Biarkan seperti ini jika mahu portal jana kad sendiri dari data Sheet.
const ROOT_FOLDER_ID = 'https://drive.google.com/drive/folders/1Ld_mrGhQeOtZAro6e8RhoDQsxxRltUm_';

// Had keselamatan: jika terlalu banyak cubaan salah dari semua pengguna dalam
// 10 minit, sistem berehat sebentar (elak orang cuba teka kod secara automatik).
const MAX_MISSES_PER_10MIN = 150;

const KOD_PANJANG = 6;
const KOD_HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // tiada O/0/I/1/L supaya tak keliru
const TZ = 'Asia/Kuala_Lumpur';

/* =========================================================
   WEB APP
   ========================================================= */
function doGet(e) {
  const p = (e && e.parameter) || {};
  const ic = normKey(String(p.ic || ''));
  const kod = normKod(String(p.kod || ''));
  if (!ic || !kod) return json({ ok: false, error: 'format' });

  const cache = CacheService.getScriptCache();
  const misses = Number(cache.get('misses') || 0);
  if (misses >= MAX_MISSES_PER_10MIN) return json({ ok: false, error: 'busy' });

  let murid;
  try {
    murid = cariMurid(ic, kod);
  } catch (err) {
    return json({ ok: false, error: 'setup', mesej: String(err.message || err) });
  }
  if (!murid) {
    cache.put('misses', String(misses + 1), 600);
    Utilities.sleep(700); // perlahankan cubaan teka
    return json({ ok: false, error: 'notfound' });
  }

  let chop;
  try {
    chop = getChop();
  } catch (err) {
    return json({ ok: false, error: 'nochop' });
  }

  const out = {
    ok: true,
    nama: murid.nama,
    namaKad: murid.namaKad || murid.nama,
    kelas: murid.kelas,
    tarikh: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'),
    chop: chop
  };

  const pdf = cariPdf(ic);
  if (pdf) out.pdf = Utilities.base64Encode(pdf.getBlob().getBytes());

  catatCetak(murid);
  return json(out);
}

/* =========================================================
   GOOGLE SHEET
   ========================================================= */
const LAJUR = {
  ic:     /^(NO\.?\s*)?(IC|K\/?P|MYKID|MYKAD|KAD PENGENALAN|NO\.? KAD PENGENALAN|PASPORT|PASSPORT|NO\.? IC.*)$/,
  nama:   /^(NAMA|NAMA PENUH|NAMA MURID|NAME|STUDENT NAME)$/,
  kelas:  /^(KELAS|KELAS SEMASA|CLASS|CURRENT CLASS)$/,
  kod:    /^(KOD|KOD KHAS|SPECIAL CODE|CODE|KOD RAHSIA)$/,
  namaKad:/^(NAMA KAD|NAMA PADA KAD|NAMA PENDEK|NAMA PANGGILAN|CARD NAME)$/,
  cetak:  /^(TARIKH CETAK|TARIKH MUAT TURUN|DICETAK|LAST DOWNLOAD)$/
};

function getSheet() {
  const id = extractId(SHEET_ID);
  const ss = (id && id.indexOf('TAMPAL') !== 0) ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('SHEET_ID belum diisi dalam Code.gs');
  const sh = SHEET_TAB ? ss.getSheetByName(SHEET_TAB) : ss.getSheets()[0];
  if (!sh) throw new Error('Tab "' + SHEET_TAB + '" tidak dijumpai dalam Sheet');
  return sh;
}

/** Baca Sheet dan kenal pasti lajur ikut tajuk. */
function bacaSheet() {
  const sh = getSheet();
  const values = sh.getDataRange().getDisplayValues();
  if (!values.length) throw new Error('Sheet kosong');
  const head = values[0].map(h => String(h).trim().toUpperCase().replace(/\s+/g, ' '));
  const col = {};
  Object.keys(LAJUR).forEach(k => {
    const i = head.findIndex(h => LAJUR[k].test(h));
    col[k] = i; // -1 jika tiada
  });
  ['ic', 'nama', 'kelas', 'kod'].forEach(k => {
    if (col[k] < 0) throw new Error('Lajur ' + k.toUpperCase() + ' tidak dijumpai. Tajuk sekarang: ' + values[0].join(' | '));
  });
  return { sh: sh, values: values, col: col };
}

/** Cari baris yang IC DAN kod khasnya sepadan. */
function cariMurid(ic, kod) {
  const d = bacaSheet(), c = d.col;
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    if (normKey(row[c.ic]) !== ic) continue;
    const k = normKod(row[c.kod]);
    if (!k || k !== kod) continue;
    return {
      baris: r + 1,
      nama: String(row[c.nama]).trim(),
      namaKad: c.namaKad >= 0 ? String(row[c.namaKad]).trim() : '',
      kelas: String(row[c.kelas]).trim(),
      sh: d.sh,
      lajurCetak: c.cetak
    };
  }
  return null;
}

function catatCetak(m) {
  if (m.lajurCetak < 0) return;
  try {
    m.sh.getRange(m.baris, m.lajurCetak + 1).setValue(Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'));
  } catch (err) { /* tidak kritikal */ }
}

/* =========================================================
   KOD KHAS — jalankan dari editor atau menu dalam Sheet
   ========================================================= */

/** Isi KOD KHAS untuk murid yang kodnya masih kosong. Kod sedia ada TIDAK diubah. */
function janaKodKhas() {
  const d = bacaSheet(), c = d.col;
  const ada = {};
  d.values.slice(1).forEach(row => { const k = normKod(row[c.kod]); if (k) ada[k] = 1; });
  let n = 0;
  const range = d.sh.getRange(2, c.kod + 1, Math.max(1, d.values.length - 1), 1);
  const out = range.getValues();
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    if (!String(row[c.ic]).trim() || normKod(row[c.kod])) continue;
    let k;
    do { k = kodRawak(); } while (ada[k]);
    ada[k] = 1;
    out[r - 1][0] = k;
    n++;
  }
  d.sh.getRange(2, c.kod + 1, out.length, 1).setNumberFormat('@').setValues(out);
  log_('Kod khas baharu dijana: ' + n);
  return n;
}

/** Jana semula SEMUA kod khas (kod lama tidak boleh dipakai lagi). Guna dengan berhati-hati. */
function janaSemulaSemuaKod() {
  const ui = uiOrNull_();
  if (ui) {
    const ans = ui.alert('Jana semula SEMUA kod?', 'Semua kod lama akan diganti dan tidak boleh digunakan lagi. Teruskan?', ui.ButtonSet.YES_NO);
    if (ans !== ui.Button.YES) return 0;
  }
  const d = bacaSheet(), c = d.col;
  const ada = {}, out = [];
  for (let r = 1; r < d.values.length; r++) {
    if (!String(d.values[r][c.ic]).trim()) { out.push([d.values[r][c.kod]]); continue; }
    let k;
    do { k = kodRawak(); } while (ada[k]);
    ada[k] = 1;
    out.push([k]);
  }
  if (out.length) d.sh.getRange(2, c.kod + 1, out.length, 1).setNumberFormat('@').setValues(out);
  log_('Semua kod dijana semula: ' + out.length);
  return out.length;
}

function kodRawak() {
  let s = '';
  for (let i = 0; i < KOD_PANJANG; i++) s += KOD_HURUF.charAt(Math.floor(Math.random() * KOD_HURUF.length));
  return s;
}

/** Menu dalam Google Sheet (hanya muncul jika skrip dibuka dari Sheet: Extensions → Apps Script). */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🚗 Dismissal Card')
    .addItem('Jana kod khas (yang kosong sahaja)', 'janaKodKhas')
    .addItem('Semak sistem', 'ujiSistem')
    .addSeparator()
    .addItem('Jana semula SEMUA kod…', 'janaSemulaSemuaKod')
    .addToUi();
}

/* =========================================================
   CHOP RASMI
   ========================================================= */
function getChop() {
  const cache = CacheService.getScriptCache();
  const c = cacheGetBig(cache, 'chop');
  if (c) return c;
  const id = extractId(CHOP_FILE_ID);
  if (!id || id.indexOf('TAMPAL') === 0) throw new Error('CHOP_FILE_ID belum diisi');
  const b64 = Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes());
  cachePutBig(cache, 'chop', b64, 21600);
  return b64;
}

/* =========================================================
   DRIVE (PILIHAN): PDF ikut No. IC dalam folder kelas
   ========================================================= */
const INDEX_TTL_SEC = 600;

function adaFolder() {
  const id = extractId(ROOT_FOLDER_ID);
  return !!id && id.indexOf('TAMPAL') !== 0;
}

function cariPdf(ic) {
  if (!adaFolder()) return null;
  try {
    let idx = getIndex(false);
    let id = idx.m[ic];
    if (!id && (Date.now() - idx.t) / 1000 > 60) { idx = getIndex(true); id = idx.m[ic]; }
    if (!id) return null;
    const f = DriveApp.getFileById(id);
    return f.isTrashed() ? null : f;
  } catch (err) {
    return null;
  }
}

function getIndex(force) {
  const cache = CacheService.getScriptCache();
  if (!force) { const c = cacheGetBig(cache, 'idx'); if (c) return JSON.parse(c); }
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const idx = buildIndex();
    cachePutBig(cache, 'idx', JSON.stringify({ t: idx.t, m: idx.m }), INDEX_TTL_SEC);
    return idx;
  } finally { lock.releaseLock(); }
}

function buildIndex() {
  const root = DriveApp.getFolderById(extractId(ROOT_FOLDER_ID));
  const q = "trashed = false and mimeType = 'application/pdf'";
  const idx = { t: Date.now(), m: {}, n: 0, tanpaIc: [] };
  const masa = {};
  const scan = (folder, kelas) => {
    const it = folder.searchFiles(q);
    while (it.hasNext()) {
      const f = it.next();
      idx.n++;
      const k = keyFromName(f.getName());
      if (!k) { if (idx.tanpaIc.length < 20) idx.tanpaIc.push(kelas + ' / ' + f.getName()); continue; }
      const t = f.getLastUpdated().getTime();
      if (masa[k] && masa[k] >= t) continue; // simpan yang terbaru
      masa[k] = t;
      idx.m[k] = f.getId();
    }
  };
  scan(root, '-');
  const folders = root.getFolders();
  while (folders.hasNext()) { const fd = folders.next(); scan(fd, fd.getName()); }
  return idx;
}

/* =========================================================
   FORMAT
   ========================================================= */
const PASPORT_RE = /^[A-Z]{1,2}\d{6,9}$/;

/** IC 12 digit atau No. pasport. Pulangkan null jika format salah. */
function normKey(raw) {
  const s = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^\d{12}$/.test(s)) return s;
  if (PASPORT_RE.test(s)) return s;
  return null;
}

/** Kod khas: huruf & nombor sahaja, tanpa beza huruf besar/kecil. */
function normKod(raw) {
  const s = String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length >= 4 && s.length <= 20 ? s : '';
}

function icFromName(name) {
  const m = String(name).match(/(?:^|\D)(\d{6})-?(\d{2})-?(\d{4})(?!\d)/);
  return m ? m[1] + m[2] + m[3] : null;
}

function keyFromName(name) {
  const ic = icFromName(name);
  if (ic) return ic;
  const tokens = String(name).replace(/\.pdf$/i, '').split(/[\s_.,()-]+/);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].toUpperCase();
    if (PASPORT_RE.test(t)) return t;
  }
  return null;
}

/** Terima ID sahaja atau link penuh (Sheet / folder / fail Drive). */
function extractId(v) {
  const s = String(v || '').trim();
  const m = s.match(/\/(?:d|folders)\/([A-Za-z0-9_-]{10,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : s;
}

/* ---- Cache: satu nilai dihadkan 100KB, jadi nilai besar dipecah ---- */
function cachePutBig(cache, key, str, ttl) {
  const size = 90000, n = Math.max(1, Math.ceil(str.length / size)), o = {};
  for (let i = 0; i < n; i++) o[key + '_' + i] = str.substr(i * size, size);
  o[key + '_n'] = String(n);
  cache.putAll(o, ttl);
}
function cacheGetBig(cache, key) {
  const n = Number(cache.get(key + '_n') || 0);
  if (!n) return null;
  const keys = [];
  for (let i = 0; i < n; i++) keys.push(key + '_' + i);
  const parts = cache.getAll(keys);
  let s = '';
  for (let i = 0; i < n; i++) { if (parts[keys[i]] == null) return null; s += parts[keys[i]]; }
  return s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function uiOrNull_() { try { return SpreadsheetApp.getUi(); } catch (e) { return null; } }
function log_(msg) {
  Logger.log(msg);
  const ui = uiOrNull_();
  if (ui) { try { SpreadsheetApp.getActive().toast(msg, 'Dismissal Card', 8); } catch (e) {} }
}

/* =========================================================
   SEMAK SISTEM — jalankan dari editor (beri kebenaran Sheet & Drive)
   ========================================================= */
function ujiSistem() {
  const L = [];
  L.push('Akaun skrip: ' + Session.getEffectiveUser().getEmail());

  const d = bacaSheet(), c = d.col;
  L.push('Sheet: "' + d.sh.getParent().getName() + '" / tab "' + d.sh.getName() + '"');
  L.push('Lajur → IC: ' + (c.ic + 1) + ', NAMA: ' + (c.nama + 1) + ', KELAS: ' + (c.kelas + 1) +
         ', KOD KHAS: ' + (c.kod + 1) + ', NAMA KAD: ' + (c.namaKad >= 0 ? c.namaKad + 1 : 'tiada') +
         ', TARIKH CETAK: ' + (c.cetak >= 0 ? c.cetak + 1 : 'tiada'));

  let murid = 0, tanpaKod = 0, icSalah = [], kodSama = {}, icSama = {};
  const kiraKelas = {};
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    if (!String(row[c.ic]).trim()) continue;
    murid++;
    const ic = normKey(row[c.ic]);
    if (!ic) icSalah.push('baris ' + (r + 1) + ': ' + row[c.ic]);
    else icSama[ic] = (icSama[ic] || 0) + 1;
    const k = normKod(row[c.kod]);
    if (!k) tanpaKod++; else kodSama[k] = (kodSama[k] || 0) + 1;
    const kl = String(row[c.kelas]).trim() || '(tiada kelas)';
    kiraKelas[kl] = (kiraKelas[kl] || 0) + 1;
  }
  L.push('Murid: ' + murid);
  Object.keys(kiraKelas).sort().forEach(k => L.push('  ' + k + ': ' + kiraKelas[k]));
  if (tanpaKod) L.push('⚠ ' + tanpaKod + ' murid belum ada KOD KHAS → jalankan janaKodKhas');
  if (icSalah.length) L.push('⚠ No. IC format salah (parent TIDAK boleh guna): ' + icSalah.slice(0, 15).join('; '));
  const dupIc = Object.keys(icSama).filter(k => icSama[k] > 1);
  if (dupIc.length) L.push('⚠ No. IC berulang: ' + dupIc.join(', '));
  const dupKod = Object.keys(kodSama).filter(k => kodSama[k] > 1);
  if (dupKod.length) L.push('ℹ Kod khas sama digunakan lebih sekali: ' + dupKod.join(', '));

  try { const ch = getChop(); L.push('Chop rasmi: OK (' + Math.round(ch.length * 0.75 / 1024) + ' KB)'); }
  catch (e) { L.push('⚠ Chop rasmi: ' + e.message + ' → kad TIDAK akan dikeluarkan'); }

  if (adaFolder()) {
    const idx = buildIndex();
    cachePutBig(CacheService.getScriptCache(), 'idx', JSON.stringify({ t: idx.t, m: idx.m }), INDEX_TTL_SEC);
    L.push('Drive: ' + idx.n + ' PDF, ' + Object.keys(idx.m).length + ' ada No. IC');
    if (idx.tanpaIc.length) L.push('⚠ PDF tanpa No. IC pada nama: ' + idx.tanpaIc.join('; '));
  } else {
    L.push('Drive: tidak digunakan (kad dijana terus dari data Sheet)');
  }

  L.forEach(s => Logger.log(s));
  const ui = uiOrNull_();
  if (ui) { try { ui.alert('Semak sistem', L.join('\n'), ui.ButtonSet.OK); } catch (e) {} }
}
