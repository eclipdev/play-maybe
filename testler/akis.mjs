// Ana akış testi: görünmez tarayıcıda üç ayrı kişi yazar, konuşur, oynar, yorum yapar, yönetici inceler.
// Önce yerel benzetici açık olmalı (bkz. KURULUM.md), sonra: node testler/akis.mjs
// Ekran görüntüsü için: node testler/akis.mjs <klasör>
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)),
  shots = process.argv[2],
  wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", png: "image/png" };
const serve = port =>
  new Promise(ok => {
    const s = http.createServer((q, r) => {
      const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
      if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
      r.writeHead(200, { "Content-Type": (TYPES[path.extname(f).slice(1)] || "text/plain") + ";charset=utf-8" });
      fs.createReadStream(f).pipe(r);
    });
    s.listen(port, () => ok(s));
  });
await serve(8311);
await serve(8312);
/* Ayrı adres = ayrı tarayıcı kaydı = ayrı kişi */
const SITE = {
  ada: "http://127.0.0.1:8311/",
  efe: "http://localhost:8311/",
  can: "http://127.0.0.1:8312/",
  eclip: "http://localhost:8312/",
};

const exe = [
  process.env.TARAYICI,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find(f => f && fs.existsSync(f));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "playmaybe-test-")),
  port = 9400 + Math.floor(Math.random() * 500);
const br = spawn(
  exe,
  [
    "--headless=new",
    "--remote-debugging-port=" + port,
    "--user-data-dir=" + prof,
    "--no-first-run",
    "--lang=tr",
    "--disable-sync",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "about:blank",
  ],
  { stdio: "ignore" },
);
let bad = 0;
async function end(code) {
  /* Yalnızca ilk işlemi öldürmek Windows'ta tarayıcıyı açık bırakır, sonraki test ona bağlanır. */
  try {
    const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(),
      ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise(r => (ws.onopen = r));
    ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
    await wait(1500);
  } catch (e) {}
  br.kill();
  try {
    fs.rmSync(prof, { recursive: true, force: true });
  } catch (e) {}
  process.exit(code);
}
setTimeout(() => (console.log("ZAMAN ASIMI"), end(1)), 240000);
for (let i = 0; i < 60; i++)
  try {
    await fetch(`http://127.0.0.1:${port}/json`);
    break;
  } catch (e) {
    await wait(250);
  }

async function person(name, size = [1280, 800]) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(),
    ws = new WebSocket(t.webSocketDebuggerUrl),
    on = {},
    logs = [];
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) {
      on[d.id](d);
      delete on[d.id];
    } else if (d.method === "Runtime.exceptionThrown")
      logs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  const send = (method, params = {}) =>
    new Promise(r => {
      on[++id] = r;
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const view = (w, h) =>
    send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await view(...size);
  const js = async code => {
    const r = (
      await send("Runtime.evaluate", {
        expression: `(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));${code}})()`,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      })
    ).result;
    if (r.exceptionDetails)
      throw new Error(`[${name}] ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    return r.result.value;
  };
  /* Koşul doğru olana kadar bekler: sabit süre beklemekten hızlı ve güvenilir. */
  const until = async (expr, ms = 12000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await js(`return !!(${expr})`).catch(() => false)) return true;
      await wait(150);
    }
    return false;
  };
  const go = async h => {
    await send("Page.navigate", { url: SITE[name] + (h || "") });
    if (h && !(await js("return typeof S!=='undefined'").catch(() => 0))) await wait(500);
    await until("typeof Yeni!=='undefined'&&document.readyState==='complete'");
  };
  const shot = async f => {
    if (!shots) return;
    await wait(450);
    await send("Page.bringToFront");
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(shots, f + ".png"), Buffer.from(r.result.data, "base64"));
  };
  return { name, js, until, go, shot, view, send, logs };
}
const ok = (ad, v, not = "") => {
  if (!v) bad++;
  console.log(v ? "gecti " : "KALDI ", ad, v ? "" : not);
};
/* Google hesabıyla girmiş gibi oturum kurar (yalnızca benzeticide çalışır). */
const login = (p, email, ad) =>
  p.js(`const C=PLAYMAYBE_AYAR,r=await fetch(C.authURL+"/v1/accounts:signInWithIdp?key=x",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestUri:"http://localhost",returnSecureToken:true,postBody:"providerId=google.com&id_token="+encodeURIComponent(JSON.stringify({sub:"${email}",email:"${email}",email_verified:true,name:"${ad}"}))})}),j=await r.json();
  localStorage.setItem("playmaybe-oturum",JSON.stringify({refresh:j.refreshToken,google:{name:"${ad}",email:"${email}"}}));db.name="${ad}";saveNow();`);
const type = (p, sel, text) =>
  p.js(
    `const e=document.querySelector(${JSON.stringify(sel)});e.focus();e.value=${JSON.stringify(text)};e.dispatchEvent(new Event("input",{bubbles:true}));await w(60)`,
  );

try {
  // 1. Yazma
  const ada = await person("ada");
  await ada.go();
  await ada.js(`db.name="Ada";saveNow()`);
  await type(ada, "#startText", "Gemide su azalıyor. Kaptan seni çağırıyor.");
  await ada.js(`$("#startForm").requestSubmit();await w(500)`);
  ok("kurgu baslar", await ada.until("S&&Object.keys(S.scenes).length===1"));
  await type(ada, ".card.at .opt textarea", "Suyu paylaş");
  await ada.js(`document.querySelectorAll(".card.at .opt textarea")[1].id`);
  await ada.js(
    `const t=document.querySelectorAll(".card.at .opt textarea")[1];t.focus();t.value="Suyu sakla";t.dispatchEvent(new Event("input",{bubbles:true}))`,
  );
  for (const [i, son] of [
    [0, "Herkes kurtuluyor."],
    [1, "Sabah gemide yalnızsın."],
  ]) {
    await ada.js(`document.querySelectorAll(".card.at .opt [data-a=go]")[${i}].click();await w(500)`);
    await type(ada, ".card.at textarea.text", son);
    await ada.js(`$(".card.at [data-a=end]").click();await w(200);$(".card.at [data-a=up]").click();await w(500)`);
  }
  ok(
    "iki son yazildi",
    (await ada.js("return Kontrol.check(S).filter(x=>x.level==='hata').length+'|'+ends(S)")) === "0|2",
  );

  // 2. Sayaç
  await ada.js(
    `$(".card.at [data-a=more]").click();await w(200);$(".card.at [data-a=sayac]").click();$("#cnN").value="Su";$("#cnS").value="2";$("#cnF").requestSubmit();await w(400)`,
  );
  await ada.js(
    `const b=document.querySelectorAll(".card.at [data-a=cnt]");b[0].click();$("#coK").value="-1";$("#coK").onchange();$("#coD").value="1";$("#coM").value="3";await w(250)`,
  );
  await ada.shot("sayac-pencere");
  await ada.js(`$("#coF").requestSubmit();await w(400)`);
  ok(
    "sayac secenege yazildi",
    (await ada.js(`return document.querySelector(".card.at .cnt").textContent`)) === "Su −1, en az 3 gerekir",
    await ada.js(`return document.querySelector(".card.at .cnt").textContent`),
  );
  ok(
    "acilmayan secenek uyarisi",
    await ada.js(`return Kontrol.check(S).some(x=>x.title==="Bu seçenek hiç açılmıyor")`),
  );
  await ada.shot("sayac-kart");
  await ada.js(`$("#bar [data-b=play]").click();await w(600)`);
  ok(
    "kapali secenek secilemez",
    await ada.js(
      `const b=document.querySelectorAll(".card.at .pick");return b[0].disabled&&!b[1].disabled&&$(".card.at .val").textContent==="Su 2"`,
    ),
  );
  await ada.shot("sayac-oyun");
  await ada.js(
    `$("#bar [data-b=stop]").click();await w(300);document.querySelector(".card.at [data-a=cnt]").click();$("#coM").value="";$("#coF").requestSubmit();await w(300)`,
  );

  // 3. Davet ve birlikte yazma
  await ada.js(`await ensureRoom();await w(800)`);
  const room = await ada.js("return S.room"),
    pub = await ada.js("return S.pub");
  ok("yazma linki", !!room && !!pub);
  const efe = await person("efe");
  await efe.go();
  await efe.js(`db.name="Efe";saveNow()`);
  await efe.go("#b=" + room);
  await efe.js("location.reload()");
  ok("davetli kurguyu acar", await efe.until("S&&S.room&&S.cn==='Su'"));
  ok(
    "ekip birbirini gorur",
    (await ada.until("people.some(p=>p.name==='Efe')")) && (await efe.until("people.some(p=>p.name==='Ada')")),
  );
  await efe.js(`$(".card.at textarea.text").focus();await w(200)`);
  ok(
    "yazi kilidi",
    await ada.until(`$(".card.at textarea.text").readOnly&&$(".card.at .here").textContent==="Efe yazıyor"`),
  );
  await ada.shot("kilit");
  await type(efe, ".card.at textarea.text", "Gemide su azalıyor. Kaptan ikinizi çağırıyor.");
  ok("yazilan aninda gelir", await ada.until(`S.scenes[S.start].text.includes("ikinizi")`));
  await efe.js("document.activeElement.blur()");
  ok("kilit acilir", await ada.until(`!$(".card.at textarea.text").readOnly`));

  // 4. Sesli konuşma
  await ada.js(`$("#voice [data-v=go]").click();await w(250)`);
  await ada.shot("ses-uyari");
  await ada.js(`$("#vOk").click()`);
  ok("konusma acilir", await ada.until("Ses.on"));
  ok(
    "ekibe haber gider",
    await efe.until(
      `$("#toastText").textContent==="Ada sesli konuşma açtı."&&$("#voice").textContent.includes("Konuşmaya katıl (1)")`,
    ),
  );
  await efe.shot("ses-davet");
  await efe.js(`$("#voice [data-v=go]").click();await w(200);$("#vOk").click()`);
  const linked = n => `Ses.on&&Ses.state().peers.length===${n}&&Ses.state().peers.every(p=>p.ok)`;
  ok("iki kisi baglanir", (await ada.until(linked(1), 20000)) && (await efe.until(linked(1), 20000)));
  const heard = p =>
    p.js(
      `let b=0;for(const x of Ses.state().peers)(await x.pc.getStats()).forEach(s=>{if(s.type==="inbound-rtp")b+=s.bytesReceived});return b`,
    );
  const b1 = [await heard(ada), await heard(efe)];
  await wait(1500);
  const b2 = [await heard(ada), await heard(efe)];
  ok("ses iki yone akar", b2[0] > b1[0] + 500 && b2[1] > b1[1] + 500, JSON.stringify([b1, b2]));
  ok("konusan isaretlenir", await ada.until(`document.querySelectorAll("#voice .say").length===2`));
  ok(
    "teklifler sunucudan silinir",
    await ada.until(
      `await (async()=>1)()&&!JSON.stringify((await fetch(PLAYMAYBE_AYAR.databaseURL+"/rooms/"+S.room+"/ses.json?ns="+PLAYMAYBE_AYAR.ns,{headers:{Authorization:"Bearer owner"}}).then(r=>r.json()))).includes("sdp")`,
    ),
  );
  await ada.shot("ses-iki");
  await efe.js(`$("#voice [data-v=m]").click()`);
  ok("sessize alma gorunur", await ada.until(`document.querySelectorAll("#voice .mut").length===1`));
  await ada.view(390, 800);
  await wait(500);
  ok(
    "telefonda sigar",
    await ada.js(
      "const r=$('#voice').getBoundingClientRect();return r.left>=0&&r.right<=390&&document.documentElement.scrollWidth<=390",
    ),
  );
  await ada.shot("ses-telefon");
  await ada.view(1280, 800);
  const can = await person("can");
  await can.go();
  await can.js(`db.name="Can";localStorage.setItem("pm-ses","1");saveNow()`);
  await can.go("#b=" + room);
  await can.js("location.reload()");
  await can.until("S&&S.room&&people.length===2");
  await can.until("!$('#voice').hidden");
  await can.js(`$("#voice [data-v=go]").click()`);
  ok(
    "uc kisi birbirine baglanir",
    (await can.until(linked(2), 25000)) && (await ada.until(linked(2))) && (await efe.until(linked(2))),
  );
  await can.js(`$("#back").click()`);
  ok("kurgudan cikan konusmadan cikar", (await ada.until(linked(1))) && (await can.js("return !Ses.on")));
  await ada.js(`await Ortak.kick(S.room,Object.keys(crew.members).find(u=>crew.members[u]==="Efe"))`);
  ok(
    "cikarilan yazarin sesi kesilir",
    (await efe.until("!Ses.on")) && (await ada.until("Ses.on&&!Ses.state().peers.length")),
  );
  await ada.js(`$("#voice [data-v=x]").click()`);
  ok("ayrilinca mikrofon kapanir", await ada.js("return !Ses.on&&$('#voice').textContent.includes('Sesli konuş')"));

  // 5. Topluluk, oynama, fikir, yorum
  await ada.js(`openSheet("paylas");await togglePost(true);await w(500)`);
  ok("toplulukta gorunur", await ada.js("return !!S.post"));
  await ada.js(`$("#back").click();await w(300)`);
  await login(can, "can@ornek.test", "Can");
  await can.go("#yaz");
  await can.js("location.reload()");
  await wait(800);
  await can.until("typeof go==='function'&&Ortak.user()");
  await can.js(`go("#t=${pub}")`);
  ok("kurgu sayfasi", await can.until(`$("#postBox").textContent.includes("Gemide su")`));
  ok("giren yorum yazabilir", await can.until(`$("#cT")`));
  await can.js(`$("#cT").value="Çok iyi başlıyor";$("#cF").requestSubmit();await w(700)`);
  ok("yorum gorunur", await can.until(`$("#talk").textContent.includes("Çok iyi başlıyor")`));
  await can.js(`$("#postBox [data-x=play]").click()`);
  ok("baskasi oynar", await can.until("play&&play.other"));
  await can.js(`const i=$(".card.at .mine input");i.value="Adaya yüzerdim";i.form.requestSubmit();await w(700)`);
  await can.js(`document.querySelectorAll(".card.at .pick")[0].click();await w(900)`);
  ok("sayac oyunda isler", (await can.js(`return $(".card.at .val")?.textContent`)) === "Su 1");
  ok("sona ulasir", await can.until(`$(".card.at").textContent.includes("Oyun burada bitti")`));

  // 6. Yenilik işaretleri
  await ada.js("await Yeni.scan(true)");
  ok("yeni isaretleri", await ada.until(`$('#nav [data-p=kurgular] .n')?.textContent==="1"`));
  await ada.js(`go("#kurgular")`);
  const em = await ada.js(`return $("#mineList em")?.textContent`);
  ok("listede ne geldigi yazar", em === "1 yeni yorum, 1 yeni fikir", em);
  await ada.shot("yeni-liste");
  await ada.js(`openStory(db.mine.find(s=>s.pub),{})`);
  ok("yeni fikir soylenir", await ada.until(`$("#toastText").textContent.includes("Adaya yüzerdim")`));
  await ada.js(`openSheet("paylas")`);
  ok("yorum sayisi", await ada.until(`$("#sheetB").textContent.includes("1 yorum")`));
  await ada.shot("yeni-paylas");
  await ada.js(`$("#sheetB [data-s=talk]").click()`);
  ok("gorulunce isaret kalkar", await ada.until(`page==="kurgu"&&!$('#nav [data-p=kurgular] .n')`));

  // 7. İnceleme
  await efe.js(`home("yaz");db.mine=db.mine.filter(s=>!s.room);known.clear();localStorage.removeItem("playmaybe1")`);
  await login(efe, "efe@ornek.test", "Efe");
  await efe.go("#yaz");
  await efe.js("location.reload()");
  await wait(800);
  await efe.until("typeof go==='function'&&Ortak.user()");
  await efe.js(`go("#t=${pub}")`);
  await efe.until(`$("#talk [data-x=crep]")`);
  await efe.js(`$("#talk [data-x=crep]").click();await w(500);$("#postBox [data-x=report]").click();await w(700)`);
  await efe.js(`go("#bildirilen");await w(300)`);
  ok("baskasi inceleyemez", await efe.js(`return $("#flagBox").textContent.includes("yalnızca Eclip")`));
  const ec = await person("eclip");
  await ec.go();
  await login(ec, "eclipsoftware.dev@gmail.com", "Eclip");
  await ec.go("#bildirilen");
  await ec.js("location.reload()");
  ok("bildirilenler listelenir", await ec.until(`$("#flagBox [data-f=cut]")&&$("#flagBox [data-f=ban]")`));
  await ec.shot("bildirilen");
  await ec.js(
    `[...document.querySelectorAll("#flagBox li[data-c]")].find(l=>l.textContent.includes("Çok iyi")).querySelector("[data-f=cut]").click();await w(900)`,
  );
  await ec.js(`document.querySelector('#flagBox li[data-p="${pub}"] [data-f=ban]').click();await w(1200)`);
  ok(
    "kaldirilan toplulukta yok",
    await ec.js(
      `return !(await Ortak.posts(true)).some(p=>p.pub==="${pub}")&&!(await Ortak.comments("${pub}")).length`,
    ),
  );
  await ada.js(`openStory(db.mine.find(s=>s.pub),{});openSheet("paylas");await w(1500)`);
  ok("yazarda da kalkar", await ada.until("!S.post"));
  await ada.js(`await togglePost(true)`);
  ok("yazara nedeni soylenir", await ada.js(`return $("#toastText").textContent.includes("topluluk kurallarına")`));
  await ec.js(`fault("x http://127.0.0.1/kart.js?v=1:12:4");await w(400);go("#sayilar")`);
  ok(
    "hata ve ses sayilari",
    await ec.until(
      `$("#numBox").textContent.includes("kart.js, satır 12")&&$("#numBox").textContent.includes("Kurulan ses bağlantısı")`,
    ),
  );
  await ec.shot("sayilar");

  for (const p of [ada, efe, can, ec])
    ok(`${p.name}: konsolda hata yok`, !p.logs.length, p.logs.slice(0, 3).join("\n"));
} catch (e) {
  bad++;
  console.log("KALDI  test durdu:", e.message);
}
console.log(bad ? bad + " adim kaldi" : "hepsi gecti");
await end(bad ? 1 : 0);
