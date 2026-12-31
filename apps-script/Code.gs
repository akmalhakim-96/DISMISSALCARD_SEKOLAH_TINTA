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
const MAX_MISSES_PER_10MIN = 1500;   // had keseluruhan (perlindungan serangan), semua orang
const MAX_SALAH_SEORANG = 10;        // had cubaan salah bagi SATU No. IC dalam 10 minit
const SHEET_CACHE_SEC = 60;          // bacaan Sheet disimpan sekejap (semakan Kad Digital & app guru)

const KOD_PANJANG = 6;
const KOD_HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // tiada O/0/I/1/L supaya tak keliru
const TZ = 'Asia/Kuala_Lumpur';
// Link portal (digunakan dalam emel kepada ibu bapa)
const PORTAL_URL = 'https://dismissal.sekolahtinta.my/';
// Kod keluarga: adik-beradik yang berkongsi KOD KHAS yang sama dapat semua kad sekali gus
const KELUARGA_MIN_KOD = 1;   // admin bebas guna kod apa-apa panjang (naikkan nombor ini jika mahu had)
const KELUARGA_MAKS = 6;      // lebih daripada ini = dianggap kesilapan, beri kad murid itu sahaja

/* =========================================================
   WEB APP
   ========================================================= */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'config') return json({ ok: true, config: getConfigPublic() });
  if (p.action === 'notis') return json(notis_(p.e));
  if (p.action === 'logo') return json(getLogo());
  const ic = normKey(String(p.ic || ''));
  const kod = normKod(String(p.kod || ''));
  if (!ic || !kod) return json({ ok: false, error: 'format' });

  if (terlaluSalah_(ic)) return json({ ok: false, error: 'busy' });

  let murid;
  try {
    murid = cariMurid(ic, kod, p.semak === '1');   // semakan ringan guna bacaan cache
  } catch (err) {
    return json({ ok: false, error: 'setup', mesej: String(err.message || err) });
  }
  if (!murid) {
    catatSalah_(ic);
    Utilities.sleep(700); // perlahankan cubaan teka
    return json({ ok: false, error: 'notfound' });
  }

  // Satu telefon utama (kekal) + satu telefon sementara (sah sehingga 12 malam)
  const dev = String(p.dev || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);

  // Semakan ringan dari Kad Digital (phone parent): sahkan kod masih betul & phone ini masih pemilik
  if (p.semak === '1') {
    if (dev) {
      const o = pemilikPeranti(ic);
      if (!o) masukPeranti_([ic], dev);
      else if (!statusPeranti_(o, dev)) return json(perantiTutup_(o, dev));
    }
    return json({ ok: true, nama: murid.nama, namaKad: murid.namaKad || murid.nama, kelas: murid.kelas,
                  plat: murid.plat.map(cantikPlat), pinAda: pinAda_(murid), qr: qrHariIni_(murid.kod, ic), tidakHadir: thHariIni_(murid),
                  peranti: ringkasPeranti_(ic, dev), adik: murid.adik.map(ringkas_) });
  }

  // Muat turun semula dari Kad Saya: telefon yang sudah log keluar tidak boleh masuk semula tanpa Kod Khas ditaip
  if (p.muat === '1' && dev) {
    const o = pemilikPeranti(ic);
    if (o && !statusPeranti_(o, dev)) return json(perantiTutup_(o, dev));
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
    plat: murid.plat.map(cantikPlat),
    pinAda: pinAda_(murid),
    qr: qrHariIni_(murid.kod, ic),
    tidakHadir: thHariIni_(murid),
    qrKad: qrKad_(murid.kod, ic, murid.noKad),
    noKad: murid.noKad,
    tarikh: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'),
    chop: chop
  };

  const pdf = cariPdf(ic);
  if (pdf) out.pdf = Utilities.base64Encode(pdf.getBlob().getBytes());

  // Adik-beradik dengan kod keluarga yang sama
  out.adik = murid.adik.map(a => {
    const o = ringkas_(a);
    o.qrKad = qrKad_(murid.kod, a.ic, murid.noKad);
    o.noKad = murid.noKad;
    const f = cariPdf(a.ic);
    if (f) o.pdf = Utilities.base64Encode(f.getBlob().getBytes());
    return o;
  });

  // telefon pertama = utama; telefon lain = sementara (menggantikan telefon sementara sebelum ini)
  if (dev) {
    masukPeranti_([murid].concat(murid.adik).map(m => m.ic), dev);
    out.peranti = ringkasPeranti_(ic, dev);
  }
  [murid].concat(murid.adik).forEach(catatCetak);
  return json(out);
}

/* =========================================================
   PERANTI: satu telefon utama + satu telefon sementara setiap murid
   Rekod dev_<ic> = { d: telefon utama, t: masa, s: telefon sementara, st: masa sementara log masuk }.
   - Utama: telefon pertama log masuk, atau telefon yang cipta PIN. Tidak log keluar bila orang lain log masuk.
   - Sementara: sah pada hari log masuk sahaja (tamat 12 malam). Satu pada satu masa: yang baharu ganti yang lama.
   - Tukar utama: PIN + "Jadikan telefon utama". Telefon utama lama menjadi sementara.
   ========================================================= */
function pemilikPeranti(ic) {
  const v = PropertiesService.getScriptProperties().getProperty('dev_' + ic);
  try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
function hariMasa_(t) { return Utilities.formatDate(new Date(t), TZ, 'yyyy-MM-dd'); }
function sementaraAktif_(o) { return !!(o && o.s && o.st && hariMasa_(o.st) === hariIni_()); }
/** 'utama' | 'sementara' | '' (tidak sah) */
function statusPeranti_(o, dev) {
  if (!o || !dev) return '';
  if (o.d === dev) return 'utama';
  return o.s === dev && sementaraAktif_(o) ? 'sementara' : '';
}
function perantiTutup_(o, dev) {
  if (o.s === dev) return { ok: false, error: 'tamat' };
  return { ok: false, error: 'moved', masa: sementaraAktif_(o) ? Utilities.formatDate(new Date(o.st), TZ, 'dd/MM/yyyy HH:mm') : '' };
}
/** Untuk paparan: u = telefon ini utama; l = masa telefon sementara lain log masuk hari ini. */
function ringkasPeranti_(ic, dev) {
  const o = pemilikPeranti(ic);
  if (!o || !dev) return null;
  const u = o.d === dev;
  return { u: u, l: u && sementaraAktif_(o) ? Utilities.formatDate(new Date(o.st), TZ, 'HH:mm') : '' };
}
/** Ubah rekod peranti beberapa murid dengan kunci. fn(rekod|null) → rekod baharu. */
function ubahPeranti_(ics, fn) {
  const lock = LockService.getScriptLock(), props = PropertiesService.getScriptProperties();
  try {
    lock.waitLock(5000);
    ics.forEach(ic => {
      const baru = fn(pemilikPeranti(ic));
      if (baru) props.setProperty('dev_' + ic, JSON.stringify(baru));
    });
    return true;
  } catch (e) {
    return false;   // semakan seterusnya akan cuba lagi
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}
function masukPeranti_(ics, dev) {
  const kini = Date.now();
  return ubahPeranti_(ics, o => {
    if (!o) return { d: dev, t: kini };
    if (o.d === dev) { o.t = kini; return o; }
    o.s = dev; o.st = kini;
    return o;
  });
}
function jadiUtama_(ics, dev) {
  const kini = Date.now();
  return ubahPeranti_(ics, o => !o ? { d: dev, t: kini } : o.d === dev ? o : { d: dev, t: kini, s: o.d, st: kini });
}
const devBersih_ = v => String(v || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);

/** Ibu bapa: { action:'utama', ic, kod, pin, dev } → telefon ini jadi telefon utama (perlu PIN). */
function setUtama_(body) {
  const dev = devBersih_(body.dev);
  if (!dev) return { ok: false, error: 'format' };
  const r = simpanPlat_({ ic: body.ic, kod: body.kod, pin: body.pin, semakPin: true, wajibAda: true });
  if (!r.ok) return r;
  const m = cariMurid(normKey(String(body.ic)), normKod(String(body.kod)));
  if (!jadiUtama_([m].concat(m.adik).map(x => x.ic), dev)) return { ok: false, error: 'busy' };
  return { ok: true, peranti: ringkasPeranti_(m.ic, dev) };
}
/** Telefon utama: { action:'keluarkan', ic, kod, dev } → log keluar telefon sementara. */
function keluarkanSementara_(body) {
  const ic = normKey(String(body.ic || '')), kod = normKod(String(body.kod || '')), dev = devBersih_(body.dev);
  if (!ic || !kod || !dev) return { ok: false, error: 'format' };
  if (terlaluSalah_(ic)) return { ok: false, error: 'busy' };
  const m = cariMurid(ic, kod);
  if (!m) { catatSalah_(ic); Utilities.sleep(700); return { ok: false, error: 'notfound' }; }
  if (statusPeranti_(pemilikPeranti(ic), dev) !== 'utama') return { ok: false, error: 'bukanutama' };
  const ok = ubahPeranti_([m].concat(m.adik).map(x => x.ic), o => o && o.d === dev ? { d: o.d, t: o.t } : null);
  return ok ? { ok: true, peranti: ringkasPeranti_(ic, dev) } : { ok: false, error: 'busy' };
}

/* =========================================================
   EMEL KEPADA IBU BAPA (Kod Khas)
   Lajur EMAIL dalam Sheet. Templat diubah di laman admin.
   ========================================================= */
const EMEL_ASAL = {
  nama: 'Sekolah Tinta',
  replyTo: '',
  subjek: 'Kod Khas Dismissal Card {TAHUN} – Sekolah Tinta',
  isi: 'Assalamualaikum dan salam sejahtera ibu bapa/penjaga,\n\n' +
       'Berikut ialah Kod Khas untuk mendapatkan **Dismissal Card {TAHUN}** bagi:\n{MURID}\n\n' +
       'Kod Khas anda: **{KOD}**\n\n' +
       'Cara mendapatkan kad:\n' +
       '1. Layari {LINK}\n' +
       '2. Masukkan No. IC anak dan Kod Khas di atas.\n' +
       '3. Tekan **Simpan ke Kad Saya**, kemudian **Muat Turun / Cetak** (kertas A4, landskap, berwarna).\n\n' +
       'Kad bercetak **WAJIB diletakkan di dashboard kereta** semasa mengambil anak. Jika anak menggunakan **transporter**, sila berikan kad bercetak kepada transporter.\n\n' +
       'Kod ini adalah **sulit dan untuk kegunaan keluarga anda sahaja**. Jangan kongsi dengan orang lain. ' +
       'Jika kad hilang atau dicuri, sila maklumkan kepada pihak sekolah dengan segera.\n\n' +
       'Terima kasih.\n\n**Student Affairs, Admin & Operations Department**\nSekolah Tinta'
};
function getEmailTpl() {
  const s = PropertiesService.getScriptProperties().getProperty('EMAIL_TPL');
  let t = {};
  try { t = s ? JSON.parse(s) : {}; } catch (e) {}
  return {
    nama: t.nama || EMEL_ASAL.nama,
    replyTo: t.replyTo || '',
    subjek: t.subjek || EMEL_ASAL.subjek,
    isi: t.isi || EMEL_ASAL.isi
  };
}
function simpanEmailTpl(e) {
  e = e || {};
  const t = {
    nama: teks_(e.nama, 60).trim(),
    replyTo: senaraiEmel_(e.replyTo)[0] || '',
    subjek: teks_(e.subjek, 200).trim(),
    isi: teks_(e.isi, 4000).trim()
  };
  PropertiesService.getScriptProperties().setProperty('EMAIL_TPL', JSON.stringify(t));
  return getEmailTpl();
}
function configAdmin_() {
  const c = getConfig();
  c.email = getEmailTpl();
  c.emailAsal = EMEL_ASAL;
  try { c.emailKuota = MailApp.getRemainingDailyQuota(); } catch (e) {}
  c.umum = umumAdmin_();
  return c;
}

const EMEL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
function senaraiEmel_(v) {
  return String(v || '').split(/[\s,;\/]+/).map(x => x.trim().toLowerCase()).filter(x => EMEL_RE.test(x));
}
function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function tahunKad_() { return String(getConfig().year || new Date().getFullYear() + 1); }
/** Gantikan penanda dalam templat. murid: [{nama, kelas}] */
function isiTemplat_(teks, kump, html) {
  const tahun = tahunKad_();
  const senarai = html
    ? kump.murid.map(m => '&bull; <b>' + esc_(m.nama) + '</b>' + (m.kelas ? ' (' + esc_(m.kelas) + ')' : '')).join('<br>')
    : kump.murid.map(m => '• ' + m.nama + (m.kelas ? ' (' + m.kelas + ')' : '')).join('\n');
  const nama = kump.murid.map(m => m.nama).join(' & ');
  const kelas = kump.murid.map(m => m.kelas).filter(String).join(', ');
  const link = html ? '<a href="' + PORTAL_URL + '" style="color:#0a3fd0">' + PORTAL_URL.replace(/^https?:\/\//, '').replace(/\/$/, '') + '</a>' : PORTAL_URL;
  let t = html ? esc_(teks) : String(teks);
  const ganti = { MURID: senarai, NAMA: html ? esc_(nama) : nama, KELAS: html ? esc_(kelas) : kelas,
                  KOD: html ? esc_(kump.kod) : kump.kod, LINK: link, TAHUN: html ? esc_(tahun) : tahun };
  t = t.replace(/\{(MURID|NAMA|KELAS|KOD|LINK|TAHUN)\}/g, (m, k) => ganti[k]);
  if (html) t = t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  else t = t.replace(/\*\*(.+?)\*\*/g, '$1');
  return t;
}
function emelHtml_(tpl, kump) {
  return '<div style="background:#f3f6fc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">' +
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e3e9f6">' +
    '<div style="background:#071a5c;padding:18px 22px;color:#ffffff">' +
    '<img src="' + PORTAL_URL + 'assets/icon-192.png" width="44" height="44" alt="" style="vertical-align:middle;border-radius:50%;background:#fff;margin-right:12px">' +
    '<span style="font-size:18px;font-weight:bold;vertical-align:middle">Dismissal Card ' + esc_(tahunKad_()) + '</span></div>' +
    '<div style="padding:22px;font-size:15px;line-height:1.6;color:#14203f">' + isiTemplat_(tpl.isi, kump, true) + '</div>' +
    '<div style="margin:0 22px 22px;padding:18px;border-radius:14px;background:#eaf1ff;text-align:center">' +
    '<div style="font-size:12px;letter-spacing:2px;color:#4a5679;font-weight:bold">KOD KHAS</div>' +
    '<div style="font-size:34px;font-weight:bold;letter-spacing:6px;color:#071a5c;margin:6px 0 14px;font-family:Consolas,Menlo,monospace">' + esc_(kump.kod) + '</div>' +
    '<a href="' + PORTAL_URL + '" style="display:inline-block;background:#0a3fd0;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:12px">Buka Portal Dismissal Card</a></div>' +
    '<div style="padding:14px 22px;background:#fff6dc;font-size:12.5px;color:#6b5200">🔒 Kod ini sulit dan untuk keluarga anda sahaja. Jangan kongsi dengan orang lain.</div>' +
    '</div></div>';
}
function hantarSatu_(tpl, kump) {
  const opt = {
    to: kump.to.join(','),
    subject: isiTemplat_(tpl.subjek, kump, false),
    body: isiTemplat_(tpl.isi, kump, false) + '\n\nKod Khas: ' + kump.kod + '\n' + PORTAL_URL,
    htmlBody: emelHtml_(tpl, kump),
    name: tpl.nama || 'Sekolah Tinta'
  };
  if (tpl.replyTo) opt.replyTo = tpl.replyTo;
  MailApp.sendEmail(opt);
}

/** Kumpulkan baris ikut (emel + kod): adik-beradik dengan emel & kod sama = 1 emel. */
function kumpulEmel_(d, pilihBaris) {
  const c = d.col, kump = {}, langkau = { tiadaEmel: 0, tiadaKod: 0, kodIB: 0 };
  const ibMap = semuaKodIB_(), ib = {};
  Object.keys(ibMap).forEach(h => { ib[ibMap[h]] = 1; });   // kod admin yang sudah ditukar oleh ibu bapa
  for (let r = 1; r < d.values.length; r++) {
    if (pilihBaris && !pilihBaris(r + 1, d.values[r])) continue;
    const row = d.values[r];
    if (!String(row[c.ic]).trim()) continue;
    const kod = normKod(row[c.kod]);
    const to = senaraiEmel_(row[c.emel]);
    if (!to.length) { langkau.tiadaEmel++; continue; }
    if (!kod) { langkau.tiadaKod++; continue; }
    if (ib[kod]) { langkau.kodIB++; continue; }   // kod admin tidak aktif: jangan hantar
    const key = to.slice().sort().join(',') + '|' + kod;
    if (!kump[key]) kump[key] = { to: to, kod: kod, murid: [], baris: [] };
    kump[key].murid.push({ nama: String(row[c.nama]).trim(), kelas: String(row[c.kelas]).trim() });
    kump[key].baris.push(r + 1);
  }
  return { senarai: Object.keys(kump).map(k => kump[k]), langkau: langkau };
}

/** Pastikan lajur EMAIL ada; cipta lajur TARIKH EMEL jika belum ada. */
function sediaLajurEmel_() {
  let d = bacaSheet();
  if (d.col.emel < 0) throw new Error('Lajur EMAIL tidak dijumpai. Tambah lajur bertajuk EMAIL dalam tab ' + d.sh.getName() + '.');
  if (d.col.emelTarikh < 0) {
    const n = d.sh.getLastColumn() + 1;
    d.sh.getRange(1, n).setValue('TARIKH EMEL').setFontWeight('bold');
    d = bacaSheet();
  }
  pasangStatusEmel_(d);
  return bacaSheet();
}

/* ---------- STATUS EMEL: amaran bila Kod Khas berubah selepas emel dihantar ---------- */
const ST_PERLU = '⚠ KOD BERUBAH – PERLU HANTAR';
const ST_BELUM = '⏳ Belum dihantar';
function hurufLajur_(i) { let s = '', n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

/** Lajur STATUS EMEL (formula, dikemas kini serta-merta bila kod diubah) + baris oren untuk yang perlu dihantar. */
function pasangStatusEmel_(d) {
  const c = d.col;
  if (c.emel < 0 || c.emelTarikh < 0) return;
  let st = c.emelStatus;
  if (st < 0) { st = d.sh.getLastColumn(); }
  const I = hurufLajur_(c.ic), E = hurufLajur_(c.emel), K = hurufLajur_(c.kod), T = hurufLajur_(c.emelTarikh), S = hurufLajur_(st);
  const kod = 'REGEXREPLACE(UPPER(' + K + '2:' + K + '&""),"[^A-Z0-9]","")';
  const f = '={"STATUS EMEL";ARRAYFORMULA(IF(' + I + '2:' + I + '="",,IF(TRIM(' + E + '2:' + E + ')="","— Tiada emel",' +
            'IF(' + kod + '="","— Tiada kod",IF(' + T + '2:' + T + '="","' + ST_BELUM + '",' +
            'IF(ISNUMBER(FIND("("&' + kod + '&")",' + T + '2:' + T + ')),"✓ Dihantar","' + ST_PERLU + '"))))))}';
  const sel = d.sh.getRange(1, st + 1);
  if (sel.getFormula() !== f) {
    if (d.sh.getMaxRows() > 1) d.sh.getRange(2, st + 1, d.sh.getMaxRows() - 1, 1).clearContent();
    sel.setFormula(f).setFontWeight('bold');
  }
  // Format bersyarat: baris oren jika perlu hantar
  const rules = d.sh.getConditionalFormatRules().filter(r => {
    const b = r.getBooleanCondition && r.getBooleanCondition();
    return !(b && String(b.getCriteriaValues()[0] || '').indexOf('KOD BERUBAH') >= 0);
  });
  const lebar = Math.max(d.sh.getLastColumn(), st + 1);
  rules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=LEFT($' + S + '2,1)="⚠"')
    .setBackground('#FFE0B2').setFontColor('#8A3B00')
    .setRanges([d.sh.getRange(2, 1, Math.max(1, d.sh.getMaxRows() - 1), lebar)]).build());
  d.sh.setConditionalFormatRules(rules);
}

/** Kira murid yang perlu dihantar emel (kod berubah / belum dihantar). */
function kiraPerluEmel_(d) {
  const c = d.col, r = { berubah: [], belum: 0 };
  if (c.emel < 0) return r;
  for (let i = 1; i < d.values.length; i++) {
    const row = d.values[i];
    if (!String(row[c.ic]).trim() || !senaraiEmel_(row[c.emel]).length) continue;
    const kod = normKod(row[c.kod]); if (!kod) continue;
    const cat = c.emelTarikh >= 0 ? String(row[c.emelTarikh] || '') : '';
    if (!cat) r.belum++;
    else if (cat.indexOf('(' + kod + ')') < 0) r.berubah.push(String(row[c.nama]).trim());
  }
  return r;
}
/** Beritahu admin (tidak hantar automatik). */
function ingatkanEmel_(tajuk) {
  try {
    const d = bacaSheet(), k = kiraPerluEmel_(d);
    if (d.col.emel < 0 || (!k.berubah.length && !k.belum)) return;
    if (d.col.emelTarikh >= 0) pasangStatusEmel_(d);
    const ui = uiOrNull_(); if (!ui) return;
    const senarai = k.berubah.slice(0, 15).map(n => '• ' + n).join('\n') + (k.berubah.length > 15 ? '\n… dan ' + (k.berubah.length - 15) + ' lagi' : '');
    ui.alert(tajuk || '📧 Emel perlu dihantar',
      (k.berubah.length ? '⚠ ' + k.berubah.length + ' murid sudah menerima emel tetapi Kod Khas mereka telah BERUBAH. Ibu bapa masih ada kod LAMA:\n' + senarai + '\n\n' : '') +
      (k.belum ? '⏳ ' + k.belum + ' murid ada emel tetapi belum pernah dihantar Kod Khas.\n\n' : '') +
      'Emel TIDAK dihantar secara automatik. Bila sedia, pilih menu:\n🚗 Dismissal Card → 📧 Hantar emel kepada yang belum dihantar / kod berubah\n\n(Baris oren dalam Sheet = perlu dihantar.)', ui.ButtonSet.OK);
  } catch (e) {}
}

/** Menu: pautan ke laman admin. */
function bukaLamanAdmin() {
  const url = PORTAL_URL + 'admin.html';
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;padding:6px 4px;line-height:1.5">' +
    '<p style="margin:0 0 12px">Laman admin untuk ubah <b>templat emel</b>, teks portal, logo dan Terma &amp; Syarat.</p>' +
    '<a href="' + url + '" target="_blank" onclick="setTimeout(function(){google.script.host.close()},300)" ' +
    'style="display:inline-block;background:#0a3fd0;color:#fff;text-decoration:none;font-weight:bold;padding:11px 20px;border-radius:10px">Buka laman admin</a>' +
    '<p style="margin:14px 0 0;font-size:12px;color:#555">' + url + '<br>Log masuk dengan kata laluan admin (menu: Tetapkan kata laluan admin…).</p></div>')
    .setWidth(420).setHeight(200);
  SpreadsheetApp.getUi().showModalDialog(html, '🔗 Laman admin');
}

/** Menu: semak status emel. */
function semakStatusEmel() {
  const d = sediaLajurEmel_(), k = kiraPerluEmel_(d), ui = SpreadsheetApp.getUi();
  if (!k.berubah.length && !k.belum) { ui.alert('✓ Semua ibu bapa yang ada emel sudah menerima Kod Khas terkini.'); return; }
  ingatkanEmel_('📧 Status emel');
}

/** Pencetus mudah: bila admin ubah KOD KHAS secara manual, beri amaran (toast) – tidak hantar emel. */
function onEdit(e) {
  lupusCacheSheet_();   // suntingan manual dalam Sheet: data terkini serta-merta
  try {
    if (!e || !e.range) return;
    const sh = e.range.getSheet();
    if (SHEET_TAB && sh.getName() !== SHEET_TAB) return;
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(h => String(h).trim().toUpperCase().replace(/\s+/g, ' '));
    tandaIBSelepasEdit_(e, sh, head);
    const cKod = head.findIndex(h => LAJUR.kod.test(h)), cT = head.findIndex(h => LAJUR.emelTarikh.test(h)), cN = head.findIndex(h => LAJUR.nama.test(h));
    if (cKod < 0 || cT < 0) return;
    const c0 = e.range.getColumn() - 1, c1 = c0 + e.range.getNumColumns() - 1;
    if (cKod < c0 || cKod > c1) return;
    const r0 = Math.max(2, e.range.getRow()), n = e.range.getRow() + e.range.getNumRows() - r0;
    if (n <= 0) return;
    const rows = sh.getRange(r0, 1, n, sh.getLastColumn()).getDisplayValues();
    const kena = rows.filter(r => r[cT] && r[cT].indexOf('(' + normKod(r[cKod]) + ')') < 0).map(r => cN >= 0 ? r[cN] : '');
    if (!kena.length) return;
    e.source.toast('Kod Khas berubah untuk ' + kena.slice(0, 3).join(', ') + (kena.length > 3 ? ' +' + (kena.length - 3) : '') +
      '. Ibu bapa masih ada kod lama. Hantar emel baharu melalui menu 📧 (baris jadi oren).', '⚠ Perlu hantar emel', 12);
  } catch (err) {}
}

function hantarEmel_(d, pilihBaris, tajuk) {
  const ui = uiOrNull_();
  const k = kumpulEmel_(d, pilihBaris);
  const n = k.senarai.length;
  const nota = (k.langkau.tiadaEmel ? '\n• ' + k.langkau.tiadaEmel + ' murid tiada emel (dilangkau)' : '') +
               (k.langkau.tiadaKod ? '\n• ' + k.langkau.tiadaKod + ' murid tiada Kod Khas (dilangkau; jana kod dahulu)' : '') +
               (k.langkau.kodIB ? '\n• ' + k.langkau.kodIB + ' murid sudah tukar Kod Khas sendiri (dilangkau; reset dahulu jika mahu hantar)' : '');
  if (!n) { if (ui) ui.alert(tajuk, 'Tiada emel untuk dihantar.' + nota, ui.ButtonSet.OK); return 0; }
  let kuota = 100;
  try { kuota = MailApp.getRemainingDailyQuota(); } catch (e) {}
  const murid = k.senarai.reduce((a, g) => a + g.murid.length, 0);
  if (ui) {
    const msg = n + ' emel akan dihantar (' + murid + ' murid; adik-beradik dengan emel & kod sama digabungkan).' + nota +
      '\n\nKuota emel hari ini: ' + kuota + '.' + (n > kuota ? '\n⚠ Hanya ' + kuota + ' emel pertama akan dihantar hari ini. Selebihnya esok.' : '') + '\n\nTeruskan?';
    if (ui.alert(tajuk, msg, ui.ButtonSet.YES_NO) !== ui.Button.YES) return 0;
  }
  const tpl = getEmailTpl(), c = d.col;
  let ok = 0, gagal = [];
  k.senarai.slice(0, Math.max(0, kuota)).forEach(g => {
    try {
      hantarSatu_(tpl, g);
      const cap = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') + ' (' + g.kod + ')';
      g.baris.forEach(b => d.sh.getRange(b, c.emelTarikh + 1).setValue(cap));
      ok++;
    } catch (err) { gagal.push(g.to.join(', ') + ': ' + (err.message || err)); }
  });
  const lap = ok + ' emel dihantar.' + (gagal.length ? '\n\nGagal (' + gagal.length + '):\n' + gagal.slice(0, 10).join('\n') : '') +
              (n > kuota ? '\n\nBaki ' + (n - kuota) + ' emel: jalankan semula esok (pilih "yang belum dihantar").' : '');
  if (ui) ui.alert(tajuk, lap, ui.ButtonSet.OK); else Logger.log(lap);
  return ok;
}

/** Menu: hantar emel kepada baris yang dipilih. */
function hantarEmelDipilih() {
  const ui = SpreadsheetApp.getUi();
  const d = sediaLajurEmel_();
  if (SpreadsheetApp.getActiveSheet().getName() !== d.sh.getName()) { ui.alert('Pilih baris murid dalam tab ' + d.sh.getName() + ' dahulu.'); return; }
  const baris = {};
  SpreadsheetApp.getActiveSpreadsheet().getActiveRangeList().getRanges().forEach(rg => {
    for (let r = rg.getRow(); r < rg.getRow() + rg.getNumRows(); r++) baris[r] = 1;
  });
  // adik-beradik dengan emel & kod sama turut disertakan supaya emel lengkap
  const c = d.col, pilih = {};
  Object.keys(baris).forEach(r => { const row = d.values[r - 1]; if (row) pilih[senaraiEmel_(row[c.emel]).sort().join(',') + '|' + normKod(row[c.kod])] = 1; });
  hantarEmel_(d, (r, row) => !!pilih[senaraiEmel_(row[c.emel]).sort().join(',') + '|' + normKod(row[c.kod])], 'Hantar emel (baris dipilih)');
}

/** Menu: hantar kepada yang belum pernah dihantar, atau Kod Khas sudah berubah sejak emel terakhir. */
function hantarEmelBelum() {
  const d = sediaLajurEmel_();
  hantarEmel_(d, belumEmel_(d.col), 'Hantar emel (belum dihantar / kod berubah)');
}
/** Baris yang belum pernah dihantar emel, atau Kod Khas berubah sejak emel terakhir. */
function belumEmel_(c) {
  return (r, row) => {
    const cat = c.emelTarikh >= 0 ? String(row[c.emelTarikh] || '') : '';
    const kod = normKod(row[c.kod]);
    return !cat || (kod && cat.indexOf('(' + kod + ')') < 0);
  };
}

/* ---------- Hantar emel dari laman admin (berjalan sebagai akaun yang deploy Web App) ---------- */
const EMEL_HAD_MS = 270000;   // berhenti selepas ±4.5 minit (had Google 6 minit setiap permintaan)
function kuotaEmel_() { try { return MailApp.getRemainingDailyQuota(); } catch (e) { return -1; } }
function akaunEmel_() { try { return Session.getEffectiveUser().getEmail() || ''; } catch (e) { return ''; } }
/** Status untuk laman admin: berapa emel belum dihantar + baki kuota. */
function statusEmel_() {
  const d = bacaSheet();
  if (d.col.emel < 0) return { ok: true, tiadaLajur: true, kuota: kuotaEmel_(), akaun: akaunEmel_() };
  const k = kumpulEmel_(d, belumEmel_(d.col));
  return { ok: true, belum: k.senarai.length, murid: k.senarai.reduce((a, g) => a + g.murid.length, 0),
           langkau: k.langkau, kuota: kuotaEmel_(), akaun: akaunEmel_() };
}
/** Hantar emel 'belum dihantar / kod berubah' dari laman admin. Berhenti ikut kuota & had masa; tekan semula untuk baki. */
function hantarEmelAdmin_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(2000)) return { ok: false, error: 'sibuk' };
  try {
    const mula = Date.now();
    const d = sediaLajurEmel_(), c = d.col;
    const k = kumpulEmel_(d, belumEmel_(c));
    const tpl = getEmailTpl();
    let kuota = kuotaEmel_(); if (kuota < 0) kuota = 100;
    let ok = 0, cuba = 0, gagal = [], sebab = '';
    for (let i = 0; i < k.senarai.length; i++) {
      if (cuba >= kuota) { sebab = 'kuota'; break; }
      if (Date.now() - mula > EMEL_HAD_MS) { sebab = 'masa'; break; }
      const g = k.senarai[i];
      cuba++;
      try {
        hantarSatu_(tpl, g);
        const cap = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') + ' (' + g.kod + ')';
        g.baris.forEach(b => d.sh.getRange(b, c.emelTarikh + 1).setValue(cap));
        ok++;
      } catch (err) {
        gagal.push(g.to.join(', ') + ': ' + (err.message || err));
        if (/permission|kebenaran|quota|limit/i.test(String(err.message || err))) { sebab = 'ralat'; break; }
      }
    }
    try { SpreadsheetApp.flush(); } catch (e) {}
    try { log_('Emel admin: ' + ok + ' dihantar, ' + gagal.length + ' gagal'); } catch (e) {}
    return { ok: true, dihantar: ok, gagal: gagal.slice(0, 10), nGagal: gagal.length,
             baki: k.senarai.length - ok, sebab: sebab, langkau: k.langkau,
             kuota: kuotaEmel_(), akaun: akaunEmel_() };
  } finally { lock.releaseLock(); }
}

/** Menu: emel contoh kepada diri sendiri. */
function hantarEmelUjian() {
  const ui = SpreadsheetApp.getUi();
  const me = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
  const r = emelUjian_(me);
  ui.alert(r.ok ? 'Emel ujian dihantar kepada ' + me + '. Semak inbox anda.' : 'Gagal: ' + (r.mesej || r.error));
}
function emelUjian_(to, tplBaru) {
  const sasaran = senaraiEmel_(to);
  if (!sasaran.length) return { ok: false, error: 'server', mesej: 'Alamat emel tidak sah' };
  const tpl = tplBaru ? Object.assign(getEmailTpl(), {
    nama: teks_(tplBaru.nama, 60).trim() || EMEL_ASAL.nama, replyTo: senaraiEmel_(tplBaru.replyTo)[0] || '',
    subjek: teks_(tplBaru.subjek, 200).trim() || EMEL_ASAL.subjek, isi: teks_(tplBaru.isi, 4000).trim() || EMEL_ASAL.isi }) : getEmailTpl();
  const contoh = { to: sasaran.slice(0, 1), kod: 'K7Q2MX', murid: [
    { nama: 'AHMAD FAIZ BIN ROSLAN', kelas: 'YEAR 3 EXPLORER' }, { nama: 'NUR AISYAH BINTI ROSLAN', kelas: 'YEAR 1 READER' }] };
  try {
    tpl.subjek = '[UJIAN] ' + tpl.subjek;
    hantarSatu_(tpl, contoh);
    return { ok: true };
  } catch (err) { return { ok: false, error: 'server', mesej: String(err.message || err) }; }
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
  cetak:  /^(TARIKH CETAK|TARIKH MUAT TURUN|DICETAK|LAST DOWNLOAD)$/,
  emel:   /^(E-?MEL|EMAIL|E-MAIL|EMEL IBU ?BAPA|EMAIL IBU ?BAPA|EMAIL PARENTS?|PARENT EMAIL|EMEL PENJAGA)$/,
  emelTarikh: /^(TARIKH EMEL|EMEL DIHANTAR|TARIKH E-?MAIL|EMAIL SENT)$/,
  emelStatus: /^STATUS EMEL$/,
  plat:   /^(PLAT|NO\.? ?PLAT|NOMBOR PLAT|NO\.? PLAT KERETA|PLATE|CAR PLATE|PLATE NO\.?)$/,
  pinPlat:/^(PIN PLAT|PLATE PIN)$/,
  tidakHadir:/^(TIDAK HADIR|TIDAK HADIR HARI INI|ABSENT)$/,
  kodIB:  /^(KOD IBU ?BAPA|KOD DITUKAR)$/,
  noKad:  /^(CETAKAN KAD|NO\.? CETAKAN KAD)$/
};

function getSS_() {
  const id = extractId(SHEET_ID);
  const ss = (id && id.indexOf('TAMPAL') !== 0) ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('SHEET_ID belum diisi dalam Code.gs');
  return ss;
}
function getSheet() {
  const ss = getSS_();
  const sh = SHEET_TAB ? ss.getSheetByName(SHEET_TAB) : ss.getSheets()[0];
  if (!sh) throw new Error('Tab "' + SHEET_TAB + '" tidak dijumpai dalam Sheet');
  return sh;
}

/** Baca Sheet dan kenal pasti lajur ikut tajuk. */
function bacaSheet(cepat) {
  const cache = CacheService.getScriptCache();
  let sh = null, values = null;
  if (cepat) {
    // Bacaan ringan (tiada tulisan ke Sheet): guna salinan cache jika ada. sh = null.
    const c = cacheGetBig(cache, 'sheetv');
    if (c) { try { values = JSON.parse(c); } catch (e) { values = null; } }
  }
  if (!values) {
    sh = getSheet();
    values = sh.getDataRange().getDisplayValues();
    try { cachePutBig(cache, 'sheetv', JSON.stringify(values), SHEET_CACHE_SEC); } catch (e) { /* terlalu besar: abaikan */ }
  }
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

/** Buang salinan cache Sheet (selepas tulis) supaya bacaan seterusnya terkini. */
function lupusCacheSheet_() { try { CacheService.getScriptCache().remove('sheetv_n'); } catch (e) {} }

/** Had cubaan salah: ikut No. IC (seorang tersilap taip tidak sekat orang lain) + had keseluruhan. */
function terlaluSalah_(ic) {
  const cache = CacheService.getScriptCache();
  return Number(cache.get('misses') || 0) >= MAX_MISSES_PER_10MIN ||
         Number(cache.get('miss_' + ic) || 0) >= MAX_SALAH_SEORANG;
}
function catatSalah_(ic) {
  const cache = CacheService.getScriptCache();
  cache.put('misses', String(Number(cache.get('misses') || 0) + 1), 600);
  cache.put('miss_' + ic, String(Number(cache.get('miss_' + ic) || 0) + 1), 600);
}

/** Cari baris yang IC DAN kod khasnya sepadan. Adik-beradik (kod sama) dalam .adik
 *  cepat = true: guna bacaan cache (hanya untuk baca; m.sh = null, jangan tulis). */
function cariMurid(ic, kod, cepat) {
  const d = bacaSheet(cepat), c = d.col;
  const rekod = r => {
    const row = d.values[r];
    return {
      ic: normKey(row[c.ic]),
      baris: r + 1,
      nama: String(row[c.nama]).trim(),
      namaKad: c.namaKad >= 0 ? String(row[c.namaKad]).trim() : '',
      kelas: String(row[c.kelas]).trim(),
      plat: c.plat >= 0 ? platDariSel_(row[c.plat]) : [],
      pin: c.pinPlat >= 0 ? String(row[c.pinPlat] || '').trim() : '',
      th: c.tidakHadir >= 0 ? String(row[c.tidakHadir] || '').trim() : '',
      noKad: noKadSel_(row, c),
      sh: d.sh,
      lajurCetak: c.cetak
    };
  };
  // Kod Khas yang ditukar oleh ibu bapa: disimpan sebagai cincang (Script Properties, ikut kod admin).
  // Bila ada, kod admin dalam lajur KOD tidak aktif lagi untuk keluarga itu.
  let utama = -1, kodAdmin = '';
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    if (normKey(row[c.ic]) !== ic) continue;
    const k = normKod(row[c.kod]);
    if (!k) continue;
    const ib = kodIB_(k);
    if (ib ? cincangKod_(kod) !== ib.h : k !== kod) continue;
    utama = r; kodAdmin = k; break;
  }
  if (utama < 0) return null;
  kod = kodAdmin;   // kumpulan keluarga, PIN & QR kekal ikut kod admin
  const m = rekod(utama);
  m.kod = kodAdmin;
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
    lain.forEach(x => { m.noKad = Math.max(m.noKad, x.noKad); });
  }
  return m;
}
const ringkas_ = m => ({ ic: m.ic, nama: m.nama, namaKad: m.namaKad || m.nama, kelas: m.kelas, plat: (m.plat || []).map(cantikPlat), tidakHadir: thHariIni_(m) });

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
  const ada = {}, ib = semuaKodIB_();
  d.values.slice(1).forEach(row => { const k = normKod(row[c.kod]); if (k) ada[k] = 1; });
  let n = 0;
  const range = d.sh.getRange(2, c.kod + 1, Math.max(1, d.values.length - 1), 1);
  const out = range.getValues();
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    if (!String(row[c.ic]).trim() || normKod(row[c.kod])) continue;
    let k;
    do { k = kodRawak(); } while (ada[k] || ib[cincangKod_(k)]);
    ada[k] = 1;
    out[r - 1][0] = k;
    n++;
  }
  d.sh.getRange(2, c.kod + 1, out.length, 1).setNumberFormat('@').setValues(out);
  log_('Kod khas baharu dijana: ' + n);
  if (n) ingatkanEmel_('📧 Kod baharu belum dihantar');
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
  buangSemuaKodIB_(d);   // kod ciptaan ibu bapa juga tamat
  if (c.noKad >= 0 && d.values.length > 1) { d.sh.getRange(2, c.noKad + 1, d.values.length - 1, 1).clearContent(); lupusCacheSheet_(); }   // QR semua kad sudah baharu: kira semula dari kad 1
  log_('Semua kod dijana semula: ' + out.length);
  ingatkanEmel_('📧 Kod baharu belum dihantar');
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
  const ada = {}, ib = semuaKodIB_();
  d.values.slice(1).forEach(row => { const k = normKod(row[c.kod]); if (k) ada[k] = 1; });
  let k;
  do { k = kodRawak(); } while (ada[k] || ib[cincangKod_(k)]);
  const props = PropertiesService.getScriptProperties();
  senarai.forEach(r => { const lama = normKod(d.values[r - 1][c.kod]); if (lama) props.deleteProperty('kib_' + lama); });
  senarai.forEach(r => d.sh.getRange(r, c.kod + 1).setNumberFormat('@').setValue(k));
  kosongTandaIB_(d.sh, c.kodIB, senarai);
  ui.alert('Kod keluarga: ' + k + '\n\nBeri kod ini kepada ibu bapa. Masukkan IC mana-mana seorang anak + kod ini untuk dapat semua kad.');
  ingatkanEmel_('📧 Kod keluarga baharu belum dihantar');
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
    .addItem('🔗 Buka laman admin (templat emel, teks, logo)', 'bukaLamanAdmin')
    .addSeparator()
    .addItem('Jana kod khas (yang kosong sahaja)', 'janaKodKhas')
    .addItem('Semak sistem', 'ujiSistem')
    .addItem('Tetapkan kata laluan admin…', 'tetapkanKataLaluanAdmin')
    .addSeparator()
    .addItem('👨‍👩‍👧 Satukan kod adik-beradik (baris dipilih)', 'satukanKodKeluarga')
    .addItem('👨‍👩‍👧 Semak kod keluarga / bertindih', 'semakKodBertindih')
    .addSeparator()
    .addItem('📧 Hantar emel Kod Khas (baris dipilih)', 'hantarEmelDipilih')
    .addItem('📧 Hantar emel kepada yang belum dihantar / kod berubah', 'hantarEmelBelum')
    .addItem('📧 Hantar emel ujian kepada saya', 'hantarEmelUjian')
    .addItem('📧 Semak status emel (siapa perlu dihantar)', 'semakStatusEmel')
    .addSeparator()
    .addItem('🔑 Jana link guru baru (app Dismissal)…', 'janaLinkGuru')
    .addItem('🤖 Tetapkan kunci Gemini (baca gambar no. pendaftaran)…', 'tetapkanKunciGemini')
    .addItem('🚗 Semak no. pendaftaran kereta (murid belum ada)', 'semakPlat')
    .addItem('🔓 Reset PIN no. pendaftaran (baris dipilih)', 'resetPinPlat')
    .addSeparator()
    .addItem('📄 Hidupkan laporan harian PDF (emel setiap malam)…', 'hidupkanLaporan')
    .addItem('✈ Sambung Telegram (laporan harian)…', 'sambungTelegram')
    .addItem('✈ Putuskan Telegram', 'putusTelegram')
    .addItem('📄 Hantar laporan hari ini sekarang', 'hantarLaporanSekarang')
    .addItem('📄 Matikan laporan harian', 'matikanLaporan')
    .addSeparator()
    .addItem('🔑 Reset Kod Khas ibu bapa (baris dipilih)', 'resetKodIbuBapa')
    .addItem('🔑 Reset SEMUA Kod Khas ibu bapa…', 'resetSemuaKodIbuBapa')
    .addSeparator()
    .addItem('Jana semula SEMUA kod…', 'janaSemulaSemuaKod')
    .addItem('Log keluar semua phone parent…', 'resetSemuaPeranti')
    .addToUi();
  // Peringatan ringkas bila Sheet dibuka (tidak hantar apa-apa)
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = SHEET_TAB ? ss.getSheetByName(SHEET_TAB) : ss.getSheets()[0];
    const v = sh.getDataRange().getDisplayValues();
    const head = v[0].map(h => String(h).trim().toUpperCase().replace(/\s+/g, ' '));
    const col = {}; Object.keys(LAJUR).forEach(k => { col[k] = head.findIndex(h => LAJUR[k].test(h)); });
    const k = kiraPerluEmel_({ values: v, col: col });
    if (k.berubah.length || k.belum)
      ss.toast((k.berubah.length ? '⚠ ' + k.berubah.length + ' murid: Kod Khas berubah, emel baharu belum dihantar. ' : '') +
               (k.belum ? '⏳ ' + k.belum + ' murid belum dihantar emel. ' : '') + 'Menu 📧 → Semak status emel.', '📧 Emel Kod Khas', 15);
  } catch (e) {}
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

  // Tindakan ibu bapa (IC + Kod Khas) dan guru (kunci link) — tidak perlu kata laluan admin
  try {
    if (body.action === 'plat') return json(simpanPlat_(body));
    if (body.action === 'utama') return json(setUtama_(body));
    if (body.action === 'keluarkan') return json(keluarkanSementara_(body));
    if (body.action === 'hadir') return json(simpanHadir_(body));
    if (body.action === 'kadCetak') return json(tandaKad_(body, false));
    if (body.action === 'kadHilang') return json(tandaKad_(body, true));
    if (body.action === 'tukarKod') return json(tukarKod_(body));
    if (body.action === 'notisLanggan') return json(langganNotis_(body));
    if (body.action === 'notisHenti') return json(hentiNotis_(body));
    if (body.action === 'notisUji') return json(ujiNotis_(body));
    if (GURU_TINDAKAN.indexOf(body.action) >= 0) return json(guru_(body));
  } catch (err) {
    return json({ ok: false, error: 'server', mesej: String(err.message || err) });
  }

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
        return json({ ok: true, config: configAdmin_() });
      case 'save':
        simpanConfig(body.config);
        if (body.config && body.config.email) simpanEmailTpl(body.config.email);
        return json({ ok: true, config: configAdmin_() });
      case 'testEmail':
        return json(emelUjian_(body.to, body.email));
      case 'cetakSenarai':
        return json(cetakSenarai_());
      case 'cetakPdf':
        return json(cetakPdf_(body.baris));
      case 'gantiKad':
        return json(gantiKadAdmin_(body));
      case 'emelStatus':
        return json(statusEmel_());
      case 'emelHantar':
        return json(hantarEmelAdmin_());
      case 'translate':
        return json({ ok: true, hasil: terjemah(body.texts, body.dari || 'en') });
      case 'logo':
        return json({ ok: true, config: simpanLogo(body.data, body.shape) });
      case 'umumHantar':
        return json(Object.assign(hantarUmum_(body.umum || {}), { config: configAdmin_() }));
      case 'umumTamat':
        tamatUmum_();
        return json({ ok: true, config: configAdmin_() });
      case 'logoReset':
        return json({ ok: true, config: buangLogo() });
      default:
        return json({ ok: false, error: 'action' });
    }
  } catch (err) {
    return json({ ok: false, error: 'server', mesej: String(err.message || err) });
  }
}

/* ---------- Cetak kad dari laman admin (satu-satu / semua) ----------
   Hanya dengan kata laluan admin. No. IC dan Kod Khas TIDAK dihantar ke pelayar. */
function cetakSenarai_() {
  const d = bacaSheet(false), c = d.col, murid = [], noK = noKadKeluarga_(d);
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    const nama = String(row[c.nama]).trim();
    if (!nama) continue;
    const kad = c.namaKad >= 0 ? String(row[c.namaKad]).trim() : '';
    const kod = normKod(row[c.kod]);
    murid.push({ baris: r + 1, nama: nama, namaKad: kad || nama, kelas: String(row[c.kelas]).trim(),
                 noKad: noK[kod] || 0, qrKad: kod ? qrKad_(kod, normKey(row[c.ic]), noK[kod]) : '' });
  }
  let chop;
  try { chop = getChop(); } catch (e) { return { ok: false, error: 'nochop' }; }
  return { ok: true, murid: murid, chop: chop, folder: adaFolder(), tarikh: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') };
}
/** PDF dari folder Drive (jika sekolah guna), maksimum 5 murid setiap panggilan. */
function cetakPdf_(baris) {
  const d = bacaSheet(true), c = d.col, pdf = {};
  (Array.isArray(baris) ? baris : []).slice(0, 5).forEach(b => {
    const row = d.values[Number(b) - 1];
    if (!row || Number(b) < 2) return;
    const f = cariPdf(normKey(row[c.ic]));
    if (f) pdf[b] = Utilities.base64Encode(f.getBlob().getBytes());
  });
  return { ok: true, pdf: pdf };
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
  cfg.notis = notisAwam_();
  cfg.umum = umumSah_();
  cache.put('configPub', JSON.stringify(cfg), 600);
  return cfg;
}

/** Popup ibu bapa (video + pasang app): on = sentiasa, off = tidak, auto = ikut tarikh mula–tamat. */
function popupCfg_(pp) {
  pp = pp || {};
  const tkh = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  return { mode: ['on', 'off', 'auto'].indexOf(pp.mode) >= 0 ? pp.mode : 'on', mula: tkh(pp.mula), tamat: tkh(pp.tamat) };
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
    groupSize: Math.min(20, Math.max(5, Number(c.groupSize) || 10)),
    popup: popupCfg_(c.popup),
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
  return s.length >= 1 && s.length <= 20 ? s : '';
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

/* =========================================================
   NOMBOR PLAT & APP DISMISSAL GURU (dismissal.sekolahtinta.my/guru/)
   - Ibu bapa isi plat kereta dalam portal (lajur PLAT, tab MURID).
   - Cikgu buka /guru/#k=KUNCI (link dalam OSC). Kunci dalam Script Properties GURU_KEY.
   - Gambar plat dibaca oleh Gemini. Kunci dalam Script Properties GEMINI_KEY.
   ========================================================= */
const PLAT_MAKS = 5;
const TAB_PLAT_GURU = 'PLAT GURU';
const TAB_LOG = 'LOG DISMISSAL';
const LOG_SIMPAN_HARI = 30;
const GURU_MAX_SALAH = 30;   // kunci salah dalam 10 minit sebelum dikunci
const GURU_TINDAKAN = ['guruData', 'guruPlat', 'bacaPlat', 'groupSave', 'groupHariIni'];
const GEMINI_MODEL_ASAL = 'gemini-2.5-flash';

/** Plat → huruf besar & nombor sahaja (VLH522). '' jika tidak sah. */
function normPlat(raw) {
  const s = String(raw == null ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length >= 2 && s.length <= 12 && /\d/.test(s) ? s : '';
}
/** VLH522 → "VLH 522", WXY1234A → "WXY 1234 A" */
function cantikPlat(key) {
  const k = normPlat(key) || String(key || '');
  const m = k.match(/^([A-Z]+)(\d+)([A-Z]*)$/);
  return m ? [m[1], m[2], m[3]].filter(Boolean).join(' ') : k;
}
function platDariSel_(v) {
  const out = [];
  String(v == null ? '' : v).split(/[,;\/\n]+/).forEach(p => { const k = normPlat(p); if (k && out.indexOf(k) < 0) out.push(k); });
  return out;
}
const bersih_ = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase().slice(0, max || 80);
const teksSel_ = v => String(v == null ? '' : v).replace(/^'/, '');

/** Pastikan lajur bertajuk wujud dalam baris 1. Pulangkan indeks (0-based). */
function pastikanLajur_(sh, tajuk, re) {
  const lc = Math.max(1, sh.getLastColumn());
  const head = sh.getRange(1, 1, 1, lc).getDisplayValues()[0].map(h => String(h).trim().toUpperCase().replace(/\s+/g, ' '));
  const i = head.findIndex(h => re.test(h));
  if (i >= 0) return i;
  let n = head.length;
  while (n > 0 && !head[n - 1]) n--;
  sh.getRange(1, n + 1).setValue(tajuk);
  try { sh.getRange(1, n + 1).setFontWeight('bold'); } catch (e) {}
  return n;
}
/** Tab tambahan (dicipta jika tiada). */
function tab_(nama, tajuk) {
  const ss = getSS_();
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, tajuk.length).setValues([tajuk]);
    try { sh.getRange(1, 1, 1, tajuk.length).setFontWeight('bold'); sh.setFrozenRows(1); } catch (e) {}
  }
  return sh;
}

/* ---------- Ibu bapa: baca / simpan plat (IC + Kod Khas) ---------- */
/* ---------- PIN plat: hanya ibu bapa utama boleh tambah / buang plat ----------
   Disimpan sebagai cincang (bukan PIN asal) dalam lajur PIN PLAT, sama bagi adik-beradik.
   Lupa PIN: pilih baris murid → menu 🔓 Reset PIN plat. */
const PIN_MAX_SALAH = 5;            // cubaan salah sebelum dikunci 15 minit
function pinAda_(m) { return [m].concat(m.adik || []).some(x => x.pin); }
function cincangPin_(kod, pin) {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'dcpin:' + kod + ':' + pin, Utilities.Charset.UTF_8);
  return 'h1:' + b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('').slice(0, 32);
}

function simpanPlat_(body) {
  const cache = CacheService.getScriptCache();
  const ic = normKey(String(body.ic || ''));
  let kod = normKod(String(body.kod || ''));
  if (!ic || !kod) return { ok: false, error: 'format' };
  if (terlaluSalah_(ic)) return { ok: false, error: 'busy' };
  const m = cariMurid(ic, kod);
  if (!m) {
    catatSalah_(ic);
    Utilities.sleep(700);
    return { ok: false, error: 'notfound' };
  }
  const ahli = [m].concat(m.adik);
  const pinSimpan = (ahli.find(x => x.pin) || {}).pin || '';
  kod = m.kod;   // PIN dicincang dengan kod admin (kekal sah walaupun ibu bapa tukar Kod Khas)
  const ubah = Array.isArray(body.plat);
  if (!ubah && !body.semakPin) return { ok: true, plat: m.plat.map(cantikPlat), pinAda: !!pinSimpan };

  // --- sahkan / cipta PIN ---
  let pinBaru = '';
  if (pinSimpan) {
    const kunciSalah = 'pinSalah_' + kod;
    const salah = Number(cache.get(kunciSalah) || 0);
    if (salah >= PIN_MAX_SALAH) return { ok: false, error: 'pinlock' };
    if (!/^\d{4}$/.test(String(body.pin || '')) || cincangPin_(kod, String(body.pin)) !== pinSimpan) {
      cache.put(kunciSalah, String(salah + 1), 900);
      Utilities.sleep(500);
      return { ok: false, error: salah + 1 >= PIN_MAX_SALAH ? 'pinlock' : 'pin', pinAda: true };
    }
    cache.remove(kunciSalah);
  } else {
    const p = String(body.pinBaru || body.pin || '');
    if (body.wajibAda || !/^\d{4}$/.test(p)) return { ok: false, error: 'pinperlu', pinAda: false };
    pinBaru = cincangPin_(kod, p);
  }

  let baru = null;
  if (ubah) {
    baru = [];
    for (let i = 0; i < body.plat.length; i++) {
      if (!String(body.plat[i] || '').trim()) continue;
      const k = normPlat(body.plat[i]);
      if (!k) return { ok: false, error: 'bad' };
      if (baru.indexOf(k) < 0) baru.push(k);
    }
    if (baru.length > PLAT_MAKS) return { ok: false, error: 'max' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (pinBaru) {
      const cp = pastikanLajur_(m.sh, 'PIN PLAT', LAJUR.pinPlat);
      ahli.forEach(x => m.sh.getRange(x.baris, cp + 1).setNumberFormat('@').setValue(pinBaru));
    }
    if (baru) {
      const col = pastikanLajur_(m.sh, 'PLAT', LAJUR.plat);
      const teks = baru.map(cantikPlat).join(', ');
      ahli.forEach(x => m.sh.getRange(x.baris, col + 1).setNumberFormat('@').setValue(teks));
    }
    lupusCacheSheet_();
  } finally { lock.releaseLock(); }
  const out = { ok: true, plat: (baru || m.plat).map(cantikPlat), pinAda: true };
  const dev = devBersih_(body.dev);
  if (pinBaru && dev) {   // telefon yang cipta PIN = telefon utama
    jadiUtama_(ahli.map(x => x.ic), dev);
    out.peranti = ringkasPeranti_(ic, dev);
  }
  return out;
}

/* ---------- Tidak hadir hari ini (ibu bapa tanda pada Kad Saya) ----------
   Lajur TIDAK HADIR menyimpan TARIKH (yyyy-MM-dd) murid ditanda tidak hadir.
   Hanya sah untuk tarikh itu sahaja: esok tarikh tidak sama lagi, jadi murid kembali seperti biasa
   (ibu bapa perlu tanda semula jika masih tidak hadir). Tidak perlu PIN. */
function thHariIni_(m) { return m && m.th === hariIni_() ? m.th : ''; }
function simpanHadir_(body) {
  const cache = CacheService.getScriptCache();
  const ic = normKey(String(body.ic || '')), kod = normKod(String(body.kod || ''));
  if (!ic || !kod) return { ok: false, error: 'format' };
  if (terlaluSalah_(ic)) return { ok: false, error: 'busy' };
  const m = cariMurid(ic, kod);
  if (!m) {
    catatSalah_(ic);
    Utilities.sleep(700);
    return { ok: false, error: 'notfound' };
  }
  const hari = hariIni_(), nilai = body.tidakHadir ? hari : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const col = pastikanLajur_(m.sh, 'TIDAK HADIR', LAJUR.tidakHadir);
    m.sh.getRange(m.baris, col + 1).setNumberFormat('@').setValue(nilai);
    lupusCacheSheet_();
  } finally { lock.releaseLock(); }
  return { ok: true, tidakHadir: nilai };
}

/** Menu: lupa PIN plat → kosongkan PIN bagi keluarga baris dipilih (ibu bapa cipta PIN baharu). */
function resetPinPlat() {
  const ui = SpreadsheetApp.getUi();
  const d = bacaSheet(), c = d.col;
  const sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== d.sh.getName()) { ui.alert('Pilih baris murid dalam tab ' + d.sh.getName() + ' dahulu.'); return; }
  const r = sh.getActiveRange().getRow() - 1;
  if (r < 1 || r >= d.values.length) { ui.alert('Pilih baris murid dahulu.'); return; }
  const kod = normKod(d.values[r][c.kod]);
  if (!kod) { ui.alert('Baris ini tiada Kod Khas.'); return; }
  if (c.pinPlat < 0) { ui.alert('Belum ada PIN untuk sesiapa.'); return; }
  const baris = [];
  for (let i = 1; i < d.values.length; i++) if (normKod(d.values[i][c.kod]) === kod) baris.push(i);
  const nama = baris.map(i => String(d.values[i][c.nama]).trim()).join(', ');
  if (ui.alert('Reset PIN', 'Kosongkan PIN no. pendaftaran kereta bagi: ' + nama + '?\n\nTelefon utama turut direset. Ibu bapa cipta PIN baharu, dan telefon itu menjadi telefon utama.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  baris.forEach(i => d.sh.getRange(i + 1, c.pinPlat + 1).setValue(''));
  CacheService.getScriptCache().remove('pinSalah_' + kod);
  // Telefon utama turut direset: telefon yang cipta PIN baharu akan jadi utama
  baris.forEach(i => PropertiesService.getScriptProperties().deleteProperty('dev_' + normKey(d.values[i][c.ic])));
  ui.alert('✓ PIN dan telefon utama direset bagi: ' + nama);
}

/* ---------- Ibu bapa tukar Kod Khas sendiri ----------
   Hanya telefon utama (ada PIN). Kod baharu TIDAK disimpan dalam Sheet: hanya cincang dalam Script
   Properties (kib_<kod admin>). Lajur KOD IBU BAPA dalam Sheet hanya tunjuk "Ditukar oleh ibu bapa" + tarikh
   (kuning) untuk makluman admin. Kod admin dalam lajur KOD tidak aktif lagi bagi keluarga itu.
   Reset: menu 🔑 Reset Kod Khas ibu bapa (baris dipilih / semua). Jana semula SEMUA kod juga reset. */
const KOD_IB_MIN = 6;
const WARNA_KOD_IB = '#fff59d';
function kodRahsia_() {
  const props = PropertiesService.getScriptProperties();
  let k = props.getProperty('KOD_SECRET');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('KOD_SECRET', k); }
  return k;
}
const _kodHashCache = {};
function cincangKod_(kod) {
  if (_kodHashCache[kod]) return _kodHashCache[kod];
  const sig = Utilities.computeHmacSha256Signature('dckod:' + kod, kodRahsia_());
  return (_kodHashCache[kod] = 'k1:' + sig.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('').slice(0, 40));
}
function kodIB_(kodAdmin) {
  const v = PropertiesService.getScriptProperties().getProperty('kib_' + kodAdmin);
  try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
/** Semua cincang kod ibu bapa: { cincang: kodAdmin } */
function semuaKodIB_() {
  const all = PropertiesService.getScriptProperties().getProperties(), out = {};
  Object.keys(all).forEach(k => {
    if (k.indexOf('kib_') !== 0) return;
    try { out[JSON.parse(all[k]).h] = k.slice(4); } catch (e) {}
  });
  return out;
}
function kodLemah_(k) {
  if (/^(.)\1+$/.test(k)) return true;   // 111111, AAAAAA
  const s = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', r = s.split('').reverse().join('');
  return s.indexOf(k) >= 0 || r.indexOf(k) >= 0;   // 123456, ABCDEF, 654321
}
const KOD_TUKAR_IB = false;   // ibu bapa tidak boleh tukar Kod Khas (kod yang sudah ditukar sebelum ini kekal sah)
function tukarKod_(body) {
  if (!KOD_TUKAR_IB) return { ok: false, error: 'ditutup' };
  const cache = CacheService.getScriptCache();
  const ic = normKey(String(body.ic || '')), kod = normKod(String(body.kod || ''));
  if (!ic || !kod) return { ok: false, error: 'format' };
  if (terlaluSalah_(ic)) return { ok: false, error: 'busy' };
  const m = cariMurid(ic, kod);
  if (!m) { catatSalah_(ic); Utilities.sleep(700); return { ok: false, error: 'notfound' }; }
  const ahli = [m].concat(m.adik);
  if (ahli.length === 1 && d_kodDikongsi_(m.kod) > 1) return { ok: false, error: 'keluarga' };
  // PIN telefon utama
  const pinSimpan = (ahli.find(x => x.pin) || {}).pin || '';
  if (!pinSimpan) return { ok: false, error: 'pinperlu' };
  const kunciSalah = 'pinSalah_' + m.kod, salah = Number(cache.get(kunciSalah) || 0);
  if (salah >= PIN_MAX_SALAH) return { ok: false, error: 'pinlock' };
  if (!/^\d{4}$/.test(String(body.pin || '')) || cincangPin_(m.kod, String(body.pin)) !== pinSimpan) {
    cache.put(kunciSalah, String(salah + 1), 900);
    Utilities.sleep(500);
    return { ok: false, error: salah + 1 >= PIN_MAX_SALAH ? 'pinlock' : 'pin' };
  }
  cache.remove(kunciSalah);
  // kod baharu
  const raw = String(body.kodBaru || '').trim();
  if (!/^[A-Za-z0-9]+$/.test(raw) || raw.length < KOD_IB_MIN || raw.length > 20) return { ok: false, error: 'kodformat' };
  const baru = normKod(raw);
  if (kodLemah_(baru)) return { ok: false, error: 'kodlemah' };
  if (baru === kod) return { ok: false, error: 'kodsama' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    // Unik: tidak sama dengan mana-mana Kod Khas admin atau kod ibu bapa keluarga lain
    const d = bacaSheet(), c = d.col;
    for (let r = 1; r < d.values.length; r++) if (normKod(d.values[r][c.kod]) === baru) return { ok: false, error: 'koddipakai' };
    const h = cincangKod_(baru), ada = semuaKodIB_();
    if (ada[h]) return { ok: false, error: ada[h] === m.kod ? 'kodsama' : 'koddipakai' };
    PropertiesService.getScriptProperties().setProperty('kib_' + m.kod, JSON.stringify({ h: h, t: Date.now() }));
    const col = pastikanLajur_(d.sh, 'KOD IBU BAPA', LAJUR.kodIB);
    const teks = '✔ Ditukar oleh ibu bapa ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    ahli.forEach(x => d.sh.getRange(x.baris, col + 1).setValue(teks).setBackground(WARNA_KOD_IB));
    lupusCacheSheet_();
  } finally { lock.releaseLock(); }
  log_('Kod Khas ditukar oleh ibu bapa: ' + ahli.map(x => x.nama).join(', '));
  return { ok: true, kod: baru };
}
/** Bilangan baris yang berkongsi kod admin ini (keluarga terlalu besar tidak dibenarkan tukar). */
function d_kodDikongsi_(kodAdmin) {
  const d = bacaSheet(true), c = d.col; let n = 0;
  for (let r = 1; r < d.values.length; r++) if (normKod(d.values[r][c.kod]) === kodAdmin) n++;
  return n;
}
/** Kosongkan tanda KOD IBU BAPA pada baris (nombor baris Sheet) */
function kosongTandaIB_(sh, col, baris) {
  if (col < 0) return;
  baris.forEach(b => sh.getRange(b, col + 1).setValue('').setBackground(null));
}
/** Admin ubah lajur KOD dengan tangan: kod baharu belum ditukar ibu bapa → buang tanda kuning. */
function tandaIBSelepasEdit_(e, sh, head) {
  try {
    const cKod = head.findIndex(h => LAJUR.kod.test(h)), cIB = head.findIndex(h => LAJUR.kodIB.test(h));
    if (cKod < 0 || cIB < 0) return;
    const c0 = e.range.getColumn() - 1, c1 = c0 + e.range.getNumColumns() - 1;
    if (cKod < c0 || cKod > c1) return;
    const r0 = Math.max(2, e.range.getRow()), n = e.range.getRow() + e.range.getNumRows() - r0;
    if (n <= 0) return;
    const rows = sh.getRange(r0, 1, n, sh.getLastColumn()).getDisplayValues();
    rows.forEach((r, i) => { if (r[cIB] && !kodIB_(normKod(r[cKod]))) sh.getRange(r0 + i, cIB + 1).setValue('').setBackground(null); });
  } catch (err) {}
}
/** Menu: reset Kod Khas ibu bapa bagi keluarga baris dipilih → kod admin (lajur KOD) aktif semula. */
function resetKodIbuBapa() {
  const ui = SpreadsheetApp.getUi();
  const d = bacaSheet(), c = d.col;
  const sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== d.sh.getName()) { ui.alert('Pilih baris murid dalam tab ' + d.sh.getName() + ' dahulu.'); return; }
  const r = sh.getActiveRange().getRow() - 1;
  if (r < 1 || r >= d.values.length) { ui.alert('Pilih baris murid dahulu.'); return; }
  const kod = normKod(d.values[r][c.kod]);
  if (!kod) { ui.alert('Baris ini tiada Kod Khas.'); return; }
  const baris = [];
  for (let i = 1; i < d.values.length; i++) if (normKod(d.values[i][c.kod]) === kod) baris.push(i + 1);
  const nama = baris.map(b => String(d.values[b - 1][c.nama]).trim()).join(', ');
  if (!kodIB_(kod)) { ui.alert('Kod Khas ' + nama + ' tidak pernah ditukar oleh ibu bapa. Kod dalam lajur KOD sedang aktif.'); kosongTandaIB_(d.sh, c.kodIB, baris); return; }
  if (ui.alert('Reset Kod Khas ibu bapa', 'Reset Kod Khas bagi: ' + nama + '?\n\nKod yang dicipta ibu bapa tidak sah lagi. Kod dalam lajur KOD (' + kod +
      ') aktif semula. Berikan kod itu kepada ibu bapa.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().deleteProperty('kib_' + kod);
  kosongTandaIB_(d.sh, c.kodIB, baris);
  lupusCacheSheet_();
  ui.alert('✓ Kod Khas aktif semula: ' + kod + '\n(' + nama + ')');
}
/** Buang SEMUA kod ibu bapa (contoh hujung tahun). tanya = false bila dipanggil dari fungsi lain. */
function buangSemuaKodIB_(d) {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  let n = 0;
  Object.keys(all).forEach(k => { if (k.indexOf('kib_') === 0) { props.deleteProperty(k); n++; } });
  if (d.col.kodIB >= 0 && d.values.length > 1) d.sh.getRange(2, d.col.kodIB + 1, d.values.length - 1, 1).clearContent().setBackground(null);
  lupusCacheSheet_();
  return n;
}
function resetSemuaKodIbuBapa() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Reset SEMUA Kod Khas ibu bapa?', 'Semua kod yang dicipta ibu bapa tidak sah lagi. Kod dalam lajur KOD aktif semula untuk semua murid.\n\nTeruskan?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const n = buangSemuaKodIB_(bacaSheet());
  ui.alert('✓ ' + n + ' keluarga kembali guna Kod Khas dalam lajur KOD.');
}

/* ---------- Guru ---------- */
function guru_(body) {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const salah = Number(cache.get('guruSalah') || 0);
  if (salah >= GURU_MAX_SALAH) return { ok: false, error: 'locked' };
  const kunci = props.getProperty('GURU_KEY');
  if (!kunci || String(body.k || '') !== kunci) {
    cache.put('guruSalah', String(salah + 1), 600);
    Utilities.sleep(500);
    return { ok: false, error: 'nokey' };
  }
  switch (body.action) {
    case 'guruData': return guruData_();
    case 'guruPlat': return guruPlat_(body);
    case 'bacaPlat': return bacaPlat_(body.images);
    case 'groupSave': return groupSave_(body.group);
    case 'groupHariIni': return { ok: true, groups: groupHariIni_() };
  }
  return { ok: false, error: 'action' };
}

/* ---------- QR keluarga (Kad Digital → app guru) ----------
   Kod rawak yang bertukar setiap hari; tidak mengandungi IC atau Kod Khas.
   Adik-beradik (Kod Khas keluarga) berkongsi QR yang sama. */
function qrRahsia_() {
  const props = PropertiesService.getScriptProperties();
  let k = props.getProperty('QR_SECRET');
  if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('QR_SECRET', k); }
  return k;
}
const _qrCache = {};
function qrToken_(kod, ic, hari) {
  const ahli = kod.length >= KELUARGA_MIN_KOD ? kod : kod + '|' + ic;
  const k = ahli + '@' + hari;
  if (_qrCache[k]) return _qrCache[k];
  const sig = Utilities.computeHmacSha256Signature(k, qrRahsia_());
  const hex = sig.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('').slice(0, 12).toUpperCase();
  return (_qrCache[k] = 'DC1-' + hex);
}
/* QR pada kad BERCETAK: tetap (tidak bertukar harian). Ikut Kod Khas DAN nombor kad:
   bila ibu bapa / admin lapor kad hilang, nombor kad naik, QR baharu keluar dan QR lama tidak sah lagi.
   Kad 1 = QR asal (kad yang sudah dicetak kekal sah). Tidak mengandungi IC atau Kod Khas. */
function qrKad_(kod, ic, no) {
  const k = (kod.length >= KELUARGA_MIN_KOD ? kod : kod + '|' + ic) + '@kad' + (no > 1 ? '#' + no : '');
  if (_qrCache[k]) return _qrCache[k];
  const sig = Utilities.computeHmacSha256Signature(k, qrRahsia_());
  return (_qrCache[k] = 'DK1-' + sig.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('').slice(0, 12).toUpperCase());
}
/** QR kad yang sudah dibatalkan (10 terakhir), supaya skrin cikgu boleh beri amaran "kad lama". */
function qrKadLama_(kod, ic, no) {
  const out = [];
  for (let n = no - 1; n >= 1 && out.length < 10; n--) out.push(qrKad_(kod, ic, n));
  return out;
}

/* ---------- Kad bercetak hilang ----------
   Lajur CETAKAN KAD: kosong = belum dicetak, 1 = kad pertama, 2 = kad ganti pertama, dan seterusnya.
   Nombor sama bagi adik-beradik (mereka berkongsi satu QR keluarga). */
function noKadSel_(row, c) { return c.noKad >= 0 ? Math.max(0, parseInt(row[c.noKad], 10) || 0) : 0; }
function noKadKeluarga_(d) {
  const out = {};
  for (let r = 1; r < d.values.length; r++) {
    const k = normKod(d.values[r][d.col.kod]);
    if (k) out[k] = Math.max(out[k] || 0, noKadSel_(d.values[r], d.col));
  }
  return out;
}
/** Naikkan nombor kad satu keluarga. lama = nombor yang dilihat pengguna: jika Sheet sudah lebih baharu
 *  (tekan dua kali / telefon lain sudah buat), nombor tidak dinaikkan lagi. */
function setNoKad_(kodAdmin, hilang, lama) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) { return 0; }
  try {
    const d = bacaSheet(), kini = noKadKeluarga_(d)[kodAdmin] || 0;
    const baru = hilang && Math.max(1, kini) === Math.max(1, Number(lama) || 0) ? Math.max(1, kini) + 1 : Math.max(1, kini);
    if (baru !== kini) {
      const col = pastikanLajur_(d.sh, 'CETAKAN KAD', LAJUR.noKad);
      for (let r = 1; r < d.values.length; r++)
        if (normKod(d.values[r][d.col.kod]) === kodAdmin) d.sh.getRange(r + 1, col + 1).setValue(baru);
      SpreadsheetApp.flush();
      lupusCacheSheet_();
    }
    return baru;
  } finally { lock.releaseLock(); }
}
/** Ibu bapa: 'kadCetak' = kad sudah dicetak kali pertama; 'kadHilang' = batalkan kad lama (telefon utama sahaja). */
function tandaKad_(body, hilang) {
  const ic = normKey(String(body.ic || '')), kod = normKod(String(body.kod || '')), dev = devBersih_(body.dev);
  if (!ic || !kod) return { ok: false, error: 'format' };
  if (terlaluSalah_(ic)) return { ok: false, error: 'busy' };
  const m = cariMurid(ic, kod);
  if (!m) { catatSalah_(ic); Utilities.sleep(700); return { ok: false, error: 'notfound' }; }
  if (hilang) {
    if (statusPeranti_(pemilikPeranti(ic), dev) !== 'utama') return { ok: false, error: 'bukanutama' };
    if (d_kodDikongsi_(m.kod) > KELUARGA_MAKS) return { ok: false, error: 'kelompok' };
  }
  const no = setNoKad_(m.kod, hilang, body.no);
  if (!no) return { ok: false, error: 'busy' };
  if (hilang) log_('Kad hilang, kad No. ' + no + ' dikeluarkan: ' + [m].concat(m.adik).map(x => x.nama).join(', '));
  return { ok: true, noKad: no, qrKad: qrKad_(m.kod, ic, no) };
}
/** Admin: { baris, nama, no } → batalkan kad lama keluarga murid itu. Pulangkan baris semua ahli keluarga. */
function gantiKadAdmin_(body) {
  const d = bacaSheet(), c = d.col, r = Number(body.baris) - 1, row = r >= 1 ? d.values[r] : null;
  if (!row || String(row[c.nama]).trim() !== String(body.nama || '').trim()) return { ok: false, error: 'baris', mesej: 'Senarai murid sudah berubah. Tekan "Muat senarai murid" semula.' };
  const kod = normKod(row[c.kod]);
  if (!kod) return { ok: false, error: 'baris', mesej: 'Murid ini tiada Kod Khas.' };
  const no = setNoKad_(kod, true, body.no);
  if (!no) return { ok: false, error: 'busy', mesej: 'Sistem sibuk. Cuba lagi.' };
  const ahli = [];
  for (let i = 1; i < d.values.length; i++) if (normKod(d.values[i][c.kod]) === kod) ahli.push({ baris: i + 1, qrKad: qrKad_(kod, normKey(d.values[i][c.ic]), no) });
  log_('Admin: kad No. ' + no + ' dikeluarkan untuk ' + body.nama);
  return { ok: true, noKad: no, ahli: ahli };
}
function qrHariIni_(kod, ic) { const h = hariIni_(); return { t: qrToken_(kod, ic, h), d: h }; }

function guruData_() {
  const d = bacaSheet(true), c = d.col, murid = [], hari = hariIni_(), noK = noKadKeluarga_(d);
  for (let r = 1; r < d.values.length; r++) {
    const row = d.values[r];
    const nama = String(row[c.nama]).trim();
    if (!nama) continue;
    const kad = c.namaKad >= 0 ? String(row[c.namaKad]).trim() : '';
    const kod = normKod(row[c.kod]), q = kod ? qrToken_(kod, normKey(row[c.ic]), hari) : '';
    const th = c.tidakHadir >= 0 && String(row[c.tidakHadir] || '').trim() === hari ? hari : '';
    const o = { id: 'm' + (r + 1), plat: c.plat >= 0 ? platDariSel_(row[c.plat]) : [], nama: kad || nama, kelas: String(row[c.kelas]).trim(), q: q, qk: kod ? qrKad_(kod, normKey(row[c.ic]), noK[kod]) : '', th: th };
    if (kod && noK[kod] > 1) o.ql = qrKadLama_(kod, normKey(row[c.ic]), noK[kod]);   // kad hilang: sudah dibatalkan
    murid.push(o);
  }
  return { ok: true, hari: hari, size: Number(getConfig().groupSize) || 10, murid: murid, guru: bacaPlatGuru_() };
}

const TAJUK_PLAT_GURU = ['PLAT', 'NAMA', 'KELAS', 'DITAMBAH', 'ID'];
function bacaPlatGuru_() {
  const sh = tab_(TAB_PLAT_GURU, TAJUK_PLAT_GURU);
  const v = sh.getDataRange().getDisplayValues(), out = [];
  for (let r = 1; r < v.length; r++) {
    const k = normPlat(v[r][0]), nama = bersih_(v[r][1]);
    if (!k || !nama || !v[r][4]) continue;
    out.push({ id: String(v[r][4]), plat: k, nama: nama, kelas: bersih_(v[r][2], 40), tarikh: teksSel_(v[r][3]) });
  }
  return out;
}
function guruPlat_(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = tab_(TAB_PLAT_GURU, TAJUK_PLAT_GURU);
    const kini = "'" + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    if (b.op === 'add') {
      (Array.isArray(b.rows) ? b.rows : []).slice(0, 300).forEach(x => {
        const k = normPlat(x && x.plat), nama = bersih_(x && x.nama);
        if (!k || !nama) return;
        sh.appendRow([cantikPlat(k), nama, bersih_(x.kelas, 40), kini, Utilities.getUuid().replace(/-/g, '').slice(0, 10)]);
      });
    } else if (b.op === 'update' || b.op === 'del') {
      const v = sh.getDataRange().getDisplayValues();
      const r = v.findIndex((row, i) => i > 0 && String(row[4]) === String(b.id || ''));
      if (r < 1) return { ok: false, error: 'notfound', guru: bacaPlatGuru_() };
      if (b.op === 'del') sh.deleteRow(r + 1);
      else {
        const k = normPlat(b.plat), nama = bersih_(b.nama);
        if (!k || !nama) return { ok: false, error: 'bad', guru: bacaPlatGuru_() };
        sh.getRange(r + 1, 1, 1, 4).setValues([[cantikPlat(k), nama, bersih_(b.kelas, 40), kini]]);
      }
    } else return { ok: false, error: 'action' };
  } finally { lock.releaseLock(); }
  return { ok: true, guru: bacaPlatGuru_() };
}

/** Hantar gambar (base64 JPEG) ke Gemini dan pulangkan plat mengikut urutan gambar. */
function bacaPlat_(images) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('GEMINI_KEY');
  if (!key) return { ok: false, error: 'nokeyai' };
  const imgs = (Array.isArray(images) ? images : []).slice(0, 5)
    .map(s => String(s || '').replace(/^data:image\/\w+;base64,/, '')).filter(s => s && s.length < 3000000);
  if (!imgs.length) return { ok: false, error: 'format' };
  const model = props.getProperty('GEMINI_MODEL') || GEMINI_MODEL_ASAL;
  const prompt = 'Ada ' + imgs.length + ' gambar kereta di kawasan menunggu sekolah di Malaysia, mengikut urutan. ' +
    'Untuk SETIAP gambar, baca nombor plat kenderaan Malaysia yang paling jelas. ' +
    'Balas JSON sahaja: {"plates":["ABC1234", ...]} dengan tepat ' + imgs.length + ' item mengikut urutan gambar — huruf besar, tanpa ruang; "" jika plat tidak boleh dibaca.';
  const parts = [{ text: prompt }].concat(imgs.map(b => ({ inline_data: { mime_type: 'image/jpeg', data: b } })));
  let res;
  try {
    res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ parts: parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
    });
  } catch (e) { return { ok: false, error: 'ai' }; }
  const code = res.getResponseCode();
  if (code === 429) return { ok: false, error: 'rate' };
  if (code !== 200) { Logger.log('Gemini ' + code + ': ' + String(res.getContentText()).slice(0, 300)); return { ok: false, error: 'ai' }; }
  try {
    const j = JSON.parse(res.getContentText());
    const t = j.candidates[0].content.parts.map(p => p.text || '').join('');
    const o = JSON.parse(t.replace(/^```(json)?|```$/g, '').trim());
    const arr = Array.isArray(o.plates) ? o.plates : (o.plate != null ? [o.plate] : []);
    return { ok: true, plates: imgs.map((_, i) => normPlat(arr[i])) };
  } catch (e) { return { ok: false, error: 'ai' }; }
}

/* ---------- Log group dismissal ---------- */
const TAJUK_LOG = ['TARIKH', 'MASA', 'GROUP', 'KERETA', 'PLAT', 'MESEJ', 'ID', 'BUTIRAN'];
const hariIni_ = () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
function groupHariIni_() {
  const cache = CacheService.getScriptCache(), ck = 'grp_' + hariIni_();
  const c = cache.get(ck);
  if (c) return JSON.parse(c);
  const sh = tab_(TAB_LOG, TAJUK_LOG);
  const v = sh.getDataRange().getDisplayValues(), hari = hariIni_(), out = [];
  for (let r = 1; r < v.length; r++) {
    if (teksSel_(v[r][0]) !== hari) continue;
    out.push({ id: String(v[r][6]), number: Number(v[r][2]) || 0, masa: teksSel_(v[r][1]), text: String(v[r][5]),
               plat: String(v[r][4]).split(/\s*,\s*/).filter(Boolean) });
  }
  out.sort((a, b) => a.number - b.number);
  try { cache.put(ck, JSON.stringify(out), 60); } catch (e) {}
  return out;
}
function groupSave_(g) {
  g = g || {};
  const id = String(g.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  const text = String(g.text || '').slice(0, 4000);
  if (!id || !text) return { ok: false, error: 'format' };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = tab_(TAB_LOG, TAJUK_LOG);
    const v = sh.getDataRange().getDisplayValues();
    if (!v.some((row, i) => i > 0 && String(row[6]) === id)) {
      const plat = (Array.isArray(g.plat) ? g.plat : []).slice(0, 40).map(p => String(p).slice(0, 20));
      if (String(v[0][7] || '').trim().toUpperCase() !== 'BUTIRAN') sh.getRange(1, 8).setValue('BUTIRAN').setFontWeight('bold');
      sh.appendRow(["'" + hariIni_(), "'" + Utilities.formatDate(new Date(), TZ, 'HH:mm'),
                    Math.max(1, Math.min(999, Number(g.number) || 1)), plat.length, plat.join(', '),
                    /^[=+\-@]/.test(text) ? "'" + text : text, id, butiranLog_(g.butiran)]);
    }
    CacheService.getScriptCache().remove('grp_' + hariIni_());
    buangLogLama_(sh);
  } finally { lock.releaseLock(); }
  return { ok: true, groups: groupHariIni_() };
}
/** Butiran group untuk laporan: [{p: plat, m: [[nama, kelas], …], t: 1 jika tiada dalam data}] → teks JSON. */
function butiranLog_(b) {
  if (!Array.isArray(b) || !b.length) return '';
  const t = JSON.stringify(b.slice(0, 40).map(x => {
    x = x || {};
    const o = { p: String(x.p || '').slice(0, 20), m: (Array.isArray(x.m) ? x.m : []).slice(0, 10).map(k => [bersih_(k && k[0], 100), bersih_(k && k[1], 40)]).filter(k => k[0]) };
    if (x.t) o.t = 1;
    return o;
  }));
  return t.length <= 40000 ? t : '';
}
function buangLogLama_(sh) {
  const cache = CacheService.getScriptCache(), ck = 'logPurge_' + hariIni_();
  if (cache.get(ck)) return;
  cache.put(ck, '1', 21600);
  const had = Utilities.formatDate(new Date(Date.now() - LOG_SIMPAN_HARI * 86400000), TZ, 'yyyy-MM-dd');
  const v = sh.getDataRange().getDisplayValues();
  for (let r = v.length - 1; r >= 1; r--) {
    const t = teksSel_(v[r][0]);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t) && t < had) sh.deleteRow(r + 1);
  }
}

/* =========================================================
   LAPORAN HARIAN PDF
   Setiap malam (lebih kurang 9:50) laporan PDF daripada tab LOG DISMISSAL dihantar melalui emel.
   Hari tanpa group: tiada emel. Alamat emel disimpan dalam Script Properties (LAPORAN_EMEL),
   bukan dalam kod ini kerana repo ini umum.
   ========================================================= */
const HARI_BM = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const BULAN_BM = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
function tarikhBM_(hari) {
  const a = hari.split('-').map(Number);
  return HARI_BM[new Date(Date.UTC(a[0], a[1] - 1, a[2])).getUTCDay()] + ', ' + a[2] + ' ' + BULAN_BM[a[1] - 1] + ' ' + a[0];
}
function jamBM_(hm) {
  const m = String(hm).match(/^(\d{1,2}):(\d{2})/); if (!m) return String(hm || '-');
  const h = Number(m[1]);
  return (h % 12 || 12) + ':' + m[2] + ' ' + (h < 12 ? 'pg' : h < 19 ? 'ptg' : 'mlm');
}
/** Rekod lama tanpa BUTIRAN: baca nama daripada mesej WhatsApp (plat bagi setiap nama tidak diketahui). */
function muridDariMesej_(teks) {
  const out = [];
  String(teks || '').split('\n').forEach(b => {
    const m = b.match(/^\s*\d+\.\s+(.+?)\s*$/); if (!m) return;
    const x = m[1].match(/^\(no\. pendaftaran (.+) tiada dalam data\)$/);
    if (x) { out.push({ plat: x[1], nama: '', kelas: '' }); return; }
    const n = m[1].match(/^(.*?)\s*\(([^()]*)\)$/);
    out.push({ plat: '', nama: n ? n[1] : m[1], kelas: n ? n[2] : '' });
  });
  return out;
}
function dataLaporan_(hari) {
  const v = tab_(TAB_LOG, TAJUK_LOG).getDataRange().getDisplayValues(), groups = [];
  for (let r = 1; r < v.length; r++) {
    if (teksSel_(v[r][0]) !== hari) continue;
    let b = null;
    try { b = JSON.parse(v[r][7] || 'null'); } catch (e) {}
    const baris = [];
    if (Array.isArray(b)) b.forEach(x => {
      if (x.t) baris.push({ plat: x.p, nama: '', kelas: '' });
      else (x.m || []).forEach(k => baris.push({ plat: x.p, nama: k[0], kelas: k[1] }));
    });
    groups.push({ no: Number(v[r][2]) || 0, masa: teksSel_(v[r][1]), kereta: Number(v[r][3]) || 0,
                  baris: Array.isArray(b) ? baris : muridDariMesej_(v[r][5]) });
  }
  groups.sort((a, b) => a.no - b.no || (a.masa < b.masa ? -1 : a.masa > b.masa ? 1 : 0));
  const masa = groups.map(g => g.masa).filter(Boolean).sort();
  return { hari: hari, groups: groups, kereta: groups.reduce((n, g) => n + g.kereta, 0),
           pelajar: groups.reduce((n, g) => n + g.baris.filter(x => x.nama).length, 0),
           mula: masa[0] || '', akhir: masa[masa.length - 1] || '' };
}
function laporanHtml_(d, logo) {
  const BIRU = '#1F6FAE', LEMBUT = '#EEF3F8', GARIS = '#B9C6D3';
  const ruj = 'ST/DSM/' + d.hari.slice(0, 4) + '/' + d.hari.slice(5).replace('-', ''), tarikh = tarikhBM_(d.hari);
  const td = 'border:1px solid ' + GARIS + ';padding:5px 7px;vertical-align:middle;';
  const ringkas = [['Tarikh', tarikh], ['Jumlah group dihantar', d.groups.length], ['Jumlah kereta', d.kereta], ['Jumlah pelajar', d.pelajar],
                   ['Group pertama', jamBM_(d.mula)], ['Group terakhir', jamBM_(d.akhir)]];
  let bil = 0, rows = '';
  d.groups.forEach((g, gi) => g.baris.forEach((x, i) => {
    const s = td + (i === 0 && gi > 0 ? 'border-top:2px solid ' + BIRU + ';' : '');
    rows += '<tr' + (gi % 2 ? ' bgcolor="' + LEMBUT + '"' : '') + '><td style="' + s + '">' + (++bil) + '</td>' +
      '<td style="' + s + '"><b>' + (i ? '' : g.no) + '</b></td><td style="' + s + '">' + (i ? '' : esc_(jamBM_(g.masa))) + '</td>' +
      '<td style="' + s + '"><b>' + esc_(x.plat || '-') + '</b></td>' +
      '<td style="' + s + '">' + (x.nama ? esc_(x.nama) : '<i style="color:#B4400F">Tiada dalam data pelajar</i>') + '</td>' +
      '<td style="' + s + '">' + esc_(x.kelas) + '</td></tr>';
  }));
  const kepala = [['Bil.', 6], ['Group', 8], ['Masa', 12], ['No. Plat', 15], ['Nama Pelajar', 40], ['Kelas', 19]];
  const tajuk = t => '<p style="color:' + BIRU + ';font-size:11pt;font-weight:bold;margin:18px 0 6px">' + t + '</p>';
  return '<html><head><meta charset="utf-8"><style>@page{size:A4;margin:16mm 18mm}body{font-family:Arial,Helvetica,sans-serif;font-size:9.5pt;color:#1A1A1A;margin:0}table{border-collapse:collapse;width:100%}tr{page-break-inside:avoid}</style></head><body>' +
    '<table><tr><td style="width:170px;vertical-align:middle">' + (logo ? '<img src="' + logo + '" width="150">' : '') + '</td><td style="vertical-align:middle">' +
    '<div style="font-size:15pt;font-weight:bold;color:' + BIRU + '">SEKOLAH TINTA</div><div style="font-size:8.5pt;color:#5F6B76">Sistem Pengurusan Dismissal</div>' +
    '<div style="font-size:9pt;color:#5F6B76;margin-top:4px">No. Rujukan: <b>' + ruj + '</b><br>Tarikh: <b>' + tarikh + '</b></div></td></tr></table>' +
    '<div style="border-top:2px solid ' + BIRU + ';border-bottom:3px solid #F2D20C;height:0;font-size:0;margin:10px 0 16px"></div>' +
    '<p style="text-align:center;font-size:12.5pt;font-weight:bold;margin:0">LAPORAN HARIAN PENGAMBILAN PELAJAR (DISMISSAL)</p>' +
    tajuk('1. RINGKASAN') + '<table>' + ringkas.map(x => '<tr><td bgcolor="' + LEMBUT + '" style="' + td + 'width:32%">' + x[0] + '</td><td style="' + td + '"><b>' + esc_(x[1]) + '</b></td></tr>').join('') + '</table>' +
    tajuk('2. BUTIRAN PENGAMBILAN MENGIKUT GROUP') + '<table><thead><tr bgcolor="' + BIRU + '">' +
    kepala.map(k => '<th style="' + td + 'width:' + k[1] + '%;text-align:left;color:#FFFFFF;font-size:8.5pt">' + k[0] + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div style="page-break-inside:avoid">' + tajuk('3. PENGESAHAN') + '<table><tr><td style="width:50%;vertical-align:top"><span style="color:#5F6B76">Disediakan oleh:</span><br><b>Sistem Dismissal</b><br>(dijana secara automatik)</td>' +
    '<td style="vertical-align:top"><span style="color:#5F6B76">Disemak oleh:</span><br><br><br><br>..............................................<br>Nama:<br>Jawatan:<br>Tarikh:</td></tr></table></div>' +
    '<p style="border-top:1px solid ' + GARIS + ';color:#5F6B76;font-size:7.5pt;padding-top:5px;margin-top:20px">Sekolah Tinta | ' + ruj + ' | Untuk kegunaan dalaman sahaja | Dijana ' +
    Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') + '</p></body></html>';
}
function logoLaporan_() {
  try {
    const r = UrlFetchApp.fetch(PORTAL_URL + 'assets/logo.png', { muteHttpExceptions: true });
    return r.getResponseCode() === 200 ? 'data:image/png;base64,' + Utilities.base64Encode(r.getBlob().getBytes()) : '';
  } catch (e) { return ''; }   // laporan tetap dihantar tanpa logo
}
/** Hantar laporan satu hari melalui emel dan/atau Telegram. paksa = hantar walaupun sudah dihantar.
    Setiap saluran ada tanda sendiri: jika satu gagal, yang satu lagi tetap dihantar. */
function hantarLaporan_(hari, paksa) {
  const props = PropertiesService.getScriptProperties(), to = senaraiEmel_(props.getProperty('LAPORAN_EMEL')), tg = propV_('TG_CHAT') && propV_('TG_TOKEN');
  if (!to.length && !tg) return { ok: false, error: 'emel' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const perluEmel = to.length && (paksa || props.getProperty('LAPORAN_AKHIR') !== hari);
    const perluTg = tg && (paksa || props.getProperty('LAPORAN_AKHIR_TG') !== hari);
    if (!perluEmel && !perluTg) return { ok: false, error: 'sudah' };
    const d = dataLaporan_(hari);
    if (!d.groups.length) return { ok: false, error: 'kosong' };
    const tarikh = tarikhBM_(hari), ringkas = d.groups.length + ' group, ' + d.kereta + ' kereta, ' + d.pelajar + ' pelajar';
    const pdf = Utilities.newBlob(laporanHtml_(d, logoLaporan_()), 'text/html', 'laporan.html').getAs('application/pdf').setName('Laporan-Dismissal-' + hari + '.pdf');
    const siap = [], gagal = [];
    if (perluEmel) try {
      MailApp.sendEmail({ to: to.join(','), name: 'Sekolah Tinta', subject: 'Laporan Dismissal — ' + tarikh, attachments: [pdf],
        body: 'Assalamualaikum,\n\nBersama-sama ini dilampirkan Laporan Harian Pengambilan Pelajar (Dismissal) bagi ' + tarikh + '.\n\n' +
              'Ringkasan: ' + ringkas + '.\n\n' +
              'Emel ini dijana secara automatik oleh Sistem Dismissal Sekolah Tinta.' });
      props.setProperty('LAPORAN_AKHIR', hari);
      siap.push('emel ' + to.join(', '));
    } catch (e) { gagal.push('Emel: ' + (e.message || e)); }
    if (perluTg) try {
      tgFail_(pdf, 'Laporan Dismissal — ' + tarikh + '\n' + ringkas);
      props.setProperty('LAPORAN_AKHIR_TG', hari);
      siap.push('Telegram ' + propV_('TG_NAMA'));
    } catch (e) { gagal.push('Telegram: ' + (e.message || e)); }
    return { ok: !gagal.length, error: gagal.length ? 'gagal' : '', gagal: gagal, siap: siap, ringkas: ringkas };
  } finally { lock.releaseLock(); }
}

/* ---------- Telegram ----------
   Token bot dan chat disimpan dalam Script Properties (TG_TOKEN, TG_CHAT, TG_NAMA), bukan dalam repo. */
function tgPanggil_(kaedah, payload, token) {
  let res;
  // Ralat rangkaian Google memaparkan URL penuh (ada token), jadi mesej asal tidak ditunjukkan
  try { res = UrlFetchApp.fetch('https://api.telegram.org/bot' + (token || propV_('TG_TOKEN')) + '/' + kaedah, { method: 'post', payload: payload || {}, muteHttpExceptions: true }); }
  catch (e) { throw new Error('tidak dapat menghubungi Telegram'); }
  let j = {};
  try { j = JSON.parse(res.getContentText()); } catch (e) {}
  if (j.ok) return j.result;
  const err = new Error(j.description || 'ralat ' + res.getResponseCode());
  err.pindah = j.parameters && j.parameters.migrate_to_chat_id;   // group dinaik taraf: ID chat bertukar
  throw err;
}
function tgFail_(pdf, kapsyen) {
  const hantar = () => tgPanggil_('sendDocument', { chat_id: propV_('TG_CHAT'), caption: kapsyen, document: pdf });
  try { return hantar(); }
  catch (e) {
    if (!e.pindah) throw e;
    PropertiesService.getScriptProperties().setProperty('TG_CHAT', String(e.pindah));
    return hantar();
  }
}
/** Chat yang pernah menghantar mesej kepada bot / group yang baru menambah bot. */
function tgChat_(token) {
  const m = {};
  tgPanggil_('getUpdates', { limit: '100' }, token).forEach(u => {
    const x = u.my_chat_member || u.message || u.channel_post; if (!x || !x.chat) return;
    const c = x.chat;
    if (u.my_chat_member && /^(left|kicked)$/.test((x.new_chat_member || {}).status)) { delete m[c.id]; return; }
    if (x.migrate_to_chat_id) { delete m[c.id]; return; }
    m[c.id] = { id: String(c.id), nama: (c.title || [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Chat') + (c.type === 'private' ? ' (peribadi)' : ' (group)') };
  });
  return Object.keys(m).map(k => m[k]);
}
function sambungTelegram() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties(), OKC = ui.ButtonSet.OK_CANCEL;
  const lama = propV_('TG_TOKEN');
  const r = ui.prompt('✈ Telegram (1/2): token bot', 'Dalam Telegram, buka @BotFather → /newbot → salin token dan tampal di sini.' +
    (lama ? '\n(Kosongkan dan tekan OK untuk guna bot sedia ada.)' : ''), OKC);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const token = r.getResponseText().trim() || lama;
  if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token)) { ui.alert('Token tidak sah. Tiada apa yang ditukar.'); return; }
  try {
    const bot = tgPanggil_('getMe', {}, token);
    if (ui.alert('✈ Telegram (2/2): pilih penerima', 'Bot: @' + bot.username + '\n\nUntuk group: masukkan bot ini ke dalam group itu, kemudian taip /start@' + bot.username +
      ' dalam group.\nUntuk diri sendiri: buka bot ini dan tekan Start.\n\nSelepas itu tekan OK.', OKC) !== ui.Button.OK) return;
    const chat = tgChat_(token);
    if (!chat.length) { ui.alert('Bot belum menerima apa-apa mesej. Taip /start@' + bot.username + ' dalam group, kemudian cuba semula menu ini.'); return; }
    const p = ui.prompt('Hantar laporan ke mana?', 'Laporan ada nama murid. Pastikan hanya staf sekolah dalam group itu.\n\n' +
      chat.map((c, i) => (i + 1) + '. ' + c.nama).join('\n') + '\n\nTaip nombor pilihan:', OKC);
    if (p.getSelectedButton() !== ui.Button.OK) return;
    const c = chat[Number(p.getResponseText().trim()) - 1];
    if (!c) { ui.alert('Nombor tidak sah. Tiada apa yang ditukar.'); return; }
    tgPanggil_('sendMessage', { chat_id: c.id, text: '✓ Laporan Dismissal Sekolah Tinta akan dihantar di sini setiap malam, lebih kurang 9:50.' }, token);
    props.setProperties({ TG_TOKEN: token, TG_CHAT: c.id, TG_NAMA: c.nama });
    pasangJamLaporan_();
    ui.alert('✓ Telegram disambung: ' + c.nama + '. Mesej percubaan sudah dihantar.');
  } catch (e) { ui.alert('Gagal: ' + (e.message || e) + '. Tetapan lama tidak ditukar.'); }
}
function putusTelegram() {
  const props = PropertiesService.getScriptProperties();
  ['TG_TOKEN', 'TG_CHAT', 'TG_NAMA', 'LAPORAN_AKHIR_TG'].forEach(k => props.deleteProperty(k));
  SpreadsheetApp.getUi().alert('Telegram diputuskan. Laporan melalui emel tidak berubah.');
}
/** Dipanggil oleh jam harian (jangan tukar nama fungsi ini). */
function laporanHarian() {
  const r = hantarLaporan_(hariIni_(), false);
  if (r.error === 'gagal') throw new Error(r.gagal.join(' | '));   // supaya Google maklumkan pemilik
}

function buangJamLaporan_() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'laporanHarian') ScriptApp.deleteTrigger(t); });
}
function pasangJamLaporan_() {
  buangJamLaporan_();
  ScriptApp.newTrigger('laporanHarian').timeBased().everyDays(1).atHour(21).nearMinute(50).inTimezone(TZ).create();
}
function hidupkanLaporan() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  const lama = props.getProperty('LAPORAN_EMEL') || akaunEmel_();
  const r = ui.prompt('📄 Laporan harian PDF', 'Hantar laporan setiap malam (lebih kurang 9:50) ke emel mana?\n' +
    (lama ? 'Kosongkan dan tekan OK untuk guna: ' + lama : ''), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const to = senaraiEmel_(r.getResponseText().trim() || lama);
  if (!to.length) { ui.alert('Alamat emel tidak sah. Tiada apa yang ditukar.'); return; }
  props.setProperty('LAPORAN_EMEL', to.join(','));
  pasangJamLaporan_();
  ui.alert('✓ Laporan harian dihidupkan', 'Dihantar ke ' + to.join(', ') + ' setiap malam, lebih kurang 9:50. Tiada emel jika tiada group pada hari itu.', ui.ButtonSet.OK);
}
function matikanLaporan() {
  buangJamLaporan_();
  SpreadsheetApp.getUi().alert('Laporan harian dimatikan. (Jika akaun Google lain yang menghidupkannya, matikan dari akaun itu.)');
}
function hantarLaporanSekarang() {
  const r = hantarLaporan_(hariIni_(), true);
  SpreadsheetApp.getUi().alert(r.ok ? '✓ Laporan dihantar: ' + r.siap.join(' dan ') + ' (' + r.ringkas + ').'
    : r.error === 'gagal' ? '⚠ ' + r.gagal.join('\n') + (r.siap.length ? '\n✓ Berjaya: ' + r.siap.join(', ') : '')
    : r.error === 'kosong' ? 'Tiada group dihantar hari ini, jadi tiada laporan.'
    : 'Belum ada penerima. Pilih menu 📄 Hidupkan laporan harian atau ✈ Sambung Telegram dahulu.');
}

/* ---------- Menu ---------- */
function janaLinkGuru() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('GURU_KEY')) {
    const a = ui.alert('Jana link guru baru?', 'Link lama dalam OSC akan TERUS tidak boleh digunakan. Tampal link baru ke OSC selepas ini. Teruskan?', ui.ButtonSet.YES_NO);
    if (a !== ui.Button.YES) return;
  }
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let k = '';
  for (let i = 0; i < 28; i++) k += huruf.charAt(Math.floor(Math.random() * huruf.length));
  props.setProperty('GURU_KEY', k);
  const url = PORTAL_URL + 'guru/#k=' + k;
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;line-height:1.5">' +
    '<p style="margin:0 0 8px">Salin link ini dan tampal dalam <b>OSC</b> (butang Dismissal untuk cikgu):</p>' +
    '<textarea id="t" readonly style="width:100%;height:64px;font-size:13px" onclick="this.select()">' + url + '</textarea>' +
    '<button onclick="var t=document.getElementById(\'t\');t.select();document.execCommand(\'copy\');this.textContent=\'✓ Disalin\'" ' +
    'style="margin-top:8px;background:#0a3fd0;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-weight:bold">Salin link</button>' +
    '<p style="font-size:12px;color:#555;margin:12px 0 0">Jangan kongsi link ini kepada ibu bapa / umum: ia memaparkan nama murid. ' +
    'Jika link bocor, jana link baru (link lama terus mati).</p></div>').setWidth(460).setHeight(250);
  ui.showModalDialog(html, '🔑 Link app Dismissal guru');
}
function tetapkanKunciGemini() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('🤖 Kunci Gemini (baca gambar no. pendaftaran)',
    'Buka aistudio.google.com → Get API key → Create API key, kemudian tampal di sini.\n' +
    '(Kosongkan dan tekan OK untuk buang kunci.)', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const k = r.getResponseText().trim();
  const props = PropertiesService.getScriptProperties();
  if (!k) { props.deleteProperty('GEMINI_KEY'); ui.alert('Kunci Gemini dibuang. Cikgu perlu taip no. pendaftaran.'); return; }
  props.setProperty('GEMINI_KEY', k);
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (props.getProperty('GEMINI_MODEL') || GEMINI_MODEL_ASAL),
    { muteHttpExceptions: true, headers: { 'x-goog-api-key': k } });
  ui.alert(res.getResponseCode() === 200 ? '✓ Kunci Gemini disimpan dan berfungsi.'
    : '⚠ Kunci disimpan, tetapi Gemini membalas ralat ' + res.getResponseCode() + '. Semak kunci di aistudio.google.com.');
}
function semakPlat() {
  const d = bacaSheet(), c = d.col;
  let ada = 0, tiada = 0;
  const contoh = [];
  for (let r = 1; r < d.values.length; r++) {
    if (!String(d.values[r][c.nama]).trim()) continue;
    if (c.plat >= 0 && platDariSel_(d.values[r][c.plat]).length) ada++;
    else { tiada++; if (contoh.length < 15) contoh.push('• ' + d.values[r][c.nama] + ' (' + d.values[r][c.kelas] + ')'); }
  }
  let guru = 0; try { guru = bacaPlatGuru_().length; } catch (e) {}
  SpreadsheetApp.getUi().alert('🚗 Semak no. pendaftaran kereta',
    '✓ ' + ada + ' murid sudah ada no. pendaftaran (diisi ibu bapa)\n✗ ' + tiada + ' murid belum ada no. pendaftaran\n' +
    '📝 ' + guru + ' entri ditambah oleh cikgu (tab ' + TAB_PLAT_GURU + ')\n\n' +
    (contoh.length ? 'Belum ada no. pendaftaran:\n' + contoh.join('\n') + (tiada > contoh.length ? '\n…' : '') : ''),
    SpreadsheetApp.getUi().ButtonSet.OK);
}

/* =========================================================
   PENGUMUMAN KEPADA IBU BAPA (manual) + notifikasi phone (Web Push, tanpa Firebase)
   Admin tulis pengumuman di laman admin (bahagian 7) dan tekan Hantar:
   1) Popup dalam portal/app: keluar SEKALI pada setiap phone yang membuka portal sehingga tarikh
      "Papar sehingga" (dibaca daripada ?action=config → umum).
   2) Notifikasi phone: serta-merta kepada ibu bapa yang pasang app dan tekan 🔔 Hidupkan dalam Kad Saya.
   - Push tanpa kandungan: telefon bertanya mesejnya kepada Web App (?action=notis&e=...).
   - Kunci VAPID dijana sendiri sekali dan disimpan dalam Script Properties (VAPID_PRIVATE, VAPID_PUBLIC).
   - Langganan disimpan dalam tab LANGGANAN NOTIFIKASI.
   - Tiada jadual / jam: notifikasi harian waktu balik (v17–v21) telah dibuang.
   ========================================================= */
const TAB_LANGGAN = 'LANGGANAN NOTIFIKASI';
function propV_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }
/** Pengumuman terakhir (walaupun sudah tamat) */
function umumSemasa_() {
  try { return JSON.parse(propV_('UMUM') || 'null'); } catch (e) { return null; }
}
/** Pengumuman yang masih dipaparkan (hari ini <= sehingga) untuk portal; null jika tiada */
/** Pengumuman 3 bahasa: { utama, tajuk:{en,ms,ar}, isi:{en,ms,ar} }. Bahasa kosong = teks bahasa utama. */
function umumNorm_(u) {
  if (!u) return null;
  const utama = LANG_KOD.indexOf(u.utama) >= 0 ? u.utama : 'ms';
  const isi3 = v => {
    const o = {}, asal = typeof v === 'string' ? { [utama]: v } : (v || {});
    LANG_KOD.forEach(l => { o[l] = String(asal[l] || '').trim(); });
    const pokok = o[utama] || LANG_KOD.map(l => o[l]).filter(Boolean)[0] || '';
    LANG_KOD.forEach(l => { if (!o[l]) o[l] = pokok; });
    return o;
  };
  return Object.assign({}, u, { utama: utama, tajuk: isi3(u.tajuk), isi: isi3(u.isi) });
}
function umumSah_() {
  const u = umumNorm_(umumSemasa_());
  if (!u || !u.id || !u.sehingga || hariIni_() > u.sehingga) return null;
  return { id: u.id, utama: u.utama, tajuk: u.tajuk, isi: u.isi, sehingga: u.sehingga, masa: u.masa };
}
function umumAdmin_() {
  const c = { semasa: umumNorm_(umumSemasa_()), aktif: !!umumSah_() };
  try { c.telefon = bacaLanggan_().length; } catch (e) { c.telefon = 0; }
  return c;
}
/** Untuk portal ibu bapa: kunci awam sahaja (untuk butang 🔔 Hidupkan) */
function notisAwam_() {
  let kunci = '';
  try { sediaVapid_(); kunci = propV_('VAPID_PUBLIC'); } catch (e) {}
  return { aktif: !!kunci, kunci: kunci };
}


// ---------- kunci & JWT VAPID ----------
function sediaVapid_() {
  if (propV_('VAPID_PRIVATE') && propV_('VAPID_PUBLIC')) return;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (propV_('VAPID_PRIVATE') && propV_('VAPID_PUBLIC')) return;
    const benih = sha256_(baitTeks_([Utilities.getUuid(), Utilities.getUuid(), Utilities.getUuid(), Date.now(), Math.random()].join('|')));
    const d = bigDari_(benih) % (EC.n - B1_) + B1_;
    const Q = darabTitik_(d, EC.G);
    const props = PropertiesService.getScriptProperties();
    props.setProperty('VAPID_PRIVATE', b64u_(baitDari_(d, 32)));
    props.setProperty('VAPID_PUBLIC', b64u_([4].concat(baitDari_(Q[0], 32), baitDari_(Q[1], 32))));
  } finally { lock.releaseLock(); }
}
function jwtVapid_(aud) {
  const cache = CacheService.getScriptCache(), kunci = 'vapid_' + b64u_(sha256_(baitTeks_(aud))).slice(0, 16);
  const c = cache.get(kunci);
  if (c) return c;
  const kepala = b64u_(baitTeks_(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const isi = b64u_(baitTeks_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 4 * 3600, sub: PORTAL_URL })));
  const tanda = es256_(baitTeks_(kepala + '.' + isi), bigDari_(b64uDec_(propV_('VAPID_PRIVATE'))));
  const jwt = kepala + '.' + isi + '.' + b64u_(tanda);
  try { cache.put(kunci, jwt, 2 * 3600); } catch (e) {}
  return jwt;
}
function mintaPush_(ep) {
  return {
    url: ep, method: 'post', payload: '', muteHttpExceptions: true,
    headers: { TTL: '1800', Urgency: 'high', Authorization: 'vapid t=' + jwtVapid_(ep.match(/^https:\/\/[^/]+/)[0]) + ', k=' + propV_('VAPID_PUBLIC') }
  };
}

// ---------- langganan ----------
function tabLanggan_() {
  const ss = getSS_();
  let sh = ss.getSheetByName(TAB_LANGGAN);
  if (!sh) {
    sh = ss.insertSheet(TAB_LANGGAN);
    sh.getRange(1, 1, 1, 7).setValues([['ID', 'ENDPOINT', 'IC (KAD DALAM PHONE)', 'PERANTI', 'DIDAFTAR', 'DIKEMASKINI', 'BAHASA']]);
    sh.setFrozenRows(1);
  } else if (!String(sh.getRange(1, 7).getDisplayValues()[0][0] || '').trim()) {
    sh.getRange(1, 7).setValue('BAHASA');   // tab lama (sebelum v23)
  }
  return sh;
}
function bacaLanggan_() {
  const sh = tabLanggan_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 7).getDisplayValues().map((r, i) => ({
    baris: i + 2, id: String(r[0]), endpoint: String(r[1]),
    ic: String(r[2]).split(/[;,\s]+/).map(normKey).filter(Boolean), dev: String(r[3]),
    lang: LANG_KOD.indexOf(String(r[6]).trim()) >= 0 ? String(r[6]).trim() : ''
  })).filter(x => x.endpoint);
}
function idLanggan_(ep) { return b64u_(sha256_(baitTeks_(ep))).slice(0, 22); }
// Hanya pelayan push pelayar yang dikenali (Chrome/Android, Safari/iPhone, Firefox, Edge).
const HOS_PUSH = /^https:\/\/(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]*push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
function endpointSah_(ep) { return /^https:\/\/[^\s"<>]{10,900}$/.test(ep) && HOS_PUSH.test(ep) ? ep : ''; }
function padamLanggan_(senarai) {
  const sh = tabLanggan_();
  senarai.map(x => x.baris).sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
}

/** Ibu bapa hidupkan / kemas kini notifikasi. body: { sub, kad:[{ic,kod}], dev } */
function langganNotis_(b) {
  sediaVapid_();
  const ep = endpointSah_(String((b.sub && b.sub.endpoint) || ''));
  if (!ep) return { ok: false, error: 'sub' };
  const dev = String(b.dev || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64);
  const lang = LANG_KOD.indexOf(b.lang) >= 0 ? b.lang : '';
  const kad = (Array.isArray(b.kad) ? b.kad : []).slice(0, 8), ic = [];
  for (let i = 0; i < kad.length; i++) {
    const k = normKey(String(kad[i] && kad[i].ic || '')), kd = normKod(String(kad[i] && kad[i].kod || ''));
    if (!k || !kd) continue;
    if (terlaluSalah_(k)) return { ok: false, error: 'busy' };
    const m = cariMurid(k, kd, true);
    if (!m) { catatSalah_(k); continue; }
    if (ic.indexOf(m.ic) < 0) ic.push(m.ic);
  }
  if (!ic.length) return { ok: false, error: 'notfound' };
  const id = idLanggan_(ep), kini = new Date();
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = tabLanggan_();
    const ada = bacaLanggan_().filter(x => x.id === id)[0];
    if (ada) { sh.getRange(ada.baris, 3, 1, 2).setValues([[ic.join(' ; '), dev]]); sh.getRange(ada.baris, 6, 1, 2).setValues([[kini, lang]]); }
    else {
      if (sh.getLastRow() > 5000) return { ok: false, error: 'penuh' };
      sh.appendRow([id, ep, ic.join(' ; '), dev, kini, kini, lang]);
    }
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function hentiNotis_(b) {
  const ep = endpointSah_(String(b.endpoint || ''));
  if (!ep) return { ok: true };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const s = bacaLanggan_().filter(x => x.id === idLanggan_(ep))[0];
    if (s) padamLanggan_([s]);
  } finally { lock.releaseLock(); }
  return { ok: true };
}
/** Telefon bertanya: "apa mesej untuk saya?" — ujian (jika baru ditekan) atau pengumuman semasa */
function notis_(ep) {
  ep = endpointSah_(String(ep || ''));
  if (!ep) return { notis: [] };
  const c = CacheService.getScriptCache().get('notis_' + idLanggan_(ep));
  let n = null;
  try { n = c ? JSON.parse(c) : null; } catch (e) { n = null; }
  if (!n) {
    const u = umumSah_();
    if (u) {
      const l = CacheService.getScriptCache().get('umL_' + idLanggan_(ep)) || u.utama;
      n = { tajuk: u.tajuk[l] || u.tajuk[u.utama], isi: u.isi[l] || u.isi[u.utama], tag: 'umum-' + u.id, url: './?umum=' + u.id };
    }
  }
  return { notis: n ? [n] : [] };
}
/** Ibu bapa tekan "Uji": satu notifikasi ujian ke telefon itu sahaja (had 5 / 10 minit). */
function ujiNotis_(b) {
  sediaVapid_();
  const ep = endpointSah_(String(b.endpoint || ''));
  const s = ep ? bacaLanggan_().filter(x => x.id === idLanggan_(ep))[0] : null;
  if (!s) return { ok: false, error: 'tiada' };
  const cache = CacheService.getScriptCache(), kHad = 'ujiNotis_' + s.id;
  const kali = Number(cache.get(kHad) || 0);
  if (kali >= 5) return { ok: false, error: 'had' };
  cache.put(kHad, String(kali + 1), 600);
  const UJI = {
    ms: ['🔔 Ujian notifikasi Dismissal Card', 'Notifikasi berfungsi. Pengumuman sekolah akan dihantar ke phone ini.'],
    en: ['🔔 Dismissal Card test notification', 'Notifications work. School announcements will be sent to this phone.'],
    ar: ['🔔 إشعار تجريبي من بطاقة الانصراف', 'الإشعارات تعمل. ستصل إعلانات المدرسة إلى هذا الهاتف.']
  }[s.lang || 'ms'];
  cache.put('notis_' + s.id, JSON.stringify({ tajuk: UJI[0], isi: UJI[1], tag: 'uji', url: './' }), 120);
  const r = UrlFetchApp.fetchAll([mintaPush_(s.endpoint)])[0], c = r.getResponseCode();
  if (c === 404 || c === 410) {
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try { padamLanggan_([s]); } finally { lock.releaseLock(); }
    return { ok: false, error: 'tamat' };
  }
  if (c < 200 || c >= 300) { console.warn('Uji push ' + c + ': ' + String(r.getContentText()).slice(0, 200)); return { ok: false, error: 'gagal' }; }
  return { ok: true };
}

// ---------- hantar pengumuman ----------
/** Admin: simpan pengumuman & hantar notifikasi kepada semua phone berdaftar. u: { tajuk, isi, sehingga:'yyyy-MM-dd' } */
function hantarUmum_(u) {
  const utama = LANG_KOD.indexOf(u.utama) >= 0 ? u.utama : 'ms';
  const ambil = (v, had) => { const o = {}, asal = typeof v === 'string' ? { [utama]: v } : (v || {});
    LANG_KOD.forEach(l => { o[l] = teks_(asal[l], had).trim(); }); return o; };
  const tajuk = ambil(u.tajuk, 80), isi = ambil(u.isi, 500);
  if (!tajuk[utama] || !isi[utama]) return { ok: false, error: 'kosong' };
  const hari = hariIni_(), had = Utilities.formatDate(new Date(Date.now() + 60 * 86400000), TZ, 'yyyy-MM-dd');
  let sehingga = /^\d{4}-\d{2}-\d{2}$/.test(String(u.sehingga || '')) ? String(u.sehingga) : hari;
  if (sehingga < hari) sehingga = hari;
  if (sehingga > had) sehingga = had;
  const kini = new Date(), id = kini.getTime().toString(36);
  const rekod = { id: id, utama: utama, tajuk: tajuk, isi: isi, sehingga: sehingga, masa: Utilities.formatDate(kini, TZ, 'dd/MM/yyyy HH:mm'), n: 0 };
  const props = PropertiesService.getScriptProperties();
  props.setProperty('UMUM', JSON.stringify(rekod));
  CacheService.getScriptCache().remove('configPub');
  try { buangJamNotis_(); } catch (e) {}
  // notifikasi phone
  let berjaya = 0, buang = [];
  if (propV_('VAPID_PRIVATE')) {
    const subs = bacaLanggan_();
    // bahasa setiap phone (untuk notis_ bila phone bertanya mesejnya)
    const cache = CacheService.getScriptCache();
    for (let i = 0; i < subs.length; i += 500) {
      const o = {}; subs.slice(i, i + 500).forEach(x => { o['umL_' + x.id] = x.lang || utama; }); cache.putAll(o, 21600);
    }
    // 50 telefon setiap kumpulan, berselang 3 saat: telefon tidak bertanya mesej serentak
    for (let i = 0; i < subs.length; i += 50) {
      if (i) Utilities.sleep(3000);
      UrlFetchApp.fetchAll(subs.slice(i, i + 50).map(x => mintaPush_(x.endpoint))).forEach((r, j) => {
        const k = r.getResponseCode();
        if (k >= 200 && k < 300) berjaya++;
        else if (k === 404 || k === 410) buang.push(subs[i + j]);
        else console.warn('Push ' + k + ': ' + String(r.getContentText()).slice(0, 200));
      });
    }
    if (buang.length) {
      const lock = LockService.getScriptLock();
      if (lock.tryLock(10000)) { try { padamLanggan_(buang); } finally { lock.releaseLock(); } }
    }
  }
  rekod.n = berjaya; rekod.buang = buang.length;
  props.setProperty('UMUM', JSON.stringify(rekod));
  Logger.log('Pengumuman "' + tajuk[utama] + '": ' + berjaya + ' telefon');
  return { ok: true, n: berjaya, buang: buang.length };
}
/** Admin: hentikan popup pengumuman semasa (sehingga = semalam) */
function tamatUmum_() {
  const u = umumSemasa_(); if (!u) return;
  u.sehingga = Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd');
  PropertiesService.getScriptProperties().setProperty('UMUM', JSON.stringify(u));
  CacheService.getScriptCache().remove('configPub');
}
/** Jam lama notifikasi harian (v17–v21): buang jika masih ada. */
function buangJamNotis_() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'semakNotisWaktuBalik') ScriptApp.deleteTrigger(t); });
}
/** Dipanggil oleh jam lama jika masih wujud selepas kemas kini: buang dirinya sendiri, tiada notifikasi dihantar. */
function semakNotisWaktuBalik() { try { buangJamNotis_(); } catch (e) {} }


// ---------- bait, pengekodan & lengkung P-256 (ECDSA ES256) — sama seperti app Sukan ----------
const B0_ = BigInt(0), B1_ = BigInt(1), B2_ = BigInt(2), B3_ = BigInt(3), B8_ = BigInt(8), B255_ = BigInt(255);
const EC = {
  p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
  n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  G: [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
      BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')]
};

// ---------- bait & pengekodan ----------
function u8_(b) { return Array.prototype.map.call(b, x => x & 255); }
function s8_(b) { return b.map(x => (x & 255) > 127 ? (x & 255) - 256 : (x & 255)); }
function baitTeks_(s) { return u8_(Utilities.newBlob(String(s)).getBytes()); }
function b64u_(b) { return Utilities.base64EncodeWebSafe(s8_(b)).replace(/=+$/, ''); }
function b64uDec_(s) { s = String(s); while (s.length % 4) s += '='; return u8_(Utilities.base64DecodeWebSafe(s)); }
function sha256_(b) { return u8_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s8_(b))); }
function hmac_(kunci, mesej) { return u8_(Utilities.computeHmacSha256Signature(s8_(mesej), s8_(kunci))); }
function bigDari_(b) { let x = B0_; b.forEach(v => { x = (x << B8_) + BigInt(v); }); return x; }
function baitDari_(x, n) { const o = []; for (let i = 0; i < n; i++) { o.unshift(Number(x & B255_)); x >>= B8_; } return o; }

// ---------- lengkung P-256 (ECDSA ES256) ----------
function modp_(a, m) { const r = a % m; return r < B0_ ? r + m : r; }
function songsang_(a, m) {
  let [r0, r1] = [modp_(a, m), m], [s0, s1] = [B1_, B0_];
  while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  return modp_(s0, m);
}
function tambahTitik_(P, Q) {
  if (!P) return Q; if (!Q) return P;
  const p = EC.p;
  let l;
  if (P[0] === Q[0]) {
    if (modp_(P[1] + Q[1], p) === B0_) return null;
    l = modp_(B3_ * P[0] * P[0] - B3_, p) * songsang_(B2_ * P[1], p) % p;
  } else {
    l = modp_(Q[1] - P[1], p) * songsang_(Q[0] - P[0], p) % p;
  }
  const x = modp_(l * l - P[0] - Q[0], p);
  return [x, modp_(l * (P[0] - x) - P[1], p)];
}
function darabTitik_(k, P) {
  let R = null, A = P;
  while (k > B0_) { if (k & B1_) R = tambahTitik_(R, A); A = tambahTitik_(A, A); k >>= B1_; }
  return R;
}
/** k berketentuan (RFC 6979, HMAC-SHA256): tiada pergantungan pada nombor rawak. */
function kRfc6979_(d, h) {
  const n = EC.n, x = baitDari_(d, 32), hb = baitDari_(bigDari_(h) % n, 32);
  let V = new Array(32).fill(1), K = new Array(32).fill(0);
  K = hmac_(K, V.concat([0], x, hb)); V = hmac_(K, V);
  K = hmac_(K, V.concat([1], x, hb)); V = hmac_(K, V);
  for (;;) {
    V = hmac_(K, V);
    const k = bigDari_(V);
    if (k > B0_ && k < n) return k;
    K = hmac_(K, V.concat([0])); V = hmac_(K, V);
  }
}
function es256_(mesej, d) {
  const n = EC.n, h = sha256_(mesej), z = bigDari_(h) % n;
  for (;;) {
    const k = kRfc6979_(d, h);
    const r = darabTitik_(k, EC.G)[0] % n;
    const s = songsang_(k, n) * (z + r * d) % n;
    if (r && s) return baitDari_(r, 32).concat(baitDari_(s, 32));
  }
}
