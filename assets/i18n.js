/* =========================================================
   Bahasa & teks asal portal Dismissal Card
   - UI      : teks tetap antara muka (tidak diubah dari admin)
   - DEFAULTS: teks yang boleh diubah dari laman admin
   Teks admin yang kosong akan guna teks asal di sini.
   Gunakan **teks** untuk huruf tebal.
   ========================================================= */
window.DC = (function () {
  const LANGS = [
    { code: "en", label: "EN", name: "English", dir: "ltr" },
    { code: "ms", label: "BM", name: "Bahasa Melayu", dir: "ltr" },
    { code: "ar", label: "عربي", name: "العربية", dir: "rtl" }
  ];

  const UI = {
    en: {
      chip: "STUDENT PICK-UP",
      step1: "Enter the student's IC / Passport No.",
      step2: "Enter the Special Code",
      step3: "Print the card & place it on the dashboard",
      segIc: "MyKad (IC No.)", segPp: "Passport",
      icLabel_ic: "Student's IC Number", icLabel_pp: "Student's Passport Number",
      icPh_ic: "e.g. 200312-10-1234", icPh_pp: "e.g. A12345678",
      icHint_ic: "With or without dashes (-)", icHint_pp: "Letters and numbers as in the passport, no spaces",
      kodLabel: "Special Code", kodPh: "e.g. K7Q2MX",
      kodHint: "Given by the school to parents / guardians",
      showCode: "Show Special Code", hideCode: "Hide Special Code",
      btnGet: "Get Card", btnChecking: "Checking…",
      triesLeft: "Attempts left", triesAria: "{n} of {max} attempts left",
      errIc12: "IC number must be 12 digits.",
      errPp: "Invalid passport number. Example: A12345678 (1–2 letters, then numbers).",
      errKod: "Please enter the Special Code given by the school.",
      nfTitle: "Details do not match",
      nf1_ic: "Check the student's IC number (12 digits), not the parent's",
      nf1_pp: "Check the student's passport number, not the parent's",
      nf2: "Check the Special Code: letters & numbers exactly as given by the school",
      nf3: "The school may have changed the Special Code. Please contact the class teacher",
      errConnTitle: "Portal not connected", errConn: "The Apps Script link (API_URL) has not been set in index.html.",
      errBusyTitle: "System busy", errBusy: "Too many attempts right now. Please try again in a few minutes.",
      errSetupTitle: "Portal under maintenance", errSetup: "Please try again later or contact the school.",
      errNetTitle: "Unable to connect", errNet: "Check your internet connection and try again.",
      foundHero: "Your child's card is ready. Print it and place it on your car dashboard when picking up your child.",
      official: "Official card stamped by Sekolah Tinta · generated",
      btnPrint: "Print Card", btnDownload: "Download", enlarge: "Enlarge", previewAria: "View the card in full size",
      again: "Print another student's card",
      blockedTitle: "Too many attempts",
      blockedText: "To protect student information, checking is blocked for a while after 5 wrong attempts.",
      retryIn: "TRY AGAIN IN",
      viewerLoading: "Loading card…",
      viewerFail: "The card cannot be displayed here.<br>Please press <b>Print</b> above.",
      vPrint: "Print", closeView: "Close view",
      langLabel: "Language",
      cardNote: "Official card generated via the Sekolah Tinta Dismissal Card Portal on {date}. Cards without the official stamp are not valid.",
      wLoggedOut: "Logged out",
      wMoved: "This card was opened on another phone{t}, so it was logged out here.",
      wRelog: "Log in again",
      wStale: "Not verified in the last 24 hours. Connect to the internet to show this card.",
      wNeedNet: "Needs internet",
      mustPrintT: "Printing is COMPULSORY",
      mustPrint: "The printed Dismissal Card **must be placed on your car dashboard** when picking up your child. If your child uses a **transporter**, give the printed card to the transporter. Press **Download / Print** in My Cards.",
      wOneDevice: "One phone per student: if the card is opened on another phone, it is logged out here automatically.",
      fFamily: "Family code · {n} cards",
      wFamilyAdded: "{n} card(s) added with the family code.",
      instTitle: "Install the Dismissal Card app",
      instText: "Open your cards in one tap from your home screen, even without internet.",
      instBtn: "Install",
      instLater: "Not now",
      instIosTitle: "Install on iPhone / iPad",
      instIos1: "Tap the **Share** button {i} in Safari",
      instIos2: "Choose **Add to Home Screen** {i}",
      instIos3: "Tap **Add**",
      instIosNote: "Open this page in **Safari** to install.",
      instOpen: "Installed ✓",
      instDone: "App installed. Open it from your home screen.",
      wTitle: "My Cards",
      wSub: "Saved on this phone",
      wAdd: "+ Add child",
      wDlAll: "Download / Print All Cards ({n})",
      wDlOne: "Download / Print Card",
      wBackCards: "Back to My Cards",
      wShowAll: "Show All Cards ({n})",
      wShowOne: "Show Card",
      wChecked: "Checked with school: {t}",
      wNever: "Not checked yet",
      wValid: "Valid",
      wInvalid: "Not valid",
      wInvalidHint: "The school changed this Special Code. Remove it and add again with the new code.",
      wRemove: "Remove",
      wRemoveQ: "Remove {name} from this phone?",
      wPdf: "PDF",
      wSave: "Save to My Cards",
      wSaved: "✓ Saved in My Cards",
      wGoWallet: "Open My Cards",
      wAddTitle: "Add child",
      wAddHint: "Enter once for each child. The card is then saved on this phone so you can show it at the gate.",
      wBack: "Back to My Cards",
      wPrivacy: "The IC No. and Special Code are kept only on this phone. Do not save on a shared phone.",
      wOld: "Not checked for {d} days. Connect to the internet to refresh.",
      wInstall: "Tip: add this page to your Home Screen to open your cards quickly.",
      liveToday: "{c} CARD TODAY",
      liveHint: "Live clock + moving stamp = genuine card, not a screenshot.",
      liveSwipe: "Swipe for the next child",
      liveClose: "Close",
      stepD: "Or show the Digital Card on your phone",
      colors: ["RED", "BLUE", "GREEN", "PURPLE", "ORANGE", "TEAL", "PINK"]
    },
    ms: {
      chip: "PENGAMBILAN MURID",
      step1: "Taip No. IC / Pasport murid",
      step2: "Masukkan Kod Khas",
      step3: "Cetak kad & letak di dashboard",
      segIc: "MyKad (No. IC)", segPp: "Pasport",
      icLabel_ic: "No. Kad Pengenalan Murid", icLabel_pp: "No. Pasport Murid",
      icPh_ic: "Contoh: 200312-10-1234", icPh_pp: "Contoh: A12345678",
      icHint_ic: "Boleh taip dengan atau tanpa sengkang (-)", icHint_pp: "Huruf dan nombor seperti dalam pasport, tanpa ruang",
      kodLabel: "Kod Khas", kodPh: "Contoh: K7Q2MX",
      kodHint: "Kod diberi oleh sekolah kepada ibu bapa / penjaga",
      showCode: "Tunjuk Kod Khas", hideCode: "Sembunyi Kod Khas",
      btnGet: "Dapatkan Kad", btnChecking: "Sedang menyemak…",
      triesLeft: "Baki cubaan", triesAria: "{n} daripada {max} cubaan berbaki",
      errIc12: "No. IC mesti 12 digit.",
      errPp: "No. pasport tidak sah. Contoh: A12345678 (1–2 huruf, kemudian nombor).",
      errKod: "Sila masukkan Kod Khas yang diberi oleh sekolah.",
      nfTitle: "Maklumat tidak sepadan",
      nf1_ic: "Semak semula No. IC (12 digit) murid, bukan ibu bapa",
      nf1_pp: "Semak semula No. Pasport murid, bukan ibu bapa",
      nf2: "Semak Kod Khas: huruf & nombor seperti diberi oleh sekolah",
      nf3: "Kod Khas mungkin telah ditukar oleh sekolah. Sila hubungi guru kelas",
      errConnTitle: "Portal belum disambung", errConn: "Pautan Apps Script (API_URL) belum diisi dalam index.html.",
      errBusyTitle: "Sistem sibuk", errBusy: "Terlalu ramai cubaan sekarang. Sila cuba semula dalam beberapa minit.",
      errSetupTitle: "Portal sedang diselenggara", errSetup: "Sila cuba sebentar lagi atau hubungi pihak sekolah.",
      errNetTitle: "Tidak dapat disambung", errNet: "Semak sambungan internet anda dan cuba lagi.",
      foundHero: "Kad anak anda sudah sedia. Cetak dan letak di dashboard kereta semasa mengambil anak.",
      official: "Kad rasmi bercop Sekolah Tinta · dijana",
      btnPrint: "Cetak Kad", btnDownload: "Muat Turun", enlarge: "Besarkan", previewAria: "Lihat kad dalam saiz penuh",
      again: "Cetak kad murid lain",
      blockedTitle: "Terlalu banyak cubaan",
      blockedText: "Untuk melindungi maklumat murid, semakan disekat sementara selepas 5 cubaan yang salah.",
      retryIn: "CUBA SEMULA DALAM",
      viewerLoading: "Memuatkan kad…",
      viewerFail: "Kad tidak dapat dipaparkan di sini.<br>Sila tekan <b>Cetak</b> di atas.",
      vPrint: "Cetak", closeView: "Tutup paparan",
      langLabel: "Bahasa",
      cardNote: "Kad rasmi dijana melalui Portal Dismissal Card Sekolah Tinta pada {date}. Kad tanpa chop rasmi tidak sah.",
      wLoggedOut: "Log keluar",
      wMoved: "Kad ini telah dibuka di phone lain{t}, jadi ia dilog keluar di sini.",
      wRelog: "Log masuk semula",
      wStale: "Belum disahkan dalam 24 jam lepas. Sambung internet untuk tunjuk kad ini.",
      wNeedNet: "Perlu internet",
      mustPrintT: "WAJIB dicetak",
      mustPrint: "Dismissal Card yang dicetak **wajib diletakkan di dashboard kereta** semasa mengambil anak. Jika anak menggunakan **transporter**, kad bercetak mesti diberikan kepada transporter. Tekan **Muat Turun / Cetak** dalam Kad Saya.",
      wOneDevice: "Satu phone untuk setiap murid: jika kad dibuka di phone lain, kad di phone ini akan log keluar secara automatik.",
      fFamily: "Kod keluarga · {n} kad",
      wFamilyAdded: "{n} kad ditambah melalui kod keluarga.",
      instTitle: "Pasang app Dismissal Card",
      instText: "Buka kad anda dengan sekali tekan dari skrin utama, walaupun tanpa internet.",
      instBtn: "Pasang",
      instLater: "Nanti",
      instIosTitle: "Pasang di iPhone / iPad",
      instIos1: "Tekan butang **Share** {i} dalam Safari",
      instIos2: "Pilih **Add to Home Screen** {i}",
      instIos3: "Tekan **Add**",
      instIosNote: "Buka halaman ini dalam **Safari** untuk pasang.",
      instOpen: "Sudah dipasang ✓",
      instDone: "App dipasang. Buka dari skrin utama anda.",
      wTitle: "Kad Saya",
      wSub: "Disimpan dalam phone ini",
      wAdd: "+ Tambah anak",
      wDlAll: "Muat Turun / Cetak Semua Kad ({n})",
      wDlOne: "Muat Turun / Cetak Kad",
      wBackCards: "Kembali ke Kad Saya",
      wShowAll: "Tunjuk Semua Kad ({n})",
      wShowOne: "Tunjuk Kad",
      wChecked: "Disemak dengan sekolah: {t}",
      wNever: "Belum disemak",
      wValid: "Sah",
      wInvalid: "Tidak sah",
      wInvalidHint: "Sekolah telah menukar Kod Khas ini. Padam dan tambah semula dengan kod baharu.",
      wRemove: "Padam",
      wRemoveQ: "Padam {name} dari phone ini?",
      wPdf: "PDF",
      wSave: "Simpan ke Kad Saya",
      wSaved: "✓ Disimpan dalam Kad Saya",
      wGoWallet: "Buka Kad Saya",
      wAddTitle: "Tambah anak",
      wAddHint: "Isi sekali sahaja untuk setiap anak. Kad akan disimpan dalam phone ini untuk ditunjukkan di pagar.",
      wBack: "Kembali ke Kad Saya",
      wPrivacy: "No. IC dan Kod Khas disimpan dalam phone ini sahaja. Jangan simpan dalam phone yang dikongsi.",
      wOld: "Belum disemak selama {d} hari. Sambung internet untuk kemas kini.",
      wInstall: "Tip: tambah halaman ini ke Skrin Utama (Add to Home Screen) untuk buka kad dengan cepat.",
      liveToday: "KAD {c} HARI INI",
      liveHint: "Jam berjalan + cop bergerak = kad asli, bukan screenshot.",
      liveSwipe: "Leret untuk anak seterusnya",
      liveClose: "Tutup",
      stepD: "Atau tunjuk Kad Digital di phone",
      colors: ["MERAH", "BIRU", "HIJAU", "UNGU", "OREN", "BIRU KEHIJAUAN", "MERAH JAMBU"]
    },
    ar: {
      chip: "استلام الطلاب",
      step1: "أدخل رقم الهوية / جواز سفر الطالب",
      step2: "أدخل الرمز الخاص",
      step3: "اطبع البطاقة وضعها على لوحة السيارة",
      segIc: "MyKad (رقم الهوية)", segPp: "جواز السفر",
      icLabel_ic: "رقم هوية الطالب", icLabel_pp: "رقم جواز سفر الطالب",
      icPh_ic: "مثال: 200312-10-1234", icPh_pp: "مثال: A12345678",
      icHint_ic: "مع الشرطات (-) أو بدونها", icHint_pp: "الحروف والأرقام كما في الجواز، بدون مسافات",
      kodLabel: "الرمز الخاص", kodPh: "مثال: K7Q2MX",
      kodHint: "تمنحه المدرسة لأولياء الأمور",
      showCode: "إظهار الرمز الخاص", hideCode: "إخفاء الرمز الخاص",
      btnGet: "احصل على البطاقة", btnChecking: "جارٍ التحقق…",
      triesLeft: "المحاولات المتبقية", triesAria: "تبقى {n} من {max} محاولات",
      errIc12: "يجب أن يتكون رقم الهوية من 12 رقمًا.",
      errPp: "رقم جواز السفر غير صالح. مثال: A12345678 (حرف أو حرفان ثم أرقام).",
      errKod: "يرجى إدخال الرمز الخاص الذي منحته المدرسة.",
      nfTitle: "البيانات غير متطابقة",
      nf1_ic: "تحقق من رقم هوية الطالب (12 رقمًا) وليس ولي الأمر",
      nf1_pp: "تحقق من رقم جواز سفر الطالب وليس ولي الأمر",
      nf2: "تحقق من الرمز الخاص: الحروف والأرقام كما منحتها المدرسة",
      nf3: "ربما غيّرت المدرسة الرمز الخاص. يرجى التواصل مع معلم الفصل",
      errConnTitle: "البوابة غير متصلة", errConn: "لم يتم تعيين رابط Apps Script (API_URL) في index.html.",
      errBusyTitle: "النظام مشغول", errBusy: "محاولات كثيرة الآن. يرجى المحاولة بعد بضع دقائق.",
      errSetupTitle: "البوابة قيد الصيانة", errSetup: "يرجى المحاولة لاحقًا أو التواصل مع المدرسة.",
      errNetTitle: "تعذّر الاتصال", errNet: "تحقق من اتصالك بالإنترنت وحاول مرة أخرى.",
      foundHero: "بطاقة طفلك جاهزة. اطبعها وضعها على لوحة السيارة عند استلام طفلك.",
      official: "بطاقة رسمية مختومة من مدرسة تينتا · أُنشئت",
      btnPrint: "طباعة البطاقة", btnDownload: "تنزيل", enlarge: "تكبير", previewAria: "عرض البطاقة بالحجم الكامل",
      again: "طباعة بطاقة طالب آخر",
      blockedTitle: "محاولات كثيرة جدًا",
      blockedText: "لحماية بيانات الطلاب، يتم إيقاف التحقق مؤقتًا بعد 5 محاولات خاطئة.",
      retryIn: "حاول مجددًا بعد",
      viewerLoading: "جارٍ تحميل البطاقة…",
      viewerFail: "لا يمكن عرض البطاقة هنا.<br>يرجى الضغط على <b>طباعة</b> في الأعلى.",
      vPrint: "طباعة", closeView: "إغلاق العرض",
      langLabel: "اللغة",
      cardNote: "",
      wLoggedOut: "تم تسجيل الخروج",
      wMoved: "فُتحت هذه البطاقة على هاتف آخر{t}، لذلك تم تسجيل الخروج هنا.",
      wRelog: "تسجيل الدخول مجددًا",
      wStale: "لم يتم التحقق خلال 24 ساعة الماضية. اتصل بالإنترنت لعرض هذه البطاقة.",
      wNeedNet: "يتطلب الإنترنت",
      mustPrintT: "الطباعة إلزامية",
      mustPrint: "يجب **وضع بطاقة الانصراف المطبوعة على لوحة القيادة في السيارة** عند استلام طفلك. إذا كان طفلك يستخدم **ناقلًا (ترانسبورتر)**، فيجب إعطاء البطاقة المطبوعة للناقل. اضغط **تنزيل / طباعة** في بطاقاتي.",
      wOneDevice: "هاتف واحد لكل طالب: إذا فُتحت البطاقة على هاتف آخر، يتم تسجيل الخروج هنا تلقائيًا.",
      fFamily: "رمز العائلة · {n} بطاقات",
      wFamilyAdded: "تمت إضافة {n} بطاقة برمز العائلة.",
      instTitle: "ثبّت تطبيق بطاقة الانصراف",
      instText: "افتح بطاقاتك بلمسة واحدة من الشاشة الرئيسية، حتى بدون إنترنت.",
      instBtn: "تثبيت",
      instLater: "ليس الآن",
      instIosTitle: "التثبيت على iPhone / iPad",
      instIos1: "اضغط زر **المشاركة** {i} في Safari",
      instIos2: "اختر **إضافة إلى الشاشة الرئيسية** {i}",
      instIos3: "اضغط **إضافة**",
      instIosNote: "افتح هذه الصفحة في **Safari** للتثبيت.",
      instOpen: "تم التثبيت ✓",
      instDone: "تم تثبيت التطبيق. افتحه من الشاشة الرئيسية.",
      wTitle: "بطاقاتي",
      wSub: "محفوظة في هذا الهاتف",
      wAdd: "+ إضافة طفل",
      wDlAll: "تنزيل / طباعة كل البطاقات ({n})",
      wDlOne: "تنزيل / طباعة البطاقة",
      wBackCards: "العودة إلى بطاقاتي",
      wShowAll: "عرض كل البطاقات ({n})",
      wShowOne: "عرض البطاقة",
      wChecked: "تم التحقق مع المدرسة: {t}",
      wNever: "لم يتم التحقق بعد",
      wValid: "صالحة",
      wInvalid: "غير صالحة",
      wInvalidHint: "غيّرت المدرسة هذا الرمز الخاص. احذفها وأضفها مرة أخرى بالرمز الجديد.",
      wRemove: "حذف",
      wRemoveQ: "حذف {name} من هذا الهاتف؟",
      wPdf: "PDF",
      wSave: "حفظ في بطاقاتي",
      wSaved: "✓ تم الحفظ في بطاقاتي",
      wGoWallet: "فتح بطاقاتي",
      wAddTitle: "إضافة طفل",
      wAddHint: "أدخل البيانات مرة واحدة لكل طفل، وستُحفظ البطاقة في هذا الهاتف لعرضها عند البوابة.",
      wBack: "العودة إلى بطاقاتي",
      wPrivacy: "رقم الهوية والرمز الخاص محفوظان في هذا الهاتف فقط. لا تحفظهما في هاتف مشترك.",
      wOld: "لم يتم التحقق منذ {d} أيام. اتصل بالإنترنت للتحديث.",
      wInstall: "نصيحة: أضف هذه الصفحة إلى الشاشة الرئيسية لفتح البطاقات بسرعة.",
      liveToday: "بطاقة اليوم: {c}",
      liveHint: "ساعة حيّة + ختم متحرك = بطاقة أصلية وليست لقطة شاشة.",
      liveSwipe: "اسحب للطفل التالي",
      liveClose: "إغلاق",
      stepD: "أو اعرض البطاقة الرقمية على هاتفك",
      colors: ["أحمر", "أزرق", "أخضر", "بنفسجي", "برتقالي", "فيروزي", "وردي"]
    }
  };

  /* Teks yang boleh diubah dari admin */
  const DEFAULTS = {
    year: "2027",
    cardTitle: "DISMISSAL CARD",
    logoShape: "original",
    logoVer: 0,
    text: {
      heroTitle: { en: "Dismissal Card", ms: "Dismissal Card", ar: "بطاقة الانصراف" },
      heroText: {
        en: "Print the official card to place in your car when picking up your child. Enter the student's IC number and the Special Code from the school.",
        ms: "Cetak kad rasmi untuk diletakkan di kereta semasa mengambil anak. Masukkan No. IC murid dan Kod Khas daripada sekolah.",
        ar: "اطبع البطاقة الرسمية لوضعها في سيارتك عند استلام طفلك. أدخل رقم هوية الطالب والرمز الخاص من المدرسة."
      },
      noticeFormTitle: { en: "Official card with school stamp", ms: "Kad rasmi bercop sekolah", ar: "بطاقة رسمية بختم المدرسة" },
      noticeForm: {
        en: "Only cards printed from this portal carry the **official Sekolah Tinta stamp**. The Special Code ensures other students' cards cannot be printed.",
        ms: "Hanya kad yang dicetak dari portal ini mempunyai **chop rasmi Sekolah Tinta**. Kod Khas diperlukan supaya kad murid lain tidak boleh dicetak.",
        ar: "البطاقات المطبوعة من هذه البوابة فقط تحمل **الختم الرسمي لمدرسة تينتا**. الرمز الخاص يمنع طباعة بطاقات الطلاب الآخرين."
      },
      noticePrint: {
        en: "Print on **A4 paper, landscape, in colour** so the blue stamp is clear. Choose **\"Fit to page\"** or 100% scale.",
        ms: "Cetak pada kertas **A4, landskap, berwarna** supaya chop biru jelas. Pilih **\"Fit to page\"** atau skala 100%.",
        ar: "اطبع على **ورق A4 بالعرض وبالألوان** ليظهر الختم الأزرق بوضوح. اختر **\"ملاءمة الصفحة\"** أو مقياس 100%."
      },
      tncTitle: {
        en: "DISMISSAL CARD TERMS AND CONDITIONS:",
        ms: "TERMA DAN SYARAT DISMISSAL CARD:",
        ar: "شروط وأحكام بطاقة الانصراف:"
      },
      returnLabel: {
        en: "If found, please return to:",
        ms: "Jika dijumpai, sila pulangkan kepada:",
        ar: "في حال العثور عليها، يرجى إعادتها إلى:"
      },
      warn: {
        en: "**Handwritten** cards or cards **without the official stamp** are not accepted. Do not share your Special Code with anyone.",
        ms: "Kad **tulisan tangan** atau kad **tanpa chop rasmi** tidak diterima. Jangan kongsi Kod Khas dengan orang lain.",
        ar: "لا تُقبل البطاقات **المكتوبة بخط اليد** أو البطاقات **بدون الختم الرسمي**. لا تشارك الرمز الخاص مع أي شخص."
      }
    },
    /* Terma & Syarat: dipaparkan di portal dan dicetak di halaman belakang kad (English) */
    terms: [
      { en: "This card is valid only if printed from this official portal and bearing the **official Sekolah Tinta stamp**. Handwritten, copied or altered cards are not accepted.",
        ms: "Kad ini hanya sah jika dicetak dari portal rasmi ini dan mempunyai **chop rasmi Sekolah Tinta**. Kad tulisan tangan, salinan atau kad yang diubah suai tidak diterima.",
        ar: "هذه البطاقة صالحة فقط إذا طُبعت من هذه البوابة الرسمية وتحمل **الختم الرسمي لمدرسة تينتا**. لا تُقبل البطاقات المكتوبة بخط اليد أو المنسوخة أو المعدّلة." },
      { en: "The printed card **must be displayed on the car dashboard** when picking up the student. The card on the phone (My Cards) is a backup only.",
        ms: "Kad bercetak **wajib diletakkan di dashboard kereta** semasa mengambil murid. Kad dalam phone (Kad Saya) hanyalah sandaran.",
        ar: "يجب **وضع البطاقة المطبوعة على لوحة القيادة في السيارة** عند استلام الطالب. البطاقة في الهاتف (بطاقاتي) للاحتياط فقط." },
      { en: "The card may only be used by the student's parents/guardians and a **transporter appointed by them**. Parents/guardians are fully responsible for anyone they give the card to.",
        ms: "Kad hanya boleh digunakan oleh ibu bapa/penjaga murid dan **transporter yang dilantik** oleh mereka. Ibu bapa/penjaga bertanggungjawab sepenuhnya ke atas sesiapa yang diberi kad.",
        ar: "لا يجوز استخدام البطاقة إلا من قِبل أولياء أمور الطالب و**الناقل الذي يعيّنونه**. يتحمل أولياء الأمور المسؤولية الكاملة عن أي شخص يعطونه البطاقة." },
      { en: "The **Special Code is confidential**. Do not share the code or the card with anyone else. Anyone with the student's IC number and Special Code can print the card.",
        ms: "**Kod Khas adalah sulit**. Jangan kongsi kod atau kad dengan orang lain. Sesiapa yang mempunyai No. IC murid dan Kod Khas boleh mencetak kad.",
        ar: "**الرمز الخاص سري**. لا تشارك الرمز أو البطاقة مع أي شخص آخر. يمكن لأي شخص لديه رقم هوية الطالب والرمز الخاص طباعة البطاقة." },
      { en: "If the card is **lost or stolen**, inform the school **immediately**. The school will change the Special Code, the old card will **no longer be valid**, and you can print a new card with the new code at no charge.",
        ms: "Jika kad **hilang atau dicuri**, maklumkan kepada pihak sekolah **dengan segera**. Pihak sekolah akan menukar Kod Khas, kad lama **tidak sah lagi**, dan kad baharu boleh dicetak dengan kod baharu tanpa sebarang caj.",
        ar: "في حال **فقدان البطاقة أو سرقتها**، أبلغ المدرسة **فورًا**. ستقوم المدرسة بتغيير الرمز الخاص، وتصبح البطاقة القديمة **غير صالحة**، ويمكنك طباعة بطاقة جديدة بالرمز الجديد مجانًا." },
      { en: "Damaged or faded cards can be reprinted at any time through this portal. Make sure the name and stamp are clearly visible.",
        ms: "Kad yang rosak atau kabur boleh dicetak semula pada bila-bila masa melalui portal ini. Pastikan nama dan chop jelas kelihatan.",
        ar: "يمكن إعادة طباعة البطاقات التالفة أو الباهتة في أي وقت عبر هذه البوابة. تأكد من وضوح الاسم والختم." },
      { en: "The school may request identification and may withhold the release of a student if the card or the person collecting is in doubt.",
        ms: "Pihak sekolah berhak meminta pengenalan diri dan menahan pelepasan murid sekiranya kad atau individu yang mengambil diragui.",
        ar: "يحق للمدرسة طلب إثبات الهوية وتأخير تسليم الطالب إذا كان هناك شك في البطاقة أو في الشخص المستلم." },
      { en: "The card is valid for the school year shown on the card only. A new Special Code will be issued each year.",
        ms: "Kad sah untuk tahun persekolahan yang tertera pada kad sahaja. Kod Khas baharu akan diberikan setiap tahun.",
        ar: "البطاقة صالحة للعام الدراسي المذكور عليها فقط. سيتم إصدار رمز خاص جديد كل عام." }
    ],
    address: "**Student Affairs, Admin & Operations Department,**\nSekolah Tinta,\n1, Jalan Kajibumi U1/70,\nTemasya Niaga, Glenmarie, 40150 Shah Alam,\nSelangor Darul Ehsan",
    printBack: true
  };

  const ICONS = {
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    car: '<path d="M5 17h14"/><path d="M6 17l1.5-5.5A2 2 0 0 1 9.4 10h5.2a2 2 0 0 1 1.9 1.5L18 17"/><circle cx="8" cy="18" r="1.6"/><circle cx="16" cy="18" r="1.6"/>',
    teacher: '<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5v.01"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    stop: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>'
  };
  const ICON_NAMES = { print: "Pencetak", car: "Kereta", teacher: "Guru / murid", clock: "Jam", shield: "Perisai", info: "Info", phone: "Telefon", stop: "Larangan" };

  /** Gabung tetapan admin dengan teks asal (medan kosong → asal). */
  function merge(cfg) {
    cfg = cfg || {};
    const out = JSON.parse(JSON.stringify(DEFAULTS));
    ["year", "cardTitle", "logoShape", "logoVer", "address"].forEach(k => { if (cfg[k] !== undefined && cfg[k] !== "") out[k] = cfg[k]; });
    if (cfg.printBack === false) out.printBack = false;
    if (cfg.text) Object.keys(out.text).forEach(k => {
      const v = cfg.text[k]; if (!v) return;
      LANGS.forEach(L => { if (v[L.code] && String(v[L.code]).trim()) out.text[k][L.code] = v[L.code]; });
    });
    if (Array.isArray(cfg.terms) && cfg.terms.some(t => t && (t.en || t.ms || t.ar))) out.terms = cfg.terms.filter(t => t && (t.en || t.ms || t.ar));
    return out;
  }

  /** Teks dalam bahasa dipilih; jika kosong, cuba English kemudian BM. */
  function pick(obj, lang) {
    if (!obj) return "";
    return (obj[lang] && String(obj[lang]).trim()) || obj.en || obj.ms || "";
  }

  /** Escape HTML dan tukar **teks** kepada <strong>. */
  function rich(s) {
    const esc = String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    return esc.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  }

  function icon(name, size) {
    const s = size || 20;
    return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.info}</svg>`;
  }

  return { LANGS, UI, DEFAULTS, ICONS, ICON_NAMES, merge, pick, rich, icon };
})();
