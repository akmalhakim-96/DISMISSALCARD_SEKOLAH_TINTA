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
const CHOP_FILE_ID = 'https://drive.google.com/file/d/1_XPHmODuaAhGnLVT9qLtvS86zpsUQWfh/view';

// 4) PILIHAN: link atau ID folder induk Dismissal Card dalam Drive.
//    Biarkan seperti ini jika mahu portal jana kad sendiri dari data Sheet.
const ROOT_FOLDER_ID = 'https://drive.google.com/drive/folders/1Ld_mrGhQeOtZAro6e8RhoDQsxxRltUm_';

// Had keselamatan: jika terlalu banyak cubaan salah dari semua pengguna dalam
// 10 minit, sistem berehat sebentar (elak orang cuba teka kod secara automatik).
const MAX_MISSES_PER_10MIN = 150;

const KOD_PANJANG = 6;
const KOD_HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // tiada O/0/I/1/L supaya tak keliru
const TZ = 'Asia/Kuala_Lumpur';
// Kod keluarga: adik-beradik yang berkongsi KOD KHAS yang sama dapat semua kad sekali gus
const KELUARGA_MIN_KOD = 6;   // kod lebih pendek tidak dikira kod keluarga (elak kod mudah seperti 1111)
const KELUARGA_MAKS = 6;      // lebih daripada ini = dianggap kesilapan, beri kad murid itu sahaja

/* =========================================================
   WEB APP
   ========================================================= */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'config') return json({ ok: true, config: getConfigPublic() });
  if (p.action === 'logo') return json(getLogo());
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

  // Satu phone untuk satu murid pada satu masa
  const dev = String(p.dev || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);

  // Semakan ringan dari Kad Digital (phone parent): sahkan kod masih betul & phone ini masih pemilik
  if (p.semak === '1') {
    if (dev) {
      const o = pemilikPeranti(ic);
      if (o && o.d !== dev) {
        return json({ ok: false, error: 'moved', masa: Utilities.formatDate(new Date(o.t), TZ, 'dd/MM/yyyy HH:mm') });
      }
      if (!o) tuntutPeranti(ic, dev);
    }
    return json({ ok: true, nama: murid.nama, namaKad: murid.namaKad || murid.nama, kelas: murid.kelas,
                  adik: murid.adik.map(ringkas_) });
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

  // Adik-beradik dengan kod keluarga yang sama
  out.adik = murid.adik.map(a => {
    const o = ringkas_(a);
    const f = cariPdf(a.ic);
    if (f) o.pdf = Utilities.base64Encode(f.getBlob().getBytes());
    return o;
  });

  // phone ini jadi pemilik (semua adik-beradik); phone lain akan log keluar
  if (dev) [murid].concat(murid.adik).forEach(m => tuntutPeranti(m.ic, dev));
  [murid].concat(murid.adik).forEach(catatCetak);
  return json(out);
}

/* =========================================================
   PERANTI (satu phone untuk satu murid)
   ========================================================= */
function pemilikPeranti(ic) {
  const v = PropertiesService.getScriptProperties().getProperty('dev_' + ic);
  try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
function tuntutPeranti(ic, dev) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    PropertiesService.getScriptProperties().setProperty('dev_' + ic, JSON.stringify({ d: dev, t: Date.now() }));
  } catch (e) {
    // abaikan: jika gagal, semakan seterusnya akan cuba lagi
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}
/** Menu: lepaskan semua phone (semua parent perlu masukkan IC + Kod Khas semula). */
function resetSemuaPeranti() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Log keluar semua phone?', 'Semua Kad Digital dalam phone parent akan perlu dimasukkan semula (IC + Kod Khas). Teruskan?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const props = PropertiesService.getScriptProperties();
  const keys = props.getKeys().filter(k => k.indexOf('dev_') === 0);
  keys.forEach(k => props.deleteProperty(k));
  ui.alert(keys.length + ' rekod phone dipadam.');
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

/** Cari baris yang IC DAN kod khasnya sepadan. Adik-beradik (kod sama) dalam .adik */
function cariMurid(ic, kod) {
  const d = bacaSheet(), c = d.col;
  const rekod = r => {
    const row = d.values[r];
    return {
      ic: normKey(row[c.ic]),
      baris: r + 1,
      nama: String(row[c.nama]).trim(),
      namaKad: c.namaKad >= 0 ? String(row[c.namaKad]).trim() : '',
      kelas: String(row[c.kelas]).trim(),
      sh: d.sh,
      lajurCetak: c.cetak
    };
  };
  let utama = -1;
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    if (normKey(row[c.ic]) !== ic) continue;
    const k = normKod(row[c.kod]);
    if (!k || k !== kod) continue;
    utama = r; break;
  }
  if (utama < 0) return null;
  const m = rekod(utama);
  m.adik = [];
  if (kod.length >= KELUARGA_MIN_KOD) {
    const lain = [];
    for (let r = 1; r < d.values.length; r++) {
      if (r === utama) continue;
      const row = d.values[r];
      const icLain = normKey(row[c.ic]);
      if (!icLain || icLain === ic || normKod(row[c.kod]) !== kod) continue;
      lain.push(rekod(r));
    }
    if (lain.length + 1 <= KELUARGA_MAKS) m.adik = lain;
  }
  return m;
}
const ringkas_ = m => ({ ic: m.ic, nama: m.nama, namaKad: m.namaKad || m.nama, kelas: m.kelas });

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
  const ada = {}, out = [], ganti = {};   // ganti: kod keluarga lama -> kod baharu (adik-beradik kekal sama)
  const kira = {};
  d.values.slice(1).forEach(row => { const k = normKod(row[c.kod]); if (k) kira[k] = (kira[k] || 0) + 1; });
  for (let r = 1; r < d.values.length; r++) {
    if (!String(d.values[r][c.ic]).trim()) { out.push([d.values[r][c.kod]]); continue; }
    const lama = normKod(d.values[r][c.kod]);
    const keluarga = lama && lama.length >= KELUARGA_MIN_KOD && kira[lama] > 1;
    if (keluarga && ganti[lama]) { out.push([ganti[lama]]); continue; }
    let k;
    do { k = kodRawak(); } while (ada[k]);
    ada[k] = 1;
    if (keluarga) ganti[lama] = k;
    out.push([k]);
  }
  if (out.length) d.sh.getRange(2, c.kod + 1, out.length, 1).setNumberFormat('@').setValues(out);
  log_('Semua kod dijana semula: ' + out.length);
  return out.length;
}

/** Menu: beri satu Kod Khas baharu yang sama kepada baris adik-beradik yang dipilih. */
function satukanKodKeluarga() {
  const ui = SpreadsheetApp.getUi();
  const d = bacaSheet(), c = d.col;
  const sel = SpreadsheetApp.getActiveSpreadsheet().getActiveRangeList();
  if (!sel || SpreadsheetApp.getActiveSheet().getName() !== d.sh.getName()) {
    ui.alert('Pilih baris adik-beradik dalam tab ' + d.sh.getName() + ' dahulu (tekan Ctrl/⌘ untuk pilih lebih dari satu baris).');
    return;
  }
  const baris = {};
  sel.getRanges().forEach(rg => { for (let r = rg.getRow(); r < rg.getRow() + rg.getNumRows(); r++) if (r >= 2) baris[r] = 1; });
  const senarai = Object.keys(baris).map(Number).filter(r => r - 1 < d.values.length && String(d.values[r - 1][c.ic]).trim());
  if (senarai.length < 2) { ui.alert('Pilih sekurang-kurangnya 2 baris murid (adik-beradik).'); return; }
  if (senarai.length > KELUARGA_MAKS) { ui.alert('Maksimum ' + KELUARGA_MAKS + ' murid untuk satu kod keluarga.'); return; }
  const nama = senarai.map(r => '• ' + d.values[r - 1][c.nama] + ' (' + d.values[r - 1][c.kelas] + ')').join('\n');
  if (ui.alert('Satukan kod adik-beradik?', nama + '\n\nSemua murid di atas akan diberi SATU Kod Khas baharu yang sama. Kod lama mereka tidak sah lagi.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const ada = {};
  d.values.slice(1).forEach(row => { const k = normKod(row[c.kod]); if (k) ada[k] = 1; });
  let k;
  do { k = kodRawak(); } while (ada[k]);
  senarai.forEach(r => d.sh.getRange(r, c.kod + 1).setNumberFormat('@').setValue(k));
  ui.alert('Kod keluarga: ' + k + '\n\nBeri kod ini kepada ibu bapa. Masukkan IC mana-mana seorang anak + kod ini untuk dapat semua kad.');
}

/** Menu: senaraikan semua kod yang dikongsi lebih dari seorang murid. */
function semakKodBertindih() {
  const d = bacaSheet(), c = d.col, kump = {};
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r], k = normKod(row[c.kod]);
    if (!k || !String(row[c.ic]).trim()) continue;
    (kump[k] = kump[k] || []).push(row[c.nama] + ' (' + row[c.kelas] + ')');
  }
  const lap = Object.keys(kump).filter(k => kump[k].length > 1).map(k => {
    const n = kump[k].length;
    const nota = k.length < KELUARGA_MIN_KOD ? '  ⚠ kod terlalu pendek: TIDAK dikira kod keluarga'
               : n > KELUARGA_MAKS ? '  ⚠ lebih ' + KELUARGA_MAKS + ' murid: TIDAK dikira kod keluarga' : '';
    return k + nota + '\n' + kump[k].map(x => '   • ' + x).join('\n');
  });
  const teks = lap.length ? lap.length + ' kod dikongsi. Pastikan setiap kumpulan memang adik-beradik:\n\n' + lap.join('\n\n')
                          : 'Tiada kod yang dikongsi. Setiap murid ada kod sendiri.';
  Logger.log(teks);
  const ui = uiOrNull_();
  if (ui) ui.alert('Kod keluarga / bertindih', teks, ui.ButtonSet.OK);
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
    .addItem('Tetapkan kata laluan admin…', 'tetapkanKataLaluanAdmin')
    .addSeparator()
    .addItem('👨‍👩‍👧 Satukan kod adik-beradik (baris dipilih)', 'satukanKodKeluarga')
    .addItem('👨‍👩‍👧 Semak kod keluarga / bertindih', 'semakKodBertindih')
    .addSeparator()
    .addItem('Jana semula SEMUA kod…', 'janaSemulaSemuaKod')
    .addItem('Log keluar semua phone parent…', 'resetSemuaPeranti')
    .addToUi();
}

/* =========================================================
   LAMAN ADMIN (admin.html)
   Tetapan portal disimpan dalam Script Properties (bukan dalam repo).
   Kata laluan admin: menu "Tetapkan kata laluan admin…" dalam Sheet,
   atau Project Settings → Script properties → ADMIN_PASSWORD.
   ========================================================= */
const ADMIN_MAX_SALAH = 8;          // cubaan salah dalam 15 minit sebelum dikunci
const LANG_KOD = ['en', 'ms', 'ar'];
const TEKS_KUNCI = ['heroTitle', 'heroText', 'noticeFormTitle', 'noticeForm', 'noticePrint', 'tncTitle', 'returnLabel', 'warn'];

function doPost(e) {
  let body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return json({ ok: false, error: 'format' }); }

  const props = PropertiesService.getScriptProperties();
  const pass = props.getProperty('ADMIN_PASSWORD');
  if (!pass) return json({ ok: false, error: 'nopass' });

  const cache = CacheService.getScriptCache();
  const salah = Number(cache.get('adminSalah') || 0);
  if (salah >= ADMIN_MAX_SALAH) return json({ ok: false, error: 'locked' });
  if (String(body.pass || '') !== pass) {
    cache.put('adminSalah', String(salah + 1), 900);
    Utilities.sleep(800);
    return json({ ok: false, error: 'wrongpass' });
  }

  try {
    switch (body.action) {
      case 'login':
        return json({ ok: true, config: getConfig() });
      case 'save':
        return json({ ok: true, config: simpanConfig(body.config) });
      case 'translate':
        return json({ ok: true, hasil: terjemah(body.texts, body.dari || 'en') });
      case 'logo':
        return json({ ok: true, config: simpanLogo(body.data, body.shape) });
      case 'logoReset':
        return json({ ok: true, config: buangLogo() });
      default:
        return json({ ok: false, error: 'action' });
    }
  } catch (err) {
    return json({ ok: false, error: 'server', mesej: String(err.message || err) });
  }
}

function getConfig() {
  const s = PropertiesService.getScriptProperties().getProperty('CONFIG');
  try { return s ? JSON.parse(s) : {}; } catch (e) { return {}; }
}

function getConfigPublic() {
  const cache = CacheService.getScriptCache();
  const c = cache.get('configPub');
  if (c) return JSON.parse(c);
  const cfg = getConfig();
  cache.put('configPub', JSON.stringify(cfg), 600);
  return cfg;
}

function putConfig(cfg) {
  const s = JSON.stringify(cfg);
  if (s.length > 8500) throw new Error('Teks terlalu panjang (' + s.length + ' aksara). Pendekkan sedikit.');
  PropertiesService.getScriptProperties().setProperty('CONFIG', s);
  CacheService.getScriptCache().remove('configPub');
  return cfg;
}

function teks_(v, max) { return String(v == null ? '' : v).slice(0, max || 600); }
function multi_(o, max) {
  const out = {};
  LANG_KOD.forEach(l => { out[l] = teks_(o && o[l], max).trim(); });
  return out;
}

/** Bersihkan tetapan dari admin sebelum disimpan. */
function simpanConfig(c) {
  c = c || {};
  const old = getConfig();
  const cfg = {
    year: teks_(c.year, 12).trim(),
    cardTitle: teks_(c.cardTitle, 40).trim(),
    logoShape: c.logoShape === 'round' ? 'round' : 'original',
    logoVer: old.logoVer || 0,
    printBack: c.printBack !== false,
    address: teks_(c.address, 500).trim(),
    text: {},
    terms: []
  };
  TEKS_KUNCI.forEach(k => { cfg.text[k] = multi_(c.text && c.text[k], 600); });
  (Array.isArray(c.terms) ? c.terms : []).slice(0, 10).forEach(t => { cfg.terms.push(multi_(t, 500)); });
  return putConfig(cfg);
}

/** Terjemah senarai teks dari English (atau BM) ke bahasa lain. */
function terjemah(texts, dari) {
  texts = (Array.isArray(texts) ? texts : []).slice(0, 60);
  const ke = LANG_KOD.filter(l => l !== dari);
  return texts.map(s => {
    const o = {}; o[dari] = s;
    ke.forEach(l => {
      if (!String(s || '').trim()) { o[l] = ''; return; }
      // Lindungi **tebal** supaya tanda tidak rosak semasa terjemahan
      const parts = String(s).split(/(\*\*.+?\*\*)/g);
      o[l] = parts.map(p => {
        if (!p.trim()) return p;
        const m = p.match(/^\*\*(.+)\*\*$/);
        const tr = LanguageApp.translate(m ? m[1] : p, dari, l);
        return m ? '**' + tr + '**' : tr;
      }).join('');
    });
    return o;
  });
}

/** Simpan logo (PNG base64) ke Drive dan naikkan versi supaya portal muat logo baharu. */
function simpanLogo(b64, shape) {
  const data = String(b64 || '').replace(/^data:image\/\w+;base64,/, '');
  if (!data || data.length > 1400000) throw new Error('Logo terlalu besar (maksimum ±1 MB)');
  const props = PropertiesService.getScriptProperties();
  const blob = Utilities.newBlob(Utilities.base64Decode(data), 'image/png', 'dismissal-logo.png');
  const lama = props.getProperty('LOGO_ID');
  const f = DriveApp.createFile(blob);
  props.setProperty('LOGO_ID', f.getId());
  if (lama) { try { DriveApp.getFileById(lama).setTrashed(true); } catch (e) {} }
  CacheService.getScriptCache().remove('logo_n');
  const cfg = getConfig();
  cfg.logoVer = Date.now();
  cfg.logoShape = shape === 'round' ? 'round' : 'original';
  return putConfig(cfg);
}

function buangLogo() {
  const props = PropertiesService.getScriptProperties();
  const lama = props.getProperty('LOGO_ID');
  if (lama) { try { DriveApp.getFileById(lama).setTrashed(true); } catch (e) {} }
  props.deleteProperty('LOGO_ID');
  CacheService.getScriptCache().remove('logo_n');
  const cfg = getConfig();
  cfg.logoVer = 0;
  cfg.logoShape = 'original';
  return putConfig(cfg);
}

function getLogo() {
  const cache = CacheService.getScriptCache();
  const c = cacheGetBig(cache, 'logo');
  if (c) return { ok: true, data: c };
  const id = PropertiesService.getScriptProperties().getProperty('LOGO_ID');
  if (!id) return { ok: false };
  try {
    const b64 = Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes());
    cachePutBig(cache, 'logo', b64, 21600);
    return { ok: true, data: b64 };
  } catch (e) { return { ok: false }; }
}

/** Menu Sheet: tetapkan / tukar kata laluan admin. */
function tetapkanKataLaluanAdmin() {
  const ui = uiOrNull_();
  if (!ui) { Logger.log('Buka dari menu Sheet: 🚗 Dismissal Card → Tetapkan kata laluan admin…'); return; }
  const r = ui.prompt('Kata laluan admin', 'Masukkan kata laluan baharu untuk laman admin (sekurang-kurangnya 8 aksara):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const p = r.getResponseText().trim();
  if (p.length < 8) { ui.alert('Kata laluan terlalu pendek. Sekurang-kurangnya 8 aksara.'); return; }
  PropertiesService.getScriptProperties().setProperty('ADMIN_PASSWORD', p);
  CacheService.getScriptCache().remove('adminSalah');
  ui.alert('Kata laluan admin telah disimpan.');
}

/* =========================================================
   CHOP RASMI
   ========================================================= */
function getChop() {
  const cache = CacheService.getScriptCache();
  const id = extractId(CHOP_FILE_ID);
  if (!id || id.indexOf('TAMPAL') === 0) throw new Error('CHOP_FILE_ID belum diisi');
  const key = 'chop' + id.slice(-8); // tukar fail chop → cache baharu
  const c = cacheGetBig(cache, key);
  if (c) return c;
  const b64 = Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes());
  cachePutBig(cache, key, b64, 21600);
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

  L.push(PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD')
    ? 'Laman admin: kata laluan sudah ditetapkan'
    : '⚠ Laman admin: kata laluan belum ditetapkan (menu 🚗 Dismissal Card → Tetapkan kata laluan admin…)');

  L.forEach(s => Logger.log(s));
  const ui = uiOrNull_();
  if (ui) { try { ui.alert('Semak sistem', L.join('\n'), ui.ButtonSet.OK); } catch (e) {} }
}
