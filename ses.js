"use strict";
/* Sesli konuşma: aynı kurguyu yazanlar doğrudan birbirine bağlanır (WebRTC), ses sunucudan geçmez ve kaydedilmez.
   Firebase yalnızca tanıştırır: herkes rooms/<oda>/ses/<kimlik> altına oturumunu (n), sessiz mi (m) ve
   to/<kişi> altına o kişiye bağlantı teklifini ya da yanıtını yazar. Bağlantı kurulunca teklif silinir.
   İki kişiden kimliği küçük olan teklif eder, böylece ikisi birden aramaz. */
const Ses = (() => {
  const MAX = 6,
    box = $("#voice"),
    rnd = () => uid() + uid();
  const ICE = (window.PLAYMAYBE_AYAR && window.PLAYMAYBE_AYAR.ice) || [{ urls: "stun:stun.l.google.com:19302" }];
  const ON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5a2.2 2.2 0 0 0-2.2 2.2v4a2.2 2.2 0 0 0 4.4 0v-4A2.2 2.2 0 0 0 8 1.5zM3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const OFF = ON.replace(
    "</svg>",
    `<path d="M2 2l12 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  );
  let me = null,
    tree = {},
    opening = false,
    told = new Set(),
    ctx = null,
    meter = 0;

  const nameFor = u => people.find(p => p.uid === u)?.name || nameOf(crew && crew.members[u]);
  /* Konuşmada görünenler: hâlâ kurguda olanlar ya da zaten bağlı olduklarımız */
  const there = () =>
    Object.keys(tree).filter(
      u => (!crew || u !== crew.me) && tree[u].n && (people.some(p => p.uid === u) || me?.peers.has(u)),
    );

  /* ---------- Katılma ve ayrılma ---------- */
  function notice() {
    try {
      if (localStorage.getItem("pm-ses")) return Promise.resolve(true);
    } catch (e) {}
    return new Promise(ok => {
      let yes = false;
      dlg.innerHTML = `<h2 id="dlgT">Mikrofonun açılacak</h2><p class="sub">Seni yalnızca bu kurguda konuşmaya katılanlar duyar. Ses kaydedilmez.</p><p class="sub">Ses doğrudan cihazlarınız arasında gider. Bu yüzden konuştuğun kişiler teknik olarak internet adresini (IP) görebilir. Tanımadığın biriyle konuşma.</p><div class="dacts"><button class="btn" type="button" data-d="x">Vazgeç</button><button class="btn main" type="button" id="vOk" autofocus>Mikrofonu aç</button></div>`;
      dlg.querySelector("[data-d]").onclick = () => dlg.close();
      $("#vOk").onclick = () => {
        yes = true;
        try {
          localStorage.setItem("pm-ses", "1");
        } catch (e) {}
        dlg.close();
      };
      dlg.addEventListener("close", () => ok(yes), { once: true });
      dlg.showModal();
    });
  }
  async function start() {
    if (me || opening || !S || !S.room) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      toast("Bu tarayıcıda sesli konuşma açılmıyor. Sayfayı Chrome ya da Safari'de aç.");
      return;
    }
    if (there().length >= MAX) {
      toast(`Konuşma dolu. Aynı anda en çok ${MAX} kişi konuşabilir.`);
      return;
    }
    const room = S.room;
    opening = true;
    draw();
    let mic = null;
    try {
      if (await notice()) {
        mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const id = await Ortak.uid();
        if (!S || S.room !== room) throw { name: "left" };
        const m = { room, uid: id, n: rnd(), mic, muted: false, peers: new Map(), seen: false };
        await Ortak.ses.join(room, { n: m.n, t: { ".sv": "timestamp" }, m: false });
        if (!S || S.room !== room) {
          Ortak.ses.out(room);
          throw { name: "left" };
        }
        me = m;
        say("ses");
        mic.getAudioTracks()[0].onended = () => me === m && (stop(), toast("Mikrofonun kapandı, konuşmadan çıktın."));
        listen(m, mic);
        meter = setInterval(levels, 180);
        for (const u in tree)
          if (!there().includes(u) && u !== id && Date.now() - tree[u].t > 120000) Ortak.ses.drop(room, u);
      }
    } catch (e) {
      mic?.getTracks().forEach(t => t.stop());
      const t = {
        NotAllowedError: "Mikrofona izin verilmedi. Tarayıcının site ayarlarından izin verip yeniden dene.",
        NotFoundError: "Mikrofon bulunamadı.",
        NotReadableError: "Mikrofonu başka bir uygulama kullanıyor.",
      }[e.name];
      if (e.name !== "left") toast(t || "Konuşma açılmadı. Bağlantını kontrol edip yeniden dene.");
    }
    opening = false;
    update(tree);
  }
  function stop(silent) {
    if (!me) return;
    const m = me;
    me = null;
    clearInterval(meter);
    m.peers.forEach(close);
    m.mic.getTracks().forEach(t => t.stop());
    if (!silent) Ortak.ses.out(m.room);
    delete tree[m.uid];
    ctx?.close().catch(() => {});
    ctx = null;
    draw();
  }
  function mute() {
    me.muted = !me.muted;
    me.mic.getAudioTracks().forEach(t => (t.enabled = !me.muted));
    Ortak.ses.set(me.room, "m", me.muted);
    draw();
  }

  /* ---------- Bağlantı ---------- */
  function close(p) {
    clearTimeout(p.timer);
    p.pc?.close();
    p.pc = null;
    p.audio.srcObject = null;
    p.audio.remove();
  }
  function newPc(p) {
    clearTimeout(p.timer);
    p.pc?.close();
    p.ok = false;
    const pc = (p.pc = new RTCPeerConnection({ iceServers: ICE })),
      m = me;
    m.mic.getTracks().forEach(t => pc.addTrack(t, m.mic));
    pc.ontrack = e => {
      p.audio.srcObject = e.streams[0];
      listen(p, e.streams[0]);
      p.audio
        .play()
        .catch(() =>
          toast(
            "Tarayıcı sesi bekletiyor.",
            "Sesi aç",
            () => (m.peers.forEach(x => x.audio.play().catch(() => {})), hush()),
          ),
        );
    };
    pc.onconnectionstatechange = () => {
      if (p.pc !== pc || me !== m) return;
      const st = pc.connectionState;
      if (st === "connected") {
        if (!p.counted) say("sesbag");
        p.ok = p.counted = true;
        p.fail = false;
        p.tries = 0;
        clearTimeout(p.timer);
        Ortak.ses.set(m.room, "to/" + p.uid, null);
      } else if (st === "failed") again(p, pc, 0);
      else if (st === "disconnected") again(p, pc, 7000);
      draw();
    };
    return pc;
  }
  /* Adayları toplayıp teklifi tek parça gönderir: sunucuya az yazı gider. */
  const gathered = pc =>
    new Promise(ok => {
      const done = () => pc.iceGatheringState === "complete" && ok();
      pc.addEventListener("icegatheringstatechange", done);
      setTimeout(ok, 2500);
      done();
    });
  function again(p, pc, ms) {
    clearTimeout(p.timer);
    p.timer = setTimeout(() => {
      if (!me || p.pc !== pc || pc.connectionState === "connected") return;
      p.ok = false;
      if (me.uid < p.uid && p.tries < 3) offer(p);
      else if (me.uid < p.uid || ms > 30000) lost(p);
      else again(p, pc, 45000);
      draw();
    }, ms);
  }
  function lost(p) {
    if (p.fail) return;
    p.fail = true;
    say("sesyok");
    toast(
      `${nameFor(p.uid)} ile ses bağlantısı kurulamadı. İkinizden biri başka bir internete geçip yeniden katılsın.`,
    );
  }
  async function send(p, pc, k) {
    await pc.setLocalDescription(k === "offer" ? await pc.createOffer() : await pc.createAnswer());
    await gathered(pc);
    if (me && p.pc === pc)
      await Ortak.ses.set(me.room, "to/" + p.uid, { k, a: me.n, b: p.n, id: p.id, sdp: pc.localDescription.sdp });
  }
  async function offer(p) {
    p.tries++;
    p.id = rnd();
    const pc = newPc(p);
    again(p, pc, 15000);
    try {
      await send(p, pc, "offer");
    } catch (e) {}
  }
  async function receive(p, x) {
    if (p.done.has(x.k + x.id)) return;
    p.done.add(x.k + x.id);
    try {
      if (x.k === "offer" && me.uid > p.uid) {
        p.id = x.id;
        const pc = newPc(p);
        again(p, pc, 45000);
        await pc.setRemoteDescription({ type: "offer", sdp: x.sdp });
        await send(p, pc, "answer");
      } else if (x.k === "answer" && x.id === p.id && p.pc)
        await p.pc.setRemoteDescription({ type: "answer", sdp: x.sdp });
    } catch (e) {}
  }

  /* Odadan her haber gelişinde: kim konuşmada, kim ayrıldı, bana ne yazıldı? */
  function update(t) {
    tree = t || {};
    if (me) {
      const mine = tree[me.uid];
      if (mine && mine.n === me.n) me.seen = true;
      else if (me.seen) {
        stop(true);
        if (mine) toast("Konuşma başka bir sekmede açıldı.");
        return;
      }
    }
    if (me) {
      for (const [u, p] of me.peers)
        if (!tree[u] || tree[u].n !== p.n || (crew && !crew.members[u])) {
          close(p);
          me.peers.delete(u);
        }
      for (const u of there()) {
        if (crew && !crew.members[u]) continue;
        let p = me.peers.get(u);
        if (!p) {
          const audio = new Audio();
          audio.autoplay = true;
          p = { uid: u, n: tree[u].n, pc: null, tries: 0, done: new Set(), audio };
          me.peers.set(u, p);
          if (me.uid < u) offer(p);
        }
        const x = tree[u].to && tree[u].to[me.uid];
        if (x && x.b === me.n && x.a === p.n) receive(p, x);
      }
    } else if (S && !play)
      for (const u of there())
        if (!told.has(tree[u].n)) {
          told.add(tree[u].n);
          if (Date.now() - tree[u].t < 60000 && there().length === 1)
            toast(`${nameFor(u)} sesli konuşma açtı.`, "Katıl", () => (hush(), start()));
        }
    draw();
  }

  /* ---------- Kim konuşuyor? ---------- */
  function listen(o, stream) {
    try {
      ctx = ctx || new AudioContext();
      ctx.resume();
      o.an = ctx.createAnalyser();
      o.an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(o.an);
    } catch (e) {}
  }
  const buf = new Uint8Array(512);
  function loud(o) {
    if (!o.an) return false;
    o.an.getByteTimeDomainData(buf);
    let s = 0;
    for (const v of buf) s += (v - 128) ** 2;
    if (Math.sqrt(s / buf.length) > 3.2) o.heard = performance.now();
    return performance.now() - (o.heard || -1e9) < 450;
  }
  function levels() {
    if (!me || document.hidden) return;
    box.querySelectorAll("[data-u]").forEach(x => {
      const o = x.dataset.u === me.uid ? me : me.peers.get(x.dataset.u);
      x.classList.toggle("say", !!o && !(o === me && me.muted) && loud(o));
    });
  }

  /* ---------- Görünüm ---------- */
  const first = n => esc([...n][0]?.toLocaleUpperCase("tr") || "?");
  function draw() {
    const on = Ortak.var && S && S.room && !(play && play.other);
    box.hidden = !on;
    if (!on) return;
    const l = there();
    const face = (u, n, muted, off) =>
      `<span data-u="${esc(u)}" class="${muted ? "mut" : ""}${off ? " off" : ""}" role="img" title="${esc(n)}" aria-label="${esc(n)}${muted ? ", mikrofonu kapalı" : ""}${off ? ", bağlanıyor" : ""}">${first(n)}</span>`;
    const h = me
      ? `<div class="vf">${face(me.uid, (db.name || "Adsız") + " (sen)", me.muted)}${l.map(u => face(u, nameFor(u), tree[u].m, !me.peers.get(u)?.ok)).join("")}</div><button class="btn ic" type="button" data-v="m" aria-pressed="${me.muted}" aria-label="${me.muted ? "Mikrofonu aç" : "Mikrofonu kapat"}" title="${me.muted ? "Mikrofonu aç" : "Mikrofonu kapat"}">${me.muted ? OFF : ON}</button><button class="btn" type="button" data-v="x">Ayrıl</button>`
      : `<button class="btn" type="button" data-v="go"${opening ? " disabled" : ""}>${ON}${opening ? "Açılıyor…" : l.length ? `Konuşmaya katıl (${l.length})` : "Sesli konuş"}</button>`;
    if (box.dataset.h === h) return;
    const f = box.contains(document.activeElement) && document.activeElement.dataset.v;
    box.innerHTML = box.dataset.h = h;
    box.classList.toggle("in", !!me);
    faces();
    if (f) (box.querySelector(`[data-v="${f}"]`) || box.querySelector("button")).focus();
  }
  box.onclick = e => {
    const v = e.target.closest("[data-v]")?.dataset.v;
    if (v === "go") start();
    else if (v === "m") mute();
    else if (v === "x") stop();
  };
  addEventListener("pagehide", () => stop());
  return {
    update,
    stop,
    draw,
    has: u => !!me && there().includes(u),
    get on() {
      return !!me;
    },
    /* Başka bir kurguya geçince konuşma biter, aynı kurgu yeniden açılırsa sürer. */
    room(r) {
      if (me && me.room !== r) stop();
      if (!me) tree = {};
      draw();
    },
    state: () =>
      me && {
        uid: me.uid,
        peers: [...me.peers.values()].map(p => ({ uid: p.uid, ok: !!p.ok, fail: !!p.fail, tries: p.tries, pc: p.pc })),
      },
  };
})();
