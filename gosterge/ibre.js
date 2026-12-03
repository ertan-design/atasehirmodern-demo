// Buhar göstergeleri: hız, yapay ufuk, altimetre (kat), yön göstergesi.
// Hepsi Canvas 2B; imleç ya da dokunuş ufku eğer, kaydırma irtifayı indirir.
// Klasik betik: gövdenin sonunda yüklenir, bütün durum tek bir uçuş kapsamında kalır.

(function ucusPaneli() {
  "use strict";

  const TAM_DEVIR = Math.PI * 2;
  const DER = Math.PI / 180;
  const belgeKoku = document.documentElement;
  const sakinlikSorgusu = matchMedia("(prefers-reduced-motion: reduce)");
  const damgaYigini = getComputedStyle(document.body).fontFamily || "sans-serif";

  const kadranBoyasi = {
    yuzAcik: "#fbf9f3",
    yuzKoyu: "#d9d5c9",
    cizgi: "#161616",
    yesil: "#22a35a",
    turuncu: "#f2701f",
    asfalt: "#272727",
    asfaltDerin: "#1a1a1a",
    kule: "#121212",
    bilezik: "#0b0b0b",
    kemik: "#f1eee6"
  };

  // gösterilen değerler ve yöneldikleri değerler
  const gorunen = { kanatYatisi: 0, yunus: 0, pruva: 200, hiz: 70, kat: 43, secilenKat: 43 };
  const yonelim = { kanatYatisi: 0, yunus: 0, pruva: 200, hiz: 70, kat: 43, secilenKat: 43 };
  let hizItkisi = 0;
  let rotaKati = null;

  const gostergeler = [];

  function tuvalBagla(id, cizer) {
    const el = document.getElementById(id);
    if (!el || !el.getContext) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const kadranKaydi = { el, ctx, cizer, kadranOlcusu: 0 };
    el.textContent = "";
    gostergeler.push(kadranKaydi);
  }

  function olcuyuTazele(kadranKaydi) {
    const tuvalSiniri = kadranKaydi.el.getBoundingClientRect();
    const kadranCapi = Math.max(40, Math.round(Math.min(tuvalSiniri.width, tuvalSiniri.height)));
    const pikselOrani = Math.min(3, Math.max(1, devicePixelRatio));
    const fizikselPiksel = Math.round(kadranCapi * pikselOrani);
    if (kadranKaydi.el.width !== fizikselPiksel) {
      kadranKaydi.el.width = fizikselPiksel;
      kadranKaydi.el.height = fizikselPiksel;
    }
    kadranKaydi.kadranOlcusu = kadranCapi;
    kadranKaydi.pikselOrani = pikselOrani;
  }

  function tekCiz(kadranKaydi) {
    if (!kadranKaydi.kadranOlcusu) olcuyuTazele(kadranKaydi);
    const c = kadranKaydi.ctx;
    const R = kadranKaydi.kadranOlcusu / 2;
    c.setTransform(kadranKaydi.pikselOrani, 0, 0, kadranKaydi.pikselOrani, R * kadranKaydi.pikselOrani, R * kadranKaydi.pikselOrani);
    c.clearRect(-R, -R, R * 2, R * 2);
    kadranKaydi.cizer(c, R);
  }

  function hepsiniCiz() {
    for (const kadranKaydi of gostergeler) tekCiz(kadranKaydi);
  }

  // kadranların paylaştığı döküm parçaları

  function cerceveVeYuz(c, R) {
    c.beginPath();
    c.arc(0, 0, R, 0, TAM_DEVIR);
    c.fillStyle = kadranBoyasi.bilezik;
    c.fill();
    const kadranYuzu = c.createRadialGradient(-R * .25, -R * .3, R * .05, 0, 0, R * .92);
    kadranYuzu.addColorStop(0, kadranBoyasi.yuzAcik);
    kadranYuzu.addColorStop(1, kadranBoyasi.yuzKoyu);
    c.beginPath();
    c.arc(0, 0, R * .9, 0, TAM_DEVIR);
    c.fillStyle = kadranYuzu;
    c.fill();
  }

  function camParlamasi(c, R) {
    c.save();
    c.beginPath();
    c.arc(0, 0, R * .9, 0, TAM_DEVIR);
    c.clip();
    const camYansimasi = c.createLinearGradient(-R, -R, R * .3, R * .4);
    camYansimasi.addColorStop(0, "rgba(255,255,255,.22)");
    camYansimasi.addColorStop(.45, "rgba(255,255,255,.04)");
    camYansimasi.addColorStop(.46, "rgba(255,255,255,0)");
    c.fillStyle = camYansimasi;
    c.beginPath();
    c.ellipse(-R * .25, -R * .35, R * .85, R * .55, -.6, 0, TAM_DEVIR);
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(0, 0, R * .9, 0, TAM_DEVIR);
    c.lineWidth = R * .025;
    c.strokeStyle = "rgba(0,0,0,.55)";
    c.stroke();
  }

  function cizikler(c, R, ilkDeger, bitisDegeri, aralik, aciBul, icOran, disOran, cizgiKalinligi, murekkep) {
    c.strokeStyle = murekkep;
    c.lineWidth = cizgiKalinligi;
    c.lineCap = "butt";
    for (let v = ilkDeger; v <= bitisDegeri + 1e-6; v += aralik) {
      const a = aciBul(v) - Math.PI / 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * R * icOran, Math.sin(a) * R * icOran);
      c.lineTo(Math.cos(a) * R * disOran, Math.sin(a) * R * disOran);
      c.stroke();
    }
  }

  function rakam(c, R, etiketMetni, aci, rakamYaricapi, punto, murekkep) {
    const a = aci - Math.PI / 2;
    c.fillStyle = murekkep;
    c.font = `700 ${Math.round(R * punto)}px ${damgaYigini}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(etiketMetni, Math.cos(a) * R * rakamYaricapi, Math.sin(a) * R * rakamYaricapi);
  }

  function ibre(c, R, aci, uzunluk, en, murekkep, kuyruk) {
    c.save();
    c.rotate(aci);
    c.shadowColor = "rgba(0,0,0,.35)";
    c.shadowBlur = R * .04;
    c.shadowOffsetY = R * .02;
    c.beginPath();
    c.moveTo(-en * R / 2, kuyruk * R);
    c.lineTo(-en * R * .32, -uzunluk * R * .82);
    c.lineTo(0, -uzunluk * R);
    c.lineTo(en * R * .32, -uzunluk * R * .82);
    c.lineTo(en * R / 2, kuyruk * R);
    c.closePath();
    c.fillStyle = murekkep;
    c.fill();
    c.restore();
  }

  function gobek(c, R) {
    c.beginPath();
    c.arc(0, 0, R * .075, 0, TAM_DEVIR);
    c.fillStyle = kadranBoyasi.cizgi;
    c.fill();
    c.beginPath();
    c.arc(0, 0, R * .03, 0, TAM_DEVIR);
    c.fillStyle = "#555";
    c.fill();
  }

  function ortaYazi(c, R, etiketMetni, y, punto, murekkep) {
    c.fillStyle = murekkep;
    c.font = `700 ${Math.max(9, Math.round(R * punto))}px ${damgaYigini}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(etiketMetni, 0, R * y);
  }

  // 1. hız göstergesi

  const hizAcisi = v => (-150 + (Math.min(200, Math.max(40, v)) - 40) / 160 * 300) * DER;

  function hizCiz(c, R) {
    cerceveVeYuz(c, R);
    const hizBandi = (ilkDeger, bitisDegeri, murekkep, icOran, disOran) => {
      c.beginPath();
      c.arc(0, 0, R * disOran, hizAcisi(ilkDeger) - Math.PI / 2, hizAcisi(bitisDegeri) - Math.PI / 2);
      c.arc(0, 0, R * icOran, hizAcisi(bitisDegeri) - Math.PI / 2, hizAcisi(ilkDeger) - Math.PI / 2, true);
      c.closePath();
      c.fillStyle = murekkep;
      c.fill();
    };
    hizBandi(60, 140, kadranBoyasi.yesil, .74, .82);
    hizBandi(140, 175, kadranBoyasi.turuncu, .74, .82);
    cizikler(c, R, 40, 200, 5, hizAcisi, .74, .84, R * .012, kadranBoyasi.cizgi);
    cizikler(c, R, 40, 200, 20, hizAcisi, .7, .86, R * .028, kadranBoyasi.cizgi);
    for (let v = 40; v <= 200; v += 20) rakam(c, R, String(v), hizAcisi(v), .56, .12, kadranBoyasi.cizgi);
    ortaYazi(c, R, "SÜZÜLÜŞ", -.24, .085, kadranBoyasi.cizgi);
    ibre(c, R, hizAcisi(gorunen.hiz), .8, .07, kadranBoyasi.yesil, .18);
    gobek(c, R);
    camParlamasi(c, R);
  }

  // 2. yapay ufuk

  function ufukCiz(c, R) {
    c.beginPath();
    c.arc(0, 0, R, 0, TAM_DEVIR);
    c.fillStyle = kadranBoyasi.bilezik;
    c.fill();

    c.save();
    c.beginPath();
    c.arc(0, 0, R * .9, 0, TAM_DEVIR);
    c.clip();
    c.rotate(-gorunen.kanatYatisi * DER);
    const yunusKaymasi = gorunen.yunus * R * .045;
    c.translate(0, yunusKaymasi);

    const gokGradyani = c.createLinearGradient(0, -R * 2, 0, 0);
    gokGradyani.addColorStop(0, "#e6e2d6");
    gokGradyani.addColorStop(1, kadranBoyasi.yuzAcik);
    c.fillStyle = gokGradyani;
    c.fillRect(-R * 2, -R * 2.4, R * 4, R * 2.4);
    const zeminRengi = c.createLinearGradient(0, 0, 0, R * 2);
    zeminRengi.addColorStop(0, kadranBoyasi.asfalt);
    zeminRengi.addColorStop(1, kadranBoyasi.asfaltDerin);
    c.fillStyle = zeminRengi;
    c.fillRect(-R * 2, 0, R * 4, R * 2.4);

    // sokaklar: ufuktaki kaçış noktasına koşan çizgiler
    c.strokeStyle = "rgba(241,238,230,.16)";
    c.lineWidth = R * .01;
    for (let i = -6; i <= 6; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(i * R * .38, R * 1.6);
      c.stroke();
    }

    // siluet: alçak bloklar ve üç kule (25, 35, 43 kat oranında)
    c.fillStyle = kadranBoyasi.kule;
    const alcak = [[-.95, .1], [-.82, .16], [-.7, .08], [-.36, .12], [-.22, .07], [.08, .1], [.26, .14], [.72, .09], [.86, .13]];
    for (const [x, h] of alcak) c.fillRect(x * R, -h * R, R * .13, h * R);
    const kuleBoyu = kat => kat / 43 * R * .52;
    const kuleler = [[-.6, 25], [.36, 35], [.55, 43]];
    for (const [x, kat] of kuleler) {
      const h = kuleBoyu(kat);
      c.fillRect(x * R, -h, R * .1, h);
      c.fillRect(x * R + R * .035, -h - R * .05, R * .03, R * .05);
    }

    // ufuk çizgisi
    c.fillStyle = kadranBoyasi.turuncu;
    c.fillRect(-R * 2, -R * .012, R * 4, R * .024);

    // yunuslama merdiveni
    for (let d = -20; d <= 20; d += 5) {
      if (d === 0) continue;
      const y = -d * R * .045;
      const en = d % 10 === 0 ? R * .3 : R * .16;
      c.strokeStyle = d > 0 ? kadranBoyasi.cizgi : kadranBoyasi.kemik;
      c.lineWidth = R * .014;
      c.beginPath();
      c.moveTo(-en / 2, y);
      c.lineTo(en / 2, y);
      c.stroke();
      if (d % 10 === 0) {
        c.fillStyle = c.strokeStyle;
        c.font = `700 ${Math.round(R * .075)}px ${damgaYigini}`;
        c.textAlign = "left";
        c.textBaseline = "middle";
        c.fillText(String(Math.abs(d)), en / 2 + R * .03, y);
      }
    }
    c.restore();

    // yatış ölçeği (sabit) ve dönen yatış ibresi
    c.save();
    for (const d of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      const a = d * DER - Math.PI / 2;
      const anaCentik = d % 30 === 0;
      c.strokeStyle = kadranBoyasi.kemik;
      c.lineWidth = R * (anaCentik ? .022 : .013);
      c.beginPath();
      c.moveTo(Math.cos(a) * R * .9, Math.sin(a) * R * .9);
      c.lineTo(Math.cos(a) * R * (anaCentik ? .99 : .96), Math.sin(a) * R * (anaCentik ? .99 : .96));
      c.stroke();
    }
    c.rotate(-gorunen.kanatYatisi * DER);
    c.beginPath();
    c.moveTo(0, -R * .86);
    c.lineTo(-R * .05, -R * .76);
    c.lineTo(R * .05, -R * .76);
    c.closePath();
    c.fillStyle = kadranBoyasi.turuncu;
    c.fill();
    c.restore();

    // sabit minyatür uçak
    c.save();
    c.shadowColor = "rgba(0,0,0,.4)";
    c.shadowBlur = R * .03;
    c.strokeStyle = kadranBoyasi.yesil;
    c.lineWidth = R * .035;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-R * .48, 0);
    c.lineTo(-R * .16, 0);
    c.lineTo(-R * .08, R * .07);
    c.moveTo(R * .48, 0);
    c.lineTo(R * .16, 0);
    c.lineTo(R * .08, R * .07);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, R * .03, 0, TAM_DEVIR);
    c.fillStyle = kadranBoyasi.yesil;
    c.fill();
    c.restore();
    camParlamasi(c, R);
  }

  // 3. altimetre: kat ölçer

  const katAcisi = v => v / 50 * TAM_DEVIR;

  function irtifaCiz(c, R) {
    cerceveVeYuz(c, R);
    cizikler(c, R, 0, 49, 1, katAcisi, .76, .84, R * .012, kadranBoyasi.cizgi);
    cizikler(c, R, 0, 45, 5, katAcisi, .7, .86, R * .03, kadranBoyasi.cizgi);
    for (let v = 0; v < 50; v += 5) rakam(c, R, String(v), katAcisi(v), .58, .13, kadranBoyasi.cizgi);

    const bloklar = [[25, "1"], [35, "2"], [43, "3"]];
    for (const [kat, ad] of bloklar) {
      const a = katAcisi(kat) - Math.PI / 2;
      const etkin = Math.abs(gorunen.secilenKat - kat) < .5;
      c.save();
      c.rotate(a + Math.PI / 2);
      c.beginPath();
      c.moveTo(0, -R * .87);
      c.lineTo(-R * .045, -R * .95);
      c.lineTo(R * .045, -R * .95);
      c.closePath();
      c.fillStyle = etkin ? kadranBoyasi.turuncu : kadranBoyasi.yesil;
      c.fill();
      c.restore();
      rakam(c, R, ad, katAcisi(kat), .43, .085, etkin ? kadranBoyasi.turuncu : kadranBoyasi.yesil);
    }

    ortaYazi(c, R, "KAT", -.24, .1, kadranBoyasi.cizgi);
    ortaYazi(c, R, "ÇATI → SOKAK", .28, .06, "#5a5a5a");
    ibre(c, R, katAcisi(gorunen.secilenKat), .5, .1, kadranBoyasi.turuncu, .1);
    ibre(c, R, katAcisi(gorunen.kat), .82, .06, kadranBoyasi.yesil, .2);
    gobek(c, R);
    camParlamasi(c, R);
  }

  // 4. yön göstergesi

  function pusulaCiz(c, R) {
    c.beginPath();
    c.arc(0, 0, R, 0, TAM_DEVIR);
    c.fillStyle = kadranBoyasi.bilezik;
    c.fill();
    const kadranYuzu = c.createRadialGradient(-R * .25, -R * .3, R * .05, 0, 0, R * .92);
    kadranYuzu.addColorStop(0, kadranBoyasi.yuzAcik);
    kadranYuzu.addColorStop(1, kadranBoyasi.yuzKoyu);
    c.beginPath();
    c.arc(0, 0, R * .9, 0, TAM_DEVIR);
    c.fillStyle = kadranYuzu;
    c.fill();

    c.save();
    c.rotate(-gorunen.pruva * DER);
    const dereceyeAci = v => v * DER;
    cizikler(c, R, 0, 355, 5, dereceyeAci, .78, .86, R * .012, kadranBoyasi.cizgi);
    cizikler(c, R, 0, 350, 10, dereceyeAci, .74, .86, R * .022, kadranBoyasi.cizgi);
    const harfler = { 0: "K", 90: "D", 180: "G", 270: "B" };
    for (let d = 0; d < 360; d += 30) {
      c.save();
      c.rotate(d * DER);
      const anaYonMu = d in harfler;
      c.fillStyle = anaYonMu ? kadranBoyasi.turuncu : kadranBoyasi.cizgi;
      c.font = `700 ${Math.round(R * (anaYonMu ? .16 : .11))}px ${damgaYigini}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(anaYonMu ? harfler[d] : String(d / 10), 0, -R * .6);
      c.restore();
    }
    c.restore();

    // sabit çizgiler: 45 derecelik işaretler ve üstte yeşil çizgi
    c.fillStyle = kadranBoyasi.kemik;
    for (let d = 45; d < 360; d += 45) {
      if (d % 90 === 0) continue;
      c.save();
      c.rotate(d * DER);
      c.beginPath();
      c.moveTo(0, -R * .9);
      c.lineTo(-R * .03, -R * .97);
      c.lineTo(R * .03, -R * .97);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.fillStyle = kadranBoyasi.yesil;
    c.fillRect(-R * .016, -R * .97, R * .032, R * .2);

    // ortada sabit uçak
    c.save();
    c.fillStyle = kadranBoyasi.turuncu;
    c.shadowColor = "rgba(0,0,0,.35)";
    c.shadowBlur = R * .03;
    c.beginPath();
    c.moveTo(0, -R * .32);
    c.lineTo(R * .035, -R * .2);
    c.lineTo(R * .035, -R * .04);
    c.lineTo(R * .28, R * .06);
    c.lineTo(R * .28, R * .11);
    c.lineTo(R * .035, R * .06);
    c.lineTo(R * .03, R * .22);
    c.lineTo(R * .1, R * .27);
    c.lineTo(R * .1, R * .31);
    c.lineTo(-R * .1, R * .31);
    c.lineTo(-R * .1, R * .27);
    c.lineTo(-R * .03, R * .22);
    c.lineTo(-R * .035, R * .06);
    c.lineTo(-R * .28, R * .11);
    c.lineTo(-R * .28, R * .06);
    c.lineTo(-R * .035, -R * .04);
    c.lineTo(-R * .035, -R * .2);
    c.closePath();
    c.fill();
    c.restore();
    camParlamasi(c, R);
  }

  tuvalBagla("tuval-hiz", hizCiz);
  tuvalBagla("tuval-ufuk", ufukCiz);
  tuvalBagla("tuval-irtifa", irtifaCiz);
  tuvalBagla("tuval-pusula", pusulaCiz);

  // girdiler

  function kaydirmaKati() {
    const en = Math.max(1, belgeKoku.scrollHeight - innerHeight);
    return 43 * (1 - Math.min(1, Math.max(0, scrollY / en)));
  }

  let sonImlec = null;

  function imlecIsle(girdiOlayi) {
    const nx = girdiOlayi.clientX / innerWidth * 2 - 1;
    const ny = girdiOlayi.clientY / innerHeight * 2 - 1;
    yonelim.kanatYatisi = nx * 30;
    yonelim.yunus = -ny * 12;
    yonelim.pruva = (200 + nx * 150 + 360) % 360;
    if (sonImlec && girdiOlayi.type === "pointermove" && !sakinMi()) {
      const imlecYolu = Math.hypot(girdiOlayi.clientX - sonImlec.x, girdiOlayi.clientY - sonImlec.y);
      hizItkisi = Math.min(115, hizItkisi + imlecYolu * .12);
    }
    sonImlec = { x: girdiOlayi.clientX, y: girdiOlayi.clientY };
    motoruCalistir();
  }

  addEventListener("pointermove", imlecIsle, { passive: true });
  addEventListener("pointerdown", imlecIsle, { passive: true });

  let sonKaydirma = scrollY;
  addEventListener("scroll", () => {
    if (!sakinMi()) hizItkisi = Math.min(115, hizItkisi + Math.abs(scrollY - sonKaydirma) * .08);
    sonKaydirma = scrollY;
    if (rotaKati === null) yonelim.kat = kaydirmaKati();
    motoruCalistir();
  }, { passive: true });

  for (const secimKolu of document.querySelectorAll(".secici-kolu")) {
    const rotayiKilitle = () => {
      rotaKati = Number(secimKolu.dataset.kat);
      yonelim.kat = rotaKati;
      yonelim.secilenKat = rotaKati;
      for (const diger of document.querySelectorAll(".secici-kolu")) diger.removeAttribute("aria-current");
      secimKolu.setAttribute("aria-current", "true");
      motoruCalistir();
    };
    const rotayiSal = () => {
      rotaKati = null;
      yonelim.kat = kaydirmaKati();
      motoruCalistir();
    };
    secimKolu.addEventListener("pointerenter", rotayiKilitle);
    secimKolu.addEventListener("focus", rotayiKilitle);
    secimKolu.addEventListener("pointerleave", rotayiSal);
    secimKolu.addEventListener("blur", rotayiSal);
  }

  // motor: üç durumlu makine. "rolanti" bekler, "devirde" her karede kadranları
  // tazeler, "hangarda" (sekme gizli ya da panel ekran dışı) hiç kare istemez.

  const motor = { calismaEvresi: "rolanti", devirTalebi: 0, sonDamga: 0 };
  const gorusHatti = { sekme: !document.hidden, kokpitPaneli: true };

  function sakinMi() {
    return sakinlikSorgusu.matches;
  }

  function hangarKosulu() {
    return !gorusHatti.sekme || !gorusHatti.kokpitPaneli;
  }

  function ibrelerOturdu() {
    return sakinMi() && hizItkisi < .3 &&
      Math.abs(gorunen.kat - yonelim.kat) < .05 &&
      Math.abs(gorunen.kanatYatisi - yonelim.kanatYatisi) < .05;
  }

  function motoraKomut(komut) {
    switch (motor.calismaEvresi) {
      case "rolanti":
        if (komut === "hangar") {
          motor.calismaEvresi = "hangarda";
        } else if (!hangarKosulu() && !ibrelerOturdu()) {
          motor.calismaEvresi = "devirde";
          motor.sonDamga = 0;
          motor.devirTalebi = requestAnimationFrame(pervaneDevri);
        }
        break;
      case "devirde":
        if (komut === "hangar") {
          cancelAnimationFrame(motor.devirTalebi);
          motor.devirTalebi = 0;
          motor.calismaEvresi = "hangarda";
        } else if (komut === "kesinti") {
          motor.devirTalebi = 0;
          motor.calismaEvresi = "rolanti";
        }
        break;
      case "hangarda":
        if (komut !== "hangar" && !hangarKosulu()) {
          motor.calismaEvresi = "rolanti";
          motoraKomut("kontak");
        }
        break;
    }
  }

  function pervaneDevri(damga) {
    const dt = motor.sonDamga ? Math.min(.05, (damga - motor.sonDamga) / 1000) : .016;
    motor.sonDamga = damga;
    const sn = damga / 1000;
    hizItkisi *= Math.exp(-dt * 1.6);
    const calkanti = sakinMi() ? 0 : 1;
    const yanasma = 1 - Math.exp(-dt * 4.5);
    const hedefOkuma = {
      kanatYatisi: yonelim.kanatYatisi + calkanti * Math.sin(sn * .7) * 1.6,
      yunus: yonelim.yunus + calkanti * Math.sin(sn * .93 + 1) * .7,
      pruva: yonelim.pruva + calkanti * Math.sin(sn * .31) * 2,
      hiz: 72 + hizItkisi + calkanti * Math.sin(sn * 1.3) * 2.5,
      kat: yonelim.kat,
      secilenKat: yonelim.secilenKat
    };
    for (const olcer of Object.keys(hedefOkuma)) {
      if (olcer === "pruva") {
        const yonSapmasi = ((hedefOkuma.pruva - gorunen.pruva + 540) % 360) - 180;
        gorunen.pruva = (gorunen.pruva + yonSapmasi * yanasma + 360) % 360;
      } else {
        gorunen[olcer] += (hedefOkuma[olcer] - gorunen[olcer]) * yanasma;
      }
    }
    hepsiniCiz();
    if (ibrelerOturdu()) {
      motoraKomut("kesinti");
    } else {
      motor.devirTalebi = requestAnimationFrame(pervaneDevri);
    }
  }

  function motoruCalistir() {
    if (sakinMi()) {
      Object.assign(gorunen, yonelim);
      gorunen.hiz = 72 + hizItkisi;
      hepsiniCiz();
    }
    motoraKomut("kontak");
  }

  document.addEventListener("visibilitychange", () => {
    gorusHatti.sekme = !document.hidden;
    motoraKomut(hangarKosulu() ? "hangar" : "pist");
  });

  const kokpitPaneli = document.querySelector(".kokpit");
  if (kokpitPaneli && "IntersectionObserver" in window) {
    new IntersectionObserver(girdiler => {
      gorusHatti.kokpitPaneli = girdiler.some(g => g.isIntersecting);
      motoraKomut(hangarKosulu() ? "hangar" : "pist");
    }).observe(kokpitPaneli);
  }

  if ("ResizeObserver" in window) {
    const gozcu = new ResizeObserver(() => {
      for (const kadranKaydi of gostergeler) olcuyuTazele(kadranKaydi);
      hepsiniCiz();
    });
    for (const kadranKaydi of gostergeler) gozcu.observe(kadranKaydi.el);
  }

  sakinlikSorgusu.addEventListener("change", () => { hepsiniCiz(); motoraKomut("kontak"); });

  yonelim.kat = kaydirmaKati();
  gorunen.kat = yonelim.kat;
  if (hangarKosulu()) motor.calismaEvresi = "hangarda";
  hepsiniCiz();
  motoraKomut("kontak");
})();
