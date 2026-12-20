"use strict";
/* Ortak yazma katmanı. Firebase Realtime Database'in REST ve canlı akış uçlarını kullanır, SDK gerekmez.
   Kurgu "yol → değer" düz tablosuna çevrilir. Yalnızca değişen alanlar gönderilir, gelen değişiklik
   yerelde dokunulmamış alanlara yazılır. Aynı alanı aynı anda iki kişi değiştirirse son yazan kalır. */

/* Eksik alanları tamamlar; eski kayıtlar da açılsın diye her yüklemede çalışır. */
function tidy(s) {
  s.plan = s.plan || {};
  s.theme = s.theme || "";
  for (const k in s.scenes) {
    const c = s.scenes[k];
    c.votes = c.votes || {};
    c.log = c.log || [];
    c.ideas = c.ideas || [];
    c.ideas.forEach(i => {
      i.votes = i.votes || {};
    });
  }
  return s;
}

function toFlat(s) {
  const f = { title: s.title || "", start: s.start },
    put = (p, o, keep) => {
      for (const k in o) {
        const v = o[k];
        if (v === undefined || v === null || v === false || (v === "" && !keep.includes(k))) continue;
        f[p + k] = v;
      }
    };
  if (s.theme) f.theme = s.theme;
  if (s.cn) f.cn = s.cn;
  if (s.cn && s.cs) f.cs = s.cs;
  for (const k in s.plan || {}) {
    const { text, who, done } = s.plan[k];
    put("plan/" + k + "/", { text, who, done }, []);
  }
  for (const k in s.scenes) {
    const c = s.scenes[k],
      p = "scenes/" + k + "/";
    put(p, { text: c.text, end: c.end, by: c.by, altOf: c.altOf, how: c.how, review: c.review }, ["text"]);
    put(p + "votes/", c.votes || {}, []);
    let n = Math.max(-1, ...c.options.map(o => o.n ?? -1));
    for (const o of c.options) {
      if (o.n == null) o.n = ++n;
      put(
        p + "options/" + o.id + "/",
        { text: o.text, n: o.n, to: o.to, by: o.by, d: o.d || null, min: o.min ?? null },
        ["text"],
      );
    }
    for (const i of c.ideas) {
      put(p + "ideas/" + i.id + "/", { text: i.text, by: i.by || "" }, ["text", "by"]);
      put(p + "ideas/" + i.id + "/votes/", i.votes || {}, []);
    }
    for (const l of c.log || []) put(p + "log/" + l.id + "/", { t: l.t, by: l.by || "", text: l.text }, ["by"]);
  }
  return f;
}

function fromFlat(f, keep) {
  const t = {};
  for (const path in f) {
    const p = path.split("/"),
      last = p.pop();
    let o = t;
    for (const k of p) o = o[k] = typeof o[k] === "object" ? o[k] : {};
    o[last] = f[path];
  }
  /* Kimlikler HTML özniteliklerine yazılır; ortak yazılan veriden gelen beklenmedik
     karakterli kimlik (tırnak, boşluk, <) hiç alınmaz. Uygulamanın ürettikleri harf ve rakamdır. */
  const ok = k => typeof k === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(k),
    list = o =>
      Object.entries(o || {})
        .filter(([id, v]) => ok(id) && v && typeof v === "object")
        .map(([id, v]) => ({ ...v, id })),
    scenes = {};
  for (const k in t.scenes || {}) {
    const c = t.scenes[k];
    if (!ok(k) || !c || typeof c.text !== "string") continue;
    scenes[k] = {
      ...c,
      id: k,
      end: !!c.end,
      votes: c.votes || {},
      options: list(c.options)
        .filter(o => typeof o.text === "string")
        .sort((a, b) => a.n - b.n || (a.id < b.id ? -1 : 1))
        .map(o => ({ ...o, to: ok(o.to) ? o.to : null })),
      ideas: list(c.ideas)
        .filter(i => i.text)
        .map(i => ({ ...i, votes: i.votes || {} })),
      log: list(c.log)
        .filter(l => l.text)
        .sort((a, b) => a.t - b.t),
    };
  }
  for (const k in scenes) {
    for (const o of scenes[k].options) if (o.to && !scenes[o.to]) o.to = null;
    if (scenes[k].altOf && !(ok(scenes[k].altOf) && scenes[scenes[k].altOf])) delete scenes[k].altOf;
  }
  return {
    ...keep,
    title: t.title || "",
    start: ok(t.start) ? t.start : undefined,
    theme: t.theme || "",
    cn: t.cn || "",
    cs: t.cs || 0,
    plan: Object.fromEntries(Object.entries(t.plan || {}).filter(([k, v]) => ok(k) && v && typeof v === "object")),
    scenes,
  };
}

const flatDiff = (from, to) => {
  const d = {};
  for (const k in to) if (to[k] !== from[k]) d[k] = to[k];
  for (const k in from) if (!(k in to)) d[k] = null;
  return d;
};

const Ortak = (() => {
  const C = window.PLAYMAYBE_AYAR && window.PLAYMAYBE_AYAR.databaseURL ? window.PLAYMAYBE_AYAR : null;
  const key = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(22)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* Kimlik: kullanıcıya hesap sorulmaz, tarayıcı başına anonim oturum açılır. */
  let who = null,
    pending = null;
  const store = {
    get() {
      try {
        return JSON.parse(localStorage.getItem("playmaybe-oturum"));
      } catch (e) {
        return null;
      }
    },
    set(v) {
      try {
        localStorage.setItem("playmaybe-oturum", JSON.stringify(v));
      } catch (e) {}
    },
  };
  async function signIn() {
    const old = who || store.get();
    if (old && old.refresh) {
      const r = await fetch(C.tokenURL + "/v1/token?key=" + C.apiKey, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(old.refresh),
      });
      if (r.ok) {
        const j = await r.json();
        return {
          uid: j.user_id,
          token: j.id_token,
          refresh: j.refresh_token,
          exp: Date.now() + (j.expires_in - 300) * 1000,
          google: old.google || null,
        };
      }
      if (r.status >= 500) throw new Error("oturum");
    }
    const r = await fetch(C.authURL + "/v1/accounts:signUp?key=" + C.apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"returnSecureToken":true}',
    });
    if (!r.ok) throw new Error("oturum");
    const j = await r.json();
    return { uid: j.localId, token: j.idToken, refresh: j.refreshToken, exp: Date.now() + (j.expiresIn - 300) * 1000 };
  }
  async function auth() {
    if (who && who.exp > Date.now()) return who;
    pending =
      pending ||
      signIn()
        .then(w => {
          who = w;
          store.set({ refresh: w.refresh, google: w.google || null });
          return w;
        })
        .finally(() => {
          pending = null;
        });
    return pending;
  }
  /* Google girişi: Firebase'in giriş penceresi yalnızca pencere açılırken yüklenir, kalan her şey REST ile yürür. */
  const SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  let sdk = null;
  const loadSDK = () =>
    (sdk =
      sdk ||
      Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js")])
        .then(([a, u]) => ({ u, auth: u.getAuth(a.initializeApp({ apiKey: C.apiKey, authDomain: C.authDomain })) }))
        .catch(e => {
          sdk = null;
          throw e;
        }));
  /* expect: hesap silmede yanlış hesabın seçilmesini önler */
  let before = null; /* girişten önceki anonim kimlik: ortak kurgulardaki yeri yeni kimliğe taşınır */
  async function googleIn(expect) {
    let w;
    const prev = store.get(),
      prevWho = who;
    if (!C.authDomain) {
      const r = await fetch(C.authURL + "/v1/accounts:signInWithIdp?key=" + C.apiKey, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestUri: "http://localhost",
            returnSecureToken: true,
            postBody:
              "providerId=google.com&id_token=" +
              encodeURIComponent(
                JSON.stringify({
                  sub: "yerel-kullanici",
                  email: "yerel@ornek.test",
                  email_verified: true,
                  name: "Yerel Kullanıcı",
                }),
              ),
          }),
        }),
        j = await r.json();
      if (!r.ok) throw new Error("giris");
      w = {
        uid: j.localId,
        token: j.idToken,
        refresh: j.refreshToken,
        exp: Date.now() + 3300000,
        google: { name: j.displayName || "", email: j.email || "" },
      };
    } else {
      const { u, auth } = await loadSDK(),
        p = new u.GoogleAuthProvider();
      auth.languageCode = "tr";
      p.setCustomParameters({ prompt: "select_account" });
      await u.setPersistence(auth, u.inMemoryPersistence);
      const x = (await u.signInWithPopup(auth, p)).user;
      w = {
        uid: x.uid,
        token: await x.getIdToken(),
        refresh: x.refreshToken,
        exp: Date.now() + 3300000,
        google: { name: x.displayName || "", email: x.email || "" },
      };
    }
    if (expect && w.uid !== expect) throw new Error("baska-hesap");
    before = prev && !prev.google ? { refresh: prev.refresh, who: prevWho } : null;
    who = w;
    store.set({ refresh: w.refresh, google: w.google });
    return w.google;
  }
  addEventListener("storage", e => {
    if (e.key === "playmaybe-oturum") {
      who = null;
      typeof Hesap === "object" && Hesap.changed();
    }
  });

  const url = (path, token, query) =>
    C.databaseURL +
    "/" +
    path +
    ".json?" +
    (C.ns ? "ns=" + C.ns + "&" : "") +
    (query ? query + "&" : "") +
    "auth=" +
    token;
  async function call(method, path, body, opt) {
    const w = await auth();
    const r = await fetch(url(path, w.token, opt && opt.query), {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      ...opt,
    });
    if (!r.ok) {
      const e = new Error("istek");
      e.status = r.status;
      throw e;
    }
    return r.json();
  }

  /* Canlı akış: gelen olayları tek bir ağaçta toplar, koparsa yeniden bağlanır. */
  function stream(path, onTree, onLink) {
    let es = null,
      tree = null,
      dead = false,
      tries = 0,
      renew = 0;
    function put(p, v, merge) {
      const ks = p.split("/").filter(Boolean);
      if (!ks.length && !merge) {
        tree = v;
        return;
      }
      if (tree === null || typeof tree !== "object") tree = {};
      let o = tree;
      ks.slice(0, -1).forEach(k => {
        if (o[k] === null || typeof o[k] !== "object") o[k] = {};
        o = o[k];
      });
      if (merge) {
        for (const k in v) put((p === "/" ? "" : p) + "/" + k, v[k], false);
        return;
      }
      const last = ks[ks.length - 1];
      if (v === null) delete o[last];
      else o[last] = v;
    }
    async function open() {
      if (dead) return;
      clearTimeout(renew);
      let w;
      try {
        w = await auth();
      } catch (e) {
        return again();
      }
      if (dead) return;
      es = new EventSource(url(path, w.token));
      const on = merge => e => {
        const m = JSON.parse(e.data);
        if (!m) return;
        put(m.path, m.data, merge);
        tries = 0;
        onLink && onLink(true);
        onTree(tree);
      };
      es.addEventListener("put", on(false));
      es.addEventListener("patch", on(true));
      es.addEventListener("auth_revoked", () => {
        if (who) who.exp = 0;
        again();
      });
      es.addEventListener("cancel", () => {
        close();
        onLink && onLink(false, true);
      });
      es.onerror = () => {
        onLink && onLink(false);
        again();
      };
      renew = setTimeout(
        () => {
          es.close();
          open();
        },
        Math.max(60000, w.exp - Date.now() + 1000),
      );
    }
    function again() {
      if (es) es.close();
      if (dead) return;
      clearTimeout(renew);
      renew = setTimeout(open, Math.min(15000, 700 * 2 ** tries++));
    }
    function close() {
      dead = true;
      clearTimeout(renew);
      if (es) es.close();
    }
    const wake = () => {
      if (!dead) {
        tries = 0;
        again();
      }
    };
    addEventListener("online", wake);
    open();
    return {
      close() {
        close();
        removeEventListener("online", wake);
      },
    };
  }

  let R = null;
  /* Oynama kopyasına yalnızca oyun gider: plan, oylar, geçmiş, değerlendirme ve üye dalı bağları kalmaz. */
  const strip = f =>
    Object.fromEntries(
      Object.entries(f).filter(([k]) => !/^(plan\/|scenes\/[^/]+\/(ideas|log|votes|review|altOf))/.test(k)),
    );
  function remoteFlat(t) {
    const f = { title: t.title || "", start: t.start },
      walk = (o, p) => {
        for (const k in o)
          if (o[k] !== null && typeof o[k] === "object") walk(o[k], p + "/" + k);
          else f[p + "/" + k] = o[k];
      };
    for (const k of ["theme", "cn", "cs"]) if (t[k]) f[k] = t[k];
    walk(t.scenes || {}, "scenes");
    walk(t.plan || {}, "plan");
    return f;
  }

  async function push() {
    if (!R || !R.shadow || R.busy) return;
    const r = R,
      d = flatDiff(r.shadow, toFlat(r.get()));
    if (!Object.keys(d).length) return;
    r.busy = true;
    const body = {};
    for (const k in d) body["rooms/" + r.id + "/" + k] = d[k];
    if (r.pub) for (const k in strip(d)) body["plays/" + r.pub + "/story/" + k] = d[k];
    let ok = false;
    try {
      await call("PATCH", "", body);
      ok = true;
    } catch (e) {
      r.bad = e.status && e.status < 500 ? (r.bad || 0) + 1 : 0;
    }
    r.busy = false;
    if (R === r && (r.bad || 0) < 4) {
      clearTimeout(r.t);
      r.t = setTimeout(push, ok ? 400 : 3000);
    }
    if (r.bad === 4) r.state(false, true);
  }

  return {
    var: !!C,
    canGoogle: !!(C && C.googleGiris),
    preload: () => {
      if (C && C.authDomain) loadSDK().catch(() => {});
    },
    googleIn,
    user: () => {
      const s = C && store.get();
      return (s && s.google) || null;
    },
    signOut() {
      this.leave();
      who = null;
      store.set(null);
    },
    uid: async () => (await auth()).uid,
    cloud: {
      index: async () => (await call("GET", "users/" + (await auth()).uid + "/index")) || {},
      doc: async id => call("GET", "users/" + (await auth()).uid + "/docs/" + id),
      put: async (id, text, t) =>
        call("PATCH", "users/" + (await auth()).uid, { ["docs/" + id]: text, ["index/" + id]: { t } }),
      drop: async (id, t) =>
        call("PATCH", "users/" + (await auth()).uid, { ["docs/" + id]: null, ["index/" + id]: { t, d: true } }),
      me: async v => {
        const p = "users/" + (await auth()).uid + "/me",
          o = await call("GET", p);
        if (o) return o;
        await call("PUT", p, v);
        return v;
      },
      teams: async () => (await call("GET", "users/" + (await auth()).uid + "/teams")) || {},
      team: async (id, name) => call("PUT", "users/" + (await auth()).uid + "/teams/" + id, name),
      wipe: async () => call("DELETE", "users/" + (await auth()).uid),
    },
    /* Giriş yapınca: eski kimlik yeni kimliği ekibe alır, sahibiyse sahipliği de verir. */
    async carry(base, name) {
      const w = await auth();
      if (before)
        try {
          if (!before.who || before.who.exp < Date.now()) {
            const r = await fetch(C.tokenURL + "/v1/token?key=" + C.apiKey, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(before.refresh),
              }),
              j = await r.json();
            before.who = { uid: j.user_id, token: j.id_token, exp: Date.now() + 3300000 };
          }
          const o = before.who,
            u = p => url(base + p, o.token),
            own = (await (await fetch(u("/owner"))).json()) === o.uid;
          const r = await fetch(u(""), {
            method: "PATCH",
            body: JSON.stringify({ ["members/" + w.uid]: name || true, ...(own ? { owner: w.uid } : {}) }),
          });
          if (r.ok) {
            await call("DELETE", base + "/members/" + o.uid).catch(() => {});
            return;
          }
        } catch (e) {}
      await this.join2(base, name);
    },
    owns: async room => (await call("GET", "rooms/" + room + "/owner")) === (await auth()).uid,
    claim: async room => call("PUT", "rooms/" + room + "/owner", (await auth()).uid),
    lock: (room, on) => call("PUT", "rooms/" + room + "/closed", on ? true : null),
    kick: (room, u) =>
      call("PATCH", "rooms/" + room, { ["members/" + u]: null, ["here/" + u]: null, ["ses/" + u]: null, closed: true }),
    async destroy(s) {
      if (R && R.id === s.room) {
        R.shadow = null;
        this.leave();
      }
      const p = s.pub,
        b = { ["rooms/" + s.room]: null },
        team = await call("GET", "rooms/" + s.room + "/team").catch(() => null);
      if (team) await call("DELETE", "teams/" + team + "/rooms/" + s.room).catch(() => {});
      if (p) Object.assign(b, { ["plays/" + p]: null, ["vitrin/" + p]: null, ["pubs/" + p]: null });
      await call("PATCH", "", b);
    },
    admin: "eclipsoftware.dev@gmail.com",
    count(name) {
      fetch(
        C.databaseURL +
          "/stat/" +
          new Date().toLocaleDateString("sv") +
          "/" +
          name +
          ".json" +
          (C.ns ? "?ns=" + C.ns : ""),
        { method: "PUT", body: '{".sv":{"increment":1}}', keepalive: true },
      ).catch(() => {});
    },
    nums: async from =>
      (await call("GET", "stat", undefined, { query: 'orderBy="$key"&startAt="' + from + '"' })) || {},
    join2: async (base, name) => call("PUT", base + "/members/" + (await auth()).uid, name || true),
    /* Sahibi ayrılırsa kurgu ekipten birine geçer, başka kimse yoksa sunucudan silinir. */
    async quit(s) {
      const w = await auth(),
        [o, m] = await Promise.all(
          ["owner", "members"].map(k => call("GET", "rooms/" + s.room + "/" + k).catch(() => null)),
        ),
        rest = Object.keys(m || {}).filter(u => u !== w.uid);
      if (o === w.uid) {
        if (!rest.length) return this.destroy(s);
        await call("PUT", "rooms/" + s.room + "/owner", rest[0]);
      }
      await call("DELETE", "rooms/" + s.room + "/here/" + w.uid).catch(() => {});
      await call("DELETE", "rooms/" + s.room + "/members/" + w.uid).catch(() => {});
    },
    async deleteAccount() {
      const w = await auth(),
        r = await fetch(C.authURL + "/v1/accounts:delete?key=" + C.apiKey, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: w.token }),
        });
      if (!r.ok) throw new Error("silme");
      this.signOut();
    },

    /* Yereldeki kurguyu paylaşılan odaya çevirir. */
    async share(s, name) {
      const w = await auth(),
        id = key(),
        pub = key(),
        f = toFlat(s);
      const tree = { ...f, pub, owner: w.uid, ["members/" + w.uid]: name || true };
      await call("PATCH", "rooms/" + id, tree);
      await call("PUT", "pubs/" + pub, id);
      await call("PATCH", "plays/" + pub + "/story", strip(f));
      return { room: id, pub };
    },

    /* Davet linkinden ilk açılış. */
    async fetchRoom(id) {
      const t = await call("GET", "rooms/" + id);
      if (!t || !t.start) return null;
      return fromFlat(remoteFlat(t), { room: id, pub: t.pub || null, ...(t.team ? { team: t.team } : {}) });
    },

    async fetchPlay(pub) {
      const t = await call("GET", "plays/" + pub + "/story");
      if (!t || !t.start) return null;
      return fromFlat(remoteFlat(t), { pub });
    },

    /* Sesli konuşmanın tanışma kayıtları: bkz. ses.js */
    ses: {
      at: async (room, p) => "rooms/" + room + "/ses/" + (await auth()).uid + (p ? "/" + p : ""),
      async join(room, v) {
        await call("PUT", await this.at(room), v);
      },
      async set(room, p, v) {
        await call("PUT", await this.at(room, p), v).catch(() => {});
      },
      drop: (room, u) => call("DELETE", "rooms/" + room + "/ses/" + u).catch(() => {}),
      out(room) {
        if (who)
          fetch(url("rooms/" + room + "/ses/" + who.uid, who.token), { method: "DELETE", keepalive: true }).catch(
            () => {},
          );
      },
    },
    /* Yazılı sohbet: base "rooms/<oda>" ya da "teams/<ekip>". Her yerde son 300 mesaj durur, eskiler silinir. */
    chat: {
      async send(base, m, old) {
        const w = await auth(),
          b = {
            [base + "/chat/" + key().slice(0, 16)]: {
              uid: w.uid,
              by: m.by,
              text: m.text,
              ...(m.at ? { at: m.at } : {}),
              t: { ".sv": "timestamp" },
            },
          };
        for (const k of old) b[base + "/chat/" + k] = null;
        await call("PATCH", "", b);
      },
      drop: (base, id) => call("DELETE", base + "/chat/" + id),
      /* Verilen andan sonra başkalarının yazdığı mesaj sayısı */
      async since(base, t) {
        const me = (await auth()).uid,
          l = await call("GET", base + "/chat", undefined, {
            query: 'orderBy="t"&startAt=' + (t + 1) + "&limitToLast=100",
          });
        return Object.values(l || {}).filter(m => m.uid !== me).length;
      },
    },

    /* Ekipler: adı, üyeleri, kurguları ve sohbeti olan kalıcı gruplar. Davet linki ekibin kimliğidir. */
    team: {
      watch: (id, onTree, onLink) => stream("teams/" + id, onTree, onLink),
      get: id => call("GET", "teams/" + id),
      async create(name, me) {
        const w = await auth(),
          id = key();
        await call("PUT", "teams/" + id, { name, owner: w.uid, members: { [w.uid]: me } });
        return id;
      },
      join: async (id, me) => call("PUT", "teams/" + id + "/members/" + (await auth()).uid, me),
      rename: (id, name) => call("PUT", "teams/" + id + "/name", name),
      style: (id, st) => (st ? call("PUT", "teams/" + id + "/style", st) : call("DELETE", "teams/" + id + "/style")),
      lock: (id, on) => call("PUT", "teams/" + id + "/closed", on ? true : null),
      /* Çıkarılan kişi ekibin kurgularındaki yerini de kaybeder. */
      async kick(id, u, rooms) {
        await call("PATCH", "teams/" + id, { ["members/" + u]: null, closed: true });
        for (const r of rooms)
          await call("PATCH", "rooms/" + r, { ["members/" + u]: null, ["here/" + u]: null, ["ses/" + u]: null }).catch(
            () => {},
          );
      },
      /* Kurucu ayrılırsa ekip sıradaki üyeye geçer, kimse kalmadıysa silinir. */
      async quit(id) {
        const me = (await auth()).uid,
          t = await call("GET", "teams/" + id),
          rest = Object.keys((t && t.members) || {}).filter(u => u !== me);
        if (!t) return;
        if (t.owner === me && !rest.length) return this.destroy(id);
        await call("PATCH", "teams/" + id, {
          ["members/" + me]: null,
          ...(t.owner === me ? { owner: rest[0] } : {}),
        });
      },
      destroy: id => call("DELETE", "teams/" + id),
      /* Kurgu ekibe girince yeni girişlere kapanır: ekip üyeleri kurallarla zaten girebilir. */
      async add(id, room, x, was) {
        await call("PATCH", "rooms/" + room, { team: id, closed: true });
        await this.touch(id, room, x);
        if (was && was !== id) await call("DELETE", "teams/" + was + "/rooms/" + room).catch(() => {});
      },
      async remove(id, room) {
        await call("PATCH", "rooms/" + room, { team: null });
        await call("DELETE", "teams/" + id + "/rooms/" + room).catch(() => {});
      },
      touch: (id, room, x) => call("PUT", "teams/" + id + "/rooms/" + room, { ...x, t: { ".sv": "timestamp" } }),
      forget: (id, room) => call("DELETE", "teams/" + id + "/rooms/" + room),
    },
    /* Yalnızca anahtarlar gelir, içerik indirilmez: "yeni" işaretleri için yeter. */
    keys: async path => Object.keys((await call("GET", path, undefined, { query: "shallow=true" })) || {}),
    postOf: pub => call("GET", "vitrin/" + pub),
    banned: pub => call("GET", "yasak/" + pub),
    /* Eclip hesabının inceleme işlemleri */
    async flagged() {
      const [posts, t] = await Promise.all([this.posts(true), call("GET", "sikayet")]),
        talk = [];
      for (const pub in t || {})
        for (const id in t[pub]) {
          const c = await call("GET", "plays/" + pub + "/talk/" + id);
          if (c) talk.push({ ...c, pub, id, n: Object.keys(t[pub][id]).length });
          else await call("DELETE", "sikayet/" + pub + "/" + id);
        }
      return { posts: posts.filter(p => p.r), talk };
    },
    clearPost: pub => call("DELETE", "vitrin/" + pub + "/r"),
    ban: pub => call("PATCH", "", { ["yasak/" + pub]: true, ["vitrin/" + pub]: null }),
    unban: pub => call("DELETE", "yasak/" + pub),
    bans: async () => Object.keys((await call("GET", "yasak")) || {}),
    /* Yöneticiler Firebase konsolunda /yoneticiler altına eklenir: anahtar e-postanın noktaları virgüle çevrilmiş hali. */
    yoneticiAnahtar: e => String(e || "").toLowerCase().replace(/\./g, ","),
    async yoneticiMi(e) {
      return (await call("GET", "yoneticiler/" + encodeURIComponent(this.yoneticiAnahtar(e))).catch(() => null)) === true;
    },
    yoneticiler: async () =>
      Object.entries((await call("GET", "yoneticiler")) || {})
        .filter(([, v]) => v === true)
        .map(([k]) => k.replace(/,/g, ".")),
    clearComment: (pub, id) =>
      call("PATCH", "", { ["plays/" + pub + "/talk/" + id + "/r"]: null, ["sikayet/" + pub + "/" + id]: null }),
    cutComment: (pub, id) =>
      call("PATCH", "", { ["plays/" + pub + "/talk/" + id]: null, ["sikayet/" + pub + "/" + id]: null }),
    fault(at) {
      fetch(
        C.databaseURL +
          "/hata/" +
          new Date().toLocaleDateString("sv") +
          "/" +
          at +
          ".json" +
          (C.ns ? "?ns=" + C.ns : ""),
        { method: "PUT", body: '{".sv":{"increment":1}}', keepalive: true },
      ).catch(() => {});
    },
    faults: async from =>
      (await call("GET", "hata", undefined, { query: 'orderBy="$key"&startAt="' + from + '"' })) || {},

    /* Sosyal: profil, takip, kaydetme, engel ve bildirim. Yalnız Google ile girenler için;
       yetki ve hız sınırı kurallarda (database.rules.json), burada yalnızca istek kurulur. */
    social: (() => {
      const me = async () => (await auth()).uid,
        sv = { ".sv": "timestamp" },
        nameOf = () =>
          (typeof Sosyal !== "undefined" && Sosyal.myName()) || (typeof db !== "undefined" && db.name) || "",
        keys = async path => Object.keys((await call("GET", path, undefined, { query: "shallow=true" })) || {});
      return {
        me,
        profile: uid => call("GET", "profiles/" + uid).catch(() => null),
        async saveProfile(p) {
          const u = await me(),
            open = p.vis === "acik",
            prof = {
              name: p.name,
              bio: p.bio || "",
              likes: p.likes || "",
              skills: p.skills || {},
              vis: open ? "acik" : "gizli",
              t: sv,
            };
          if (p.pic) prof.pic = p.pic;
          await call("PATCH", "", {
            ["profiles/" + u]: prof,
            ["people/" + u]: open ? { name: p.name, skills: p.skills || {}, t: sv } : null,
          });
        },
        async dropProfile() {
          const u = await me();
          const out = await keys("follows/" + u);
          const b = {
            ["profiles/" + u]: null,
            ["people/" + u]: null,
            ["follows/" + u]: null,
            ["inbox/" + u]: null,
            ["blocks/" + u]: null,
            ["lim/" + u]: null,
            ["nprefs/" + u]: null,
          };
          out.forEach(v => (b["followers/" + v + "/" + u] = null));
          await call("PATCH", "", b);
        },
        people: async () =>
          Object.entries((await call("GET", "people", undefined, { query: 'orderBy="t"&limitToLast=200' })) || {}).map(
            ([uid, x]) => ({ uid, ...x }),
          ),
        following: uid => keys("follows/" + uid),
        followers: uid => keys("followers/" + uid),
        async follow(v, on) {
          const u = await me();
          await call("PATCH", "", {
            ["follows/" + u + "/" + v]: on ? true : null,
            ["followers/" + v + "/" + u]: on ? true : null,
          });
        },
        async block(v, on, name) {
          const u = await me();
          const b = { ["blocks/" + u + "/" + v]: on ? String(name || "").slice(0, 40) || true : null };
          if (on)
            Object.assign(b, {
              ["followers/" + u + "/" + v]: null,
              ["follows/" + u + "/" + v]: null,
              ["followers/" + v + "/" + u]: null,
            });
          await call("PATCH", "", b);
        },
        blocked: async () => keys("blocks/" + (await me())),
        /* Engellenenler listesi: eski kayıtlarda ad yok (true), onlar adsız görünür. */
        blockedList: async () =>
          Object.entries((await call("GET", "blocks/" + (await me()))) || {}).map(([uid, v]) => ({
            uid,
            name: typeof v === "string" ? v : "",
          })),
        /* Bildirim tercihleri: kapalı tür nprefs altında false olarak durur, kural o türü yazdırmaz. */
        prefs: async () => (await call("GET", "nprefs/" + (await me()))) || {},
        async pref(k, on) {
          const u = await me();
          await (on ? call("DELETE", "nprefs/" + u + "/" + k) : call("PUT", "nprefs/" + u + "/" + k, false));
        },
        saved: async () => (await call("GET", "users/" + (await me()) + "/saved")) || {},
        async save(pub, on) {
          await call("PUT", "users/" + (await me()) + "/saved/" + pub, on ? sv : null);
        },
        /* Bildirim: alıcının kutusuna yazılır. Kural 2 saniyede bir izin verir; sınıra takılırsa bir kez bekleyip yeniden dener. */
        async notify(to, k, ref, x) {
          const u = await me();
          if (!to || to === u) return;
          const send = () =>
            call("PATCH", "", {
              ["inbox/" + to + "/" + key().slice(0, 20)]: {
                k,
                from: u,
                t: sv,
                ref: String(ref || "").slice(0, 60),
                x: String(x || "").slice(0, 80),
                n: String(nameOf() || "").slice(0, 40),
              },
              ["lim/" + u]: sv,
            });
          /* Alıcı o türü kapattıysa ya da göndereni engellediyse kural reddeder; sonuç true/false döner. */
          try {
            await send();
            return true;
          } catch (e) {
            await wait(2300);
            return send().then(
              () => true,
              () => false,
            );
          }
        },
        inbox: async () =>
          Object.entries(
            (await call("GET", "inbox/" + (await me()), undefined, { query: 'orderBy="t"&limitToLast=60' })) || {},
          )
            .map(([id, n]) => ({ id, ...n }))
            .sort((a, b) => b.t - a.t),
        async seen(ids) {
          const u = await me(),
            b = {};
          ids.forEach(id => (b["inbox/" + u + "/" + id + "/seen"] = true));
          if (ids.length) await call("PATCH", "", b);
        },
        drop: async id => call("DELETE", "inbox/" + (await me()) + "/" + id),
        /* Topluluktaki kurgunun yazarı ve beğeni sayacı */
        async claim(pub) {
          await call("PUT", "vitrin/" + pub + "/u", await me()).catch(() => {});
        },
        tag: (pub, f) => call("PATCH", "vitrin/" + pub, f),
      };
    })(),

    /* Topluluk: yayınlanan kurgular, bitirenler, beğenenler ve katılmak isteyenler */
    async posts(all) {
      const t = await call("GET", "vitrin", undefined, { query: 'orderBy="t"&limitToLast=100' });
      return Object.entries(t || {})
        .map(([pub, p]) => ({ pub, ...p, plays: p.n || 0 }))
        .filter(p => all || (p.r || 0) < 3)
        .sort((a, b) => b.t - a.t);
    },
    post: (pub, p) =>
      call("PATCH", "vitrin/" + pub, {
        title: p.title,
        line: p.line,
        by: p.by,
        want: p.want,
        note: p.note || "",
        g: p.g || null,
        s: p.s || null,
        tags: p.tags || null,
        lic: p.lic && p.lic !== "hakli" ? p.lic : null,
        t: p.t || { ".sv": "timestamp" },
      }),
    unpost: pub => call("DELETE", "vitrin/" + pub),
    async finish(pub, e) {
      await call("PUT", "vitrin/" + pub + "/n", { ".sv": { increment: 1 } }).catch(() => {});
      const w = await auth();
      await call("PUT", "plays/" + pub + "/done/" + w.uid + "/e", e);
    },
    /* Beğeni: oyunu oynayan kişinin işareti + vitrindeki sayaç aynı istekte (kural ikisini birlikte ister). */
    async like(pub, on) {
      const w = await auth(),
        l = "plays/" + pub + "/done/" + w.uid + "/l";
      for (let i = 0; i < 2; i++) {
        const [was, n] = await Promise.all([call("GET", l), call("GET", "vitrin/" + pub + "/lk")]);
        if (!!was === !!on) return;
        try {
          return await call("PATCH", "", {
            [l]: on ? true : null,
            ["vitrin/" + pub + "/lk"]: (n || 0) + (on ? 1 : -1),
          });
        } catch (e) {}
      }
      await call("PUT", l, on ? true : null);
    },
    async stats(pub) {
      const t = Object.values((await call("GET", "plays/" + pub + "/done")) || {}),
        ends = {};
      t.forEach(x => {
        if (x.e) ends[x.e] = (ends[x.e] || 0) + 1;
      });
      return { total: t.filter(x => x.e).length, likes: t.filter(x => x.l).length, ends };
    },
    async join(pub, o) {
      const w = await auth();
      await call("PUT", "plays/" + pub + "/join/" + w.uid, o);
    },
    async joins(pub) {
      return Object.entries((await call("GET", "plays/" + pub + "/join")) || {}).map(([id, j]) => ({ id, ...j }));
    },
    dropJoin: (pub, id) => call("DELETE", "plays/" + pub + "/join/" + id),
    /* Yazarlık kaydı: kayit/<sha256>. Bir kez yazılır, değişmez; tarihi sunucu koyar. Okumak için parmak izini bilmek gerekir. */
    kayit: {
      async yaz(h, v) {
        const w = await auth(),
          sv = { ".sv": "timestamp" };
        await call("PATCH", "", { ["kayit/" + h]: { ...v, u: w.uid, t: sv }, ["lim/" + w.uid]: sv });
      },
      al: h => call("GET", "kayit/" + h),
    },
    /* Forum: konular forum/$k, yanıtlar forumy/$k/$r. Yetki, uzunluk ve hız sınırı kurallarda. */
    forum: (() => {
      const sv = { ".sv": "timestamp" },
        ad = () =>
          String(
            (typeof Sosyal !== "undefined" && Sosyal.myName()) ||
              (typeof db !== "undefined" && db.name) ||
              (Ortak.user() || {}).name ||
              "Adsız",
          ).slice(0, 40),
        list = x => Object.entries(x || {}).map(([id, v]) => ({ id, ...v })),
        /* Hız sınırı iki saniyede bir yazı; arka arkaya basılırsa bir kez bekleyip yeniden dener. */
        yaz = async (yol, v) => {
          const w = await auth(),
            git = () => call("PATCH", "", { [yol]: { ...v, u: w.uid, n: ad(), t: sv }, ["lim/" + w.uid]: sv });
          try {
            await git();
          } catch (e) {
            await wait(2300);
            await git();
          }
        };
      return {
        konular: async () =>
          list(await call("GET", "forum", undefined, { query: 'orderBy="t"&limitToLast=100' })).sort((a, b) => b.t - a.t),
        konu: id => call("GET", "forum/" + id),
        yanitlar: async id => list(await call("GET", "forumy/" + id)).sort((a, b) => a.t - b.t),
        async ac(k, b, x) {
          const id = key().slice(0, 20);
          await yaz("forum/" + id, { k, b, x });
          return id;
        },
        yanitla: (id, x) => yaz("forumy/" + id + "/" + key().slice(0, 20), { x }),
        sil: id => call("PATCH", "", { ["forum/" + id]: null, ["forumy/" + id]: null }),
        yanitSil: (id, r) => call("DELETE", "forumy/" + id + "/" + r),
        async bildir(id, r) {
          const w = await auth();
          await call("PUT", (r ? "forumy/" + id + "/" + r : "forum/" + id) + "/r/" + w.uid, true);
        },
      };
    })(),
    async comments(pub) {
      const t = (await call("GET", "plays/" + pub + "/talk")) || {};
      return Object.entries(t)
        .map(([id, c]) => ({ id, ...c }))
        .filter(c => Object.keys(c.r || {}).length < 3)
        .sort((a, b) => b.t - a.t);
    },
    async comment(pub, c) {
      const w = await auth(),
        id = key().slice(0, 16),
        x = { uid: w.uid, by: c.by, text: c.text };
      if (c.re) x.re = c.re;
      await call("PUT", "plays/" + pub + "/talk/" + id, { ...x, t: { ".sv": "timestamp" } });
      return { id, ...x, t: Date.now() };
    },
    dropComment: (pub, id) => call("DELETE", "plays/" + pub + "/talk/" + id),
    async reportComment(pub, id) {
      const w = await auth();
      await call("PUT", "plays/" + pub + "/talk/" + id + "/r/" + w.uid, true);
      await call("PUT", "sikayet/" + pub + "/" + id + "/" + w.uid, true);
    },
    async report(pub) {
      const w = await auth();
      await call("PUT", "vitrin/" + pub + "/r", { ".sv": { increment: 1 } });
      await call("PUT", "reports/" + pub + "/" + w.uid, true);
    },
    sendIdea: (pub, i) => call("PUT", "plays/" + pub + "/ideas/" + i.id, { scene: i.scene, text: i.text, by: i.by }),

    /* seed: en son eşitlenmiş hal (çevrimdışı değişiklikleri ayırt eder), base(flat): yenisi.
       get: güncel kurgu. set(flat): birleşmiş hali. people(liste). state(bağlı mı, kalıcı hata mı). idea(fikir) → eklendi mi */
    async connect(o) {
      this.leave();
      const r = (R = { ...o, shadow: null, people: {} });
      let w;
      for (let i = 0; !w; i++) {
        try {
          w = await auth();
        } catch (e) {
          o.state(false);
          await wait(Math.min(15000, 1000 * 2 ** i));
        }
        if (R !== r) return;
      }
      r.uid = w.uid;
      /* Oyundan gelen fikir sahneye taşındı mı? Odaya işlendiğini görünce geçici kaydı siler. */
      const done = new Set(),
        settle = async k => {
          for (let i = 0; i < 40 && R === r; i++) {
            await wait(500);
            if (r.shadow && Object.keys(r.shadow).some(x => x.endsWith("/ideas/" + k + "/text"))) {
              await call("DELETE", "plays/" + r.pub + "/ideas/" + k).catch(() => {});
              return;
            }
          }
        };
      /* Oyunculardan gelen fikirler yarım dakikada bir sorulur: ücretsiz planda canlı bağlantı sayısı sınırlı. */
      const ask = async () => {
        if (R !== r) return;
        const t = await call("GET", "plays/" + r.pub + "/ideas").catch(() => null);
        if (R === r)
          for (const k in t || {})
            if (!done.has(k) && r.idea({ id: k, ...t[k] })) {
              done.add(k);
              settle(k);
            }
      };
      call("PUT", "rooms/" + r.id + "/members/" + w.uid, r.name())
        .catch(() => {})
        .then(() => {
          if (R === r && r.pub) {
            ask();
            r.ideas = setInterval(ask, 30000);
          }
        });
      r.main = stream(
        "rooms/" + r.id,
        t => {
          if (R !== r) return;
          if (!t) {
            o.state(false, true);
            return;
          }
          if (!t.start) return;
          r.crew({
            me: r.uid,
            owner: t.owner || null,
            closed: !!t.closed,
            team: t.team || null,
            members: { ...t.members },
          });
          r.chat(t.chat || {}, r.uid);
          const remote = remoteFlat(t),
            local = toFlat(r.get()),
            old = r.shadow || r.seed || local,
            out = {};
          for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
            const v = local[k] === old[k] ? remote[k] : local[k];
            if (v !== undefined) out[k] = v;
          }
          r.shadow = remote;
          r.base(remote);
          if (Object.keys(flatDiff(local, out)).length) r.set(out);
          const now = Date.now(),
            list = [];
          for (const u in t.here || {}) {
            const h = t.here[u],
              p = (r.seen = r.seen || {});
            if (!p[u] || p[u].t !== h.t) p[u] = { t: h.t, at: p[u] ? now : Math.min(now, h.t) };
            if (u !== r.uid && now - p[u].at < 50000) list.push({ uid: u, name: h.name, at: h.at, w: h.w || null });
          }
          r.list(list);
          r.ses(t.ses || {});
          push();
        },
        (up, gone) => R === r && r.state(up, gone),
      );
      r.beat = setInterval(() => this.here(), 20000);
      this.here(o.at);
    },
    here(at) {
      if (!R || !R.uid) return;
      if (at) R.at = at;
      const r = R;
      call("PUT", "rooms/" + r.id + "/here/" + r.uid, {
        name: r.name(),
        at: r.at,
        w: r.writing(),
        t: { ".sv": "timestamp" },
      }).catch(() => {});
    },
    push() {
      if (R) {
        clearTimeout(R.t);
        R.t = setTimeout(push, 350);
      }
    },
    leave() {
      if (!R) return;
      const r = R;
      clearTimeout(r.t);
      push();
      R = null;
      clearInterval(r.beat);
      r.main && r.main.close();
      clearInterval(r.ideas);
      if (r.uid && who)
        fetch(url("rooms/" + r.id + "/here/" + r.uid, who.token), { method: "DELETE", keepalive: true }).catch(
          () => {},
        );
    },
  };
})();
addEventListener("pagehide", () => Ortak.leave());
