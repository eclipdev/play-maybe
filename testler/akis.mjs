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
setTimeout(() => (console.log("ZAMAN ASIMI"), end(1)), 300000);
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
  ok(
    "ornek kurgu yok, liste bos baslar",
    await ada.js(
      `return typeof SEVEN==="undefined"&&!db.mine.some(x=>x.id==="yedigun")&&!JSON.stringify(db.mine).includes("Örnek oyuncu")`,
    ),
  );
  // Eski sürümden kalan, dokunulmamış örnek tarayıcı kaydından geri gelmez
  await ada.js(
    `const o=JSON.parse(localStorage.getItem("playmaybe1"));o.mine.push({id:"yedigun",title:"Susuz Köy",start:"a",scenes:{a:{id:"a",text:"x",end:true,options:[],ideas:[{id:"i",text:"y",by:"Örnek oyuncu",votes:{ornek0:true}}],votes:{},log:[]}},plan:{},theme:""});localStorage.setItem("playmaybe1",JSON.stringify(o));location.reload()`,
  ).catch(() => {});
  await wait(1500);
  await ada.js(`saveNow();await w(200)`);
  ok(
    "eski ornek kayittan geri gelmez",
    await ada.js(
      `return !db.mine.some(x=>x.id==="yedigun")&&!localStorage.getItem("playmaybe1").includes("Örnek oyuncu")&&!$("#mineList").textContent.includes("Susuz Köy")`,
    ),
  );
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

  // 3b. Yazılı sohbet
  const chat = (p, root, text) =>
    p.js(
      `const t=document.querySelector("${root} .compose textarea");t.value=${JSON.stringify(text)};t.form.requestSubmit();await w(500)`,
    );
  await ada.js(`$("#bar [data-b=sohbet]").click();await w(400)`);
  await chat(ada, "#sheet", "Kaptanı kim yazıyor? https://ornek.test/not.");
  ok("mesaj gorunur", await ada.until(`$("#sheet .msg")?.textContent.includes("Kaptanı kim")`));
  ok("link tiklanir", await ada.js(`return $("#sheet .msg a")?.href==="https://ornek.test/not"`));
  ok("mesaj haber verir", await efe.until(`$("#toastText").textContent.startsWith("Ada: Kaptanı")`));
  ok("okunmamis sayisi", await efe.until(`$("#bar [data-b=sohbet] .n")?.textContent==="1"`));
  await efe.js(`$("#toastBtn").click();await w(400)`);
  ok("acinca okunmus olur", await efe.until(`$("#sheet .msg")&&!$("#bar [data-b=sohbet] .n")`));
  await efe.js(`$("#sheet [data-c=at]").click()`);
  await chat(efe, "#sheet", "<b>Ben</b> yazarım, bu sahneye bakın.");
  ok(
    "sahneli mesaj",
    await ada.until(
      `document.querySelectorAll("#sheet .msg").length===2&&$("#sheet .chip")?.textContent.includes("Gemide")`,
    ),
  );
  ok(
    "mesajda kod calismaz",
    await ada.js(`return !$("#sheet .msg p b")&&$("#sheet .msgs").textContent.includes("<b>Ben</b>")`),
  );
  await chat(ada, "#sheet", "Tamam.");
  await chat(ada, "#sheet", "Ben sonları yazıyorum.");
  await ada.shot("sohbet");
  await ada.js(
    `goTo(Object.keys(S.scenes).find(k=>k!==S.start),{focus:false});await w(300);$("#sheet .chip").click();await w(500)`,
  );
  ok("sahneye gider", await ada.js(`return at===S.start`));
  await ada.js(`const d=[...document.querySelectorAll("#sheet .msg")].pop().querySelector("[data-c=del]");d.click()`);
  ok("mesaj silinir", await efe.until(`document.querySelectorAll("#sheet .msg").length===3`));
  ok("baskasinin mesaji silinmez", await efe.js(`return document.querySelectorAll("#sheet [data-c=del]").length===1`));
  await ada.view(390, 800);
  await wait(400);
  await ada.shot("sohbet-telefon");
  ok("sohbet telefonda sigar", await ada.js("return document.documentElement.scrollWidth<=390"));
  await ada.view(1280, 800);
  await ada.js("openSheet(null)");
  await efe.js("openSheet(null)");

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
  // Deneme mikrofonu aralıklı ses verir, iki kişi aynı anda işaretli olmayabilir.
  ok(
    "konusan isaretlenir",
    (await ada.until(`!!$("#voice [data-u]:nth-child(1).say")`)) &&
      (await ada.until(`!!$("#voice [data-u]:nth-child(2).say")`)),
  );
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

  // 6b. Ekipler
  await ada.js(
    `$("#back").click();go("#ekipler");await w(300);$("#teamNew").click();$("#tN").value="Kuzey Ekibi";$("#tF").requestSubmit()`,
  );
  ok("ekip kurulur", await ada.until(`page==="ekip"&&$("#tHead h1")?.textContent==="Kuzey Ekibi"`));
  const tid = await ada.js("return teamId");
  await can.go("#e=" + tid);
  await can.js("location.reload()");
  ok("davet ekrani", await can.until(`$("#teamBox [data-t=join]")`));
  await can.shot("ekip-davet");
  await can.js(`$("#teamBox [data-t=join]").click()`);
  ok("ekibe katilir", (await can.until(`$("#tMem")`)) && (await ada.until(`$("#tMem").textContent.includes("Can")`)));
  // Ekip stili: yalnızca kurucu değiştirir, herkes görür, yeni kurgular ekibin temasıyla açılır
  ok(
    "stil dugmesi yalniz kurucuda",
    (await ada.until(`$("#tHead [data-t=style]")`)) && !(await can.js(`return !!$("#tHead [data-t=style]")`)),
  );
  await ada.js(`$("#tHead [data-t=style]").click();await w(200)`);
  ok("stil penceresi", await ada.until(`dlg.open&&$("#sF")`));
  await ada.js(
    `$('#sF [name=sc][value="8"]').click();$("#sK").value="kz";$("#sM").value="Fener bekçileri";$("#sT").value="gece";$("#sF").dispatchEvent(new Event("input"));await w(50)`,
  );
  ok("stil onizlemesi", await ada.js(`return $("#sPv").textContent==="KZ"&&$("#sPm").textContent==="Fener bekçileri"`));
  await ada.shot("ekip-stili");
  await ada.js(`$("#sF").requestSubmit()`);
  ok("stil kaydedilir", await ada.until(`!dlg.open&&$("#tHead .motto")?.textContent==="Fener bekçileri"`));
  ok(
    "uye stili gorur",
    await can.until(
      `$("#tHead .motto")?.textContent==="Fener bekçileri"&&$("#tHead .av").textContent==="KZ"&&$("#teamNav .av").textContent==="KZ"`,
    ),
  );
  ok(
    "uye stili degistiremez",
    await can.js(`try{await Ortak.team.style("${tid}",{c:1});return false}catch(e){return true}`),
  );
  await ada.js(`$("#tHead [data-t=new]").click();await w(300)`);
  ok("ekipte yeni kurgu", await ada.js(`return page==="yaz"&&!$("#goal").hidden`));
  await type(ada, "#startText", "Fener sönüyor. Kıyıda biri el sallıyor.");
  await ada.js(`$("#startForm").requestSubmit()`);
  ok("kurgu ekipte acilir", await ada.until(`S&&S.team==="${tid}"&&crew&&crew.closed`));
  ok("ekip temasiyla acilir", await ada.js(`return S.theme==="gece"&&document.documentElement.dataset.tema==="gece"`));
  await type(ada, "#title", "Fener");
  const r3 = await ada.js("return S.room");
  ok(
    "ekip listesinde gorunur",
    await can.until(`$('#tRooms [data-room="${r3}"]')?.textContent.includes("Fener")`, 15000),
  );
  ok("agac onizlemesi", await can.until(`$("#tRooms .pv svg")`));
  await can.js(`$("#tRooms [data-room]").click()`);
  ok("uye davetsiz acar", await can.until(`S&&S.room==="${r3}"&&crew`));
  await type(can, ".card.at .opt textarea", "Kıyıya çık");
  ok("uye yazar", await ada.until(`S.scenes[S.start].options[0].text==="Kıyıya çık"`));
  await can.js(`$("#back").click()`);
  ok("geri ekip sayfasina doner", await can.until(`page==="ekip"&&!S&&$("#teamBox .compose")`));
  await chat(can, "#teamBox", "Cumaya kadar üç sahne daha yazalım mı?");
  await ada.js(`$("#back").click();go("#yaz");await Ekip.scan(true)`);
  ok("ekip mesaji menude", await ada.until(`$("#teamNav .n")?.textContent==="1"`));
  await ada.js(`go("#e=${tid}")`);
  await ada.until(`$("#teamBox .msg")`);
  await chat(ada, "#teamBox", "Olur, ben başladım bile.");
  ok("ekip sohbeti", await can.until(`document.querySelectorAll("#teamBox .msg").length===2`));
  ok("okununca isaret kalkar", await ada.until(`!$("#teamNav .n")`));
  await ada.shot("ekip");
  await ada.js(`go("#kurgular")`);
  await ada.shot("kurgularim");
  await ada.js(`go("#e=${tid}")`);
  await ada.until(`$("#tMem [data-t=kick]")`);
  await ada.view(390, 800);
  await wait(300);
  await ada.shot("ekip-telefon");
  ok("ekip telefonda sigar", await ada.js("return document.documentElement.scrollWidth<=390"));
  await ada.view(1280, 800);
  await ada.js(`$("#tMem [data-t=kick]").click();$("#sOk").click()`);
  ok(
    "cikarilan ekibi goremez",
    await can.until(`$("#teamBox").textContent.includes("Bu ekipte değilsin")&&!Ekip.has("${tid}")`),
  );
  ok(
    "cikarilan kurguyu acamaz",
    await can.js(`try{await Ortak.fetchRoom("${r3}");return false}catch(e){return e.status===401||e.status===403}`),
  );
  await ada.js(`await w(500);$("#tMem [data-t=kill]").click();$("#sOk").click()`);
  ok(
    "ekip silinir, kurgu kalir",
    await ada.until(`page==="ekipler"&&!Ekip.has("${tid}")&&db.mine.some(s=>s.room==="${r3}")`),
  );
  await ada.js(`openStory(db.mine.find(s=>s.pub===${JSON.stringify("@PUB@")}),{})`.replace("@PUB@", pub));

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
  ok("baskasi inceleyemez", await efe.js(`return $("#flagBox").textContent.includes("yalnızca yönetici hesaplarıyla")`));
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
  await ada.js(`openStory(db.mine.find(s=>s.pub==="${pub}"),{});openSheet("paylas");await w(1500)`);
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
  await ec.js(`go("#yonetim")`);
  ok(
    "yonetim paneli",
    await ec.until(
      `$("#panelBox a[href='#sayilar']")&&$("#admList li")?.textContent==="eclipsoftware.dev@gmail.com"&&[...$("#accMenu").querySelectorAll("[data-h=yon]")].length===1`,
    ),
  );
  await ec.shot("yonetim");
  // Forum: Efe konu açar, Eclip yanıtlar, Efe yanıtı bildirir, Eclip konuyu siler
  await efe.js(`go("#forum")`);
  ok("forum acilir", await efe.until(`$("#fYeni")&&$("#fList .sub, #fList a")`));
  await efe.js(`$("#fK").value="ekip";$("#fB").value="Korku oyunu için yazar arıyoruz";$("#fX").value="Bodrum katında geçen bir hikâye.";$("#fYeni [type=submit]").click()`);
  ok("konu acilir", await efe.until(`location.hash.startsWith("#f=")&&$("#konuBox h1")?.textContent==="Korku oyunu için yazar arıyoruz"`, 8000));
  const fid = await efe.js(`return location.hash.slice(3)`);
  await ec.js(`go("#f=${fid}")`);
  ok("baskasi konuyu gorur", await ec.until(`$("#konuBox .fx")?.textContent==="Bodrum katında geçen bir hikâye."`));
  await ec.js(`$("#fYx").value="Ben yazarım.";$("#fY [type=submit]").click()`);
  ok("yanit gorunur", await ec.until(`$("#konuBox .talk [data-r] p")?.textContent==="Ben yazarım."`, 8000));
  await efe.js(`Forum.konu("${fid}")`);
  ok("konu sahibi yaniti gorur", await efe.until(`$("#konuBox .talk [data-r]")`));
  await ec.js(`go("#forum")`);
  ok("forum listesinde konu", await ec.until(`$("#fList a[href='#f=${fid}']")`));
  await ec.js(`go("#f=${fid}")`);
  await ec.until(`$("#konuBox [data-fo=sil]")`);
  await ec.js(`$("#konuBox [data-fo=sil]").click()`);
  ok("silmek iki basis ister", await ec.until(`$("#konuBox [data-fo=sil2]")`));
  await ec.js(`$("#konuBox [data-fo=sil2]").click()`);
  ok("yonetici konuyu siler", await ec.until(`location.hash==="#forum"&&!$("#fList a[href='#f=${fid}']")&&$("#fList li")`, 8000));

  // 8. Profil, takip, bildirim, Keşfet
  const saveProf = async (p, ad) => {
    await p.js(`go("#profil")`);
    await p.until(`$("#profF")`);
    await type(p, "#pfName", ad);
    await type(p, "#pfBio", "Bulmaca oyunları yazıyorum.");
    await p.js(
      `document.querySelector("#profF [name=sk][value=yazar]").click();document.querySelector("#profF [name=vis][value=acik]").click();$("#pfAge").checked=true;$("#profF").requestSubmit()`,
    );
    return p.until(`$("#toastText").textContent.includes("toplulukta görünüyor")`);
  };
  await can.js(`go("#profil")`);
  await can.until(`$("#profF")`);
  await can.js(
    `document.querySelector("#profF [name=vis][value=acik]").click();$("#pfAge").checked=false;$("#profF").requestSubmit();await w(300)`,
  );
  ok("13 yas onayi istenir", await can.js(`return $("#pfE").textContent.includes("13 yaş")`));
  ok("profil kaydedilir", await saveProf(can, "Can"));
  await can.shot("profil-duzen");
  ok("efe profili", await saveProf(efe, "Efe"));
  const canId = await can.js("return await Ortak.social.me()");
  /* Benzetici verisi testler arasında kalır: önceki koşudan kalan takip, engel ve bildirimleri temizle. */
  await efe.js(`await Ortak.social.block("${canId}",false);await Ortak.social.follow("${canId}",false)`);
  await can.js(`for(const n of await Ortak.social.inbox())await Ortak.social.drop(n.id);await Sosyal.poll()`);
  await efe.js(
    `for(const n of await Ortak.social.inbox())await Ortak.social.drop(n.id);for(const k of ["yanit","davet"])await Ortak.social.pref(k,true)`,
  );
  const efeId = await efe.js("return await Ortak.social.me()");
  await efe.js(`go("#u=${canId}")`);
  ok("profil sayfasi", await efe.until(`$("#personBox h1")?.textContent==="Can"`));
  await efe.js(`$("#personBox [data-so=follow]").click()`);
  ok("takip edilir", await efe.until(`$("#personBox [data-so=follow]")?.textContent==="Takip ediliyor"`));
  ok("takipci sayisi", await efe.until(`$("#personBox .counts b")?.textContent==="1"`));
  await efe.shot("profil-sayfa");
  await wait(2800); // bildirim hız sınırına takılırsa 2,3 sn sonra yeniden gönderilir
  await can.js("await Sosyal.poll()");
  ok("zil sayisi", await can.until(`$("#bellN").textContent==="1"&&!$("#bellN").hidden`));
  await can.js(`go("#bildirimler")`);
  ok(
    "bildirim yazilir",
    await can.until(`$("#inboxBox").textContent.includes("Efe")&&$("#inboxBox").textContent.includes("takip etmeye")`),
  );
  ok("gorulunce zil susar", await can.until(`$("#bellN").hidden`));
  await can.shot("bildirimler");
  // Can kurgusunu türüyle gösterir, Efe Keşfet'te ve ana sayfasında görür
  await can.js(
    `const make=(id,title,o)=>{const sc={};for(const k in o){const[t,n]=o[k];sc[k]={id:k,text:t,end:n==="son",options:n==="son"?[]:n.map(([x,to])=>({id:uid(),text:x,to})),ideas:[],votes:{},log:[]}}return{id,title,start:Object.keys(o)[0],scenes:sc,plan:{},theme:""}};const s=make(uid(),"Kayıp Fener",{a:["Fener söndü. Gemiler kayalara yaklaşıyor.",[["Feneri yak","b"],["Köye koş","b"]]],b:["Gemiler limana giriyor.","son"]});db.mine.unshift(s);saveNow();openStory(s,{});openSheet("paylas");await togglePost(true);await w(600)`,
  );
  ok("kurgu toplulukta", await can.until("S&&S.post"));
  await can.js(
    `const g=$("#pgen");g.value="gizem";g.dispatchEvent(new Event("change",{bubbles:true}));await w(1200);$("#back").click();await w(300)`,
  );
  const canPub = await can.js("return db.mine.find(s=>s.title==='Kayıp Fener').pub");
  await wait(800);
  ok("yazar kimligi vitrinde", await efe.js(`return (await Ortak.postOf("${canPub}")).u==="${canId}"`));
  ok("tur vitrinde", await efe.js(`return (await Ortak.postOf("${canPub}")).g==="gizem"`));
  await efe.js(`posts=[];go("#topluluk")`);
  await efe.until(`$("#otherList").textContent.includes("Kayıp Fener")`);
  await efe.js(`const f=$("#fgen");f.value="macera";f.onchange({target:f})`);
  ok("tur suzgeci eler", await efe.until(`!$("#otherList").textContent.includes("Kayıp Fener")`));
  await efe.js(`const f=$("#fgen");f.value="gizem";f.onchange({target:f})`);
  ok(
    "tur suzgeci bulur",
    await efe.until(
      `$("#otherList").textContent.includes("Kayıp Fener")&&$("#otherList").textContent.includes("Gizem")`,
    ),
  );
  await efe.shot("kesfet");
  await efe.js(`document.querySelector("#modes [data-m=kisi]").click()`);
  ok("yaraticilar listesi", await efe.until(`$("#crowdList").textContent.includes("Can")`));
  await efe.js(`posts=[];go("#yaz")`);
  ok("takip edilenin kurgusu anasayfada", await efe.until(`$("#dashFeed")?.textContent.includes("Kayıp Fener")`));
  await efe.shot("ana-sayfa");
  await efe.js(`go("#t=${canPub}")`);
  await efe.until(`$("#cT")`);
  ok("yazar linki", await efe.js(`return !!$("#postBox a[href='#u=${canId}']")`));
  await efe.js(`$("#postBox [data-x=save]").click();await w(500)`);
  ok("kaydedilir", await efe.until(`$("#postBox [data-x=save]").textContent==="Kaydedildi"`));
  await efe.js(`$("#cT").value="Feneri sevdim";$("#cF").requestSubmit();await w(2600)`);
  await can.js(`go("#bildirimler");await Sosyal.poll()`);
  ok("yorum bildirimi", await can.until(`$("#inboxBox").textContent.includes("Feneri sevdim")`));
  // Faz 2: yorum yanıtı, ekip daveti, bildirim tercihleri
  await can.js(`go("#t=${canPub}")`);
  await can.until(`[...document.querySelectorAll("#talk li")].some(l=>l.textContent.includes("Feneri sevdim"))`);
  await can.js(
    `const li=[...document.querySelectorAll("#talk .talk>li")].find(l=>l.textContent.includes("Feneri sevdim"));li.querySelector("[data-x=cre]").click();await w(100);li.querySelector(".rF textarea").value="Teşekkürler, devamı geliyor";li.querySelector(".rF").requestSubmit()`,
  );
  ok("yanit yorumun altinda", await can.until(`$("#talk .replies")?.textContent.includes("devamı geliyor")`));
  ok("yanita yanit dugmesi yok", await can.js(`return !$("#talk .replies [data-x=cre]")`));
  await can.shot("yorum-yanit");
  await can.js(`talk.list=null;drawPost()`);
  ok("yanit kalici", await can.until(`$("#talk .replies")?.textContent.includes("devamı geliyor")`));
  await efe.js(`go("#bildirimler");await Sosyal.poll()`);
  ok(
    "yanit bildirimi",
    await efe.until(`$("#inboxBox").textContent.includes("yorumuna yanıt verdi")&&$("#inboxBox").textContent.includes("Can")`),
  );
  await can.js(`go("#ekipler");await w(300);$("#teamNew").click();$("#tN").value="Fener Ekibi";$("#tF").requestSubmit()`);
  ok("davet icin ekip", await can.until(`page==="ekip"&&$("#tHead h1")?.textContent==="Fener Ekibi"`));
  const ftid = await can.js("return teamId");
  await wait(1500);
  await can.js(`go("#u=${efeId}")`);
  ok("ekibime cagir dugmesi", await can.until(`$("#personBox [data-so=invite]")`));
  await can.js(`$("#personBox [data-so=invite]").click();await w(200)`);
  ok("ekip secilir", await can.until(`dlg.open&&$("#ivF").textContent.includes("Fener Ekibi")`));
  await can.shot("ekip-cagir");
  await can.js(`$("#ivF [name=tm][value='${ftid}']").checked=true;$("#ivF").requestSubmit()`);
  ok("davet gider", await can.until(`!dlg.open&&$("#toastText").textContent.includes("Davet gönderildi")`));
  await efe.js(`go("#yaz");await w(100);go("#bildirimler");await Sosyal.poll()`);
  ok(
    "davet bildirimi",
    await efe.until(`$("#inboxBox").textContent.includes("Fener Ekibi")&&$("#inboxBox a[href='#e=${ftid}']")`),
  );
  await efe.js(`$("#inboxBox a[href='#e=${ftid}']").click()`);
  ok("davetten ekibe", await efe.until(`$("#teamBox [data-t=join]")`));
  await efe.js(`go("#profil")`);
  ok("bildirim tercihleri", await efe.until(`document.querySelectorAll("#pfNot [data-pref]").length===6`));
  await efe.js(`$('#pfNot [data-pref=yanit]').click()`);
  ok("tercih kaydedilir", await efe.until(`$("#toastText").textContent.includes("artık gelmeyecek")`));
  await efe.js(`$("#pfNot").scrollIntoView({block:"center"})`);
  await efe.shot("bildirim-tercih");
  await wait(2300);
  ok(
    "kapali tur gitmez",
    (await can.js(`return await Ortak.social.notify("${efeId}","yanit","${canPub}","deneme")`)) === false,
  );
  await efe.js(`go("#yaz");go("#profil")`);
  ok("tercih kalici", await efe.until(`$('#pfNot [data-pref=yanit]')&&!$('#pfNot [data-pref=yanit]').checked`));
  await efe.js(`$('#pfNot [data-pref=yanit]').click()`);
  ok("tercih geri acilir", await efe.until(`$("#toastText").textContent.includes("yeniden açık")`));
  await efe.js(`go("#u=${canId}")`);
  await efe.until(`$("#personBox [data-so=block]")`);
  await efe.js(`$("#personBox [data-so=block]").click()`);
  ok("engellenir", await efe.until(`$("#personBox [data-so=unblock]")`));
  await efe.js(`go("#t=${canPub}")`);
  await efe.until(`$("#talk .talk")&&!$("#talk").textContent.includes("Yükleniyor")`);
  ok("engellinin yorumu gizli", await efe.js(`return !$("#talk").textContent.includes("devamı geliyor")`));
  await efe.js(`go("#profil")`);
  ok("engellenenler listesi", await efe.until(`$("#pfBlk").textContent.includes("Can")&&$("#pfBlk [data-so=unb]")`));
  await efe.js(`$("#pfBlk").scrollIntoView({block:"center"})`);
  await efe.shot("engellenenler");
  await efe.js(`$("#pfBlk [data-so=unb]").click()`);
  ok("listeden engel kalkar", await efe.until(`$("#pfBlk").textContent.includes("Kimseyi engellemedin")`));

  // 9. Rehber ve güncelleme notları
  await efe.js(`go("#rehber")`);
  ok(
    "rehber acilir",
    await efe.until(`page==="rehber"&&document.querySelectorAll("#rehberBox .rg").length===Rehber.GUIDES.length`),
  );
  ok("guncelleme notlari rehberde", await efe.js(`return $("#rehberBox .rnotes").textContent.includes("Ekip stili")`));
  ok("menude rehber", await efe.js(`return $('#nav [data-p=rehber]').getAttribute("aria-current")==="page"`));
  await efe.js(`go("#r=ekip-stili")`);
  ok("tek konu acik gelir", await efe.until(`$("#r-ekip-stili")?.open&&!$("#r-sahne").open`));
  await efe.shot("rehber");
  await efe.view(390, 800);
  await wait(300);
  ok("rehber telefonda sigar", await efe.js("return document.documentElement.scrollWidth<=390"));
  await efe.view(1280, 800);
  // Siteye dönen kişi yeni sürümü yenileyince notları bir kez görür
  await efe.js(`localStorage.setItem(Rehber.KEY,"2026-12-04");go("#yaz");location.reload()`);
  ok("yenileyince yenilikler", await efe.until(`dlg.open&&$("#dlgT")?.textContent==="Yenilikler"`, 8000));
  ok(
    "yalniz yeni notlar",
    await efe.js(
      `return $("#dlg").textContent.includes("İngilizce, Almanca ve İspanyolca")&&$("#dlg").textContent.includes("Yeni görünüm")&&!$("#dlg").textContent.includes("Kurgularım yalnızca senin")`,
    ),
  );
  await efe.shot("yenilikler");
  await efe.js(`$('#dlg [data-d="x"]').click()`);
  await efe.js("location.reload()");
  await wait(1500);
  ok(
    "ikinci yenilemede cikmaz",
    await efe.js(`return !dlg.open&&localStorage.getItem(Rehber.KEY)===Rehber.NOTES[0].v`),
  );
  // İlk kez gelen kişi görmez
  await efe.js(`localStorage.clear();location.reload()`);
  await wait(1800);
  ok("ilk gelene cikmaz", await efe.js(`return !dlg.open&&localStorage.getItem(Rehber.KEY)===Rehber.NOTES[0].v`));

  for (const p of [ada, efe, can, ec])
    ok(`${p.name}: konsolda hata yok`, !p.logs.length, p.logs.slice(0, 3).join("\n"));
} catch (e) {
  bad++;
  console.log("KALDI  test durdu:", e.message);
}
console.log(bad ? bad + " adim kaldi" : "hepsi gecti");
await end(bad ? 1 : 0);
