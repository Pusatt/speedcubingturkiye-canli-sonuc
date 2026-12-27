// Veri katmanı. Belgeler: genel, yarismacilar {list:{no:{name}}}, turlar {rounds:{id:{…}}},
// sonuc_<turId> {entries:{no:{attempts,at}}}. Tur başına tek belge, izleyici başına okuma sayısını düşük tutar.
import * as config from "./config.js";

export const isDemo = config.DEMO || new URLSearchParams(location.search).has("demo");
const nest = changes => {
  const root = {};
  for (const [path, value] of changes) {
    let o = root;
    path.slice(0, -1).forEach(k => (o = o[k] ??= {}));
    o[path.at(-1)] = value;
  }
  return root;
};

async function firebaseStore() {
  const base = "https://www.gstatic.com/firebasejs/11.6.1/";
  const [A, U, F] = await Promise.all(["app", "auth", "firestore"].map(m => import(`${base}firebase-${m}.js`)));
  const app = A.initializeApp(config.firebaseConfig);
  const auth = U.getAuth(app);
  let db;
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch { db = F.getFirestore(app); }
  if (globalThis.EMULATOR) {
    U.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  const ref = id => F.doc(db, "yarismalar", config.COMPETITION_ID, "veri", id);
  return {
    sub: (id, ok, fail) => F.onSnapshot(ref(id), { includeMetadataChanges: true },
      s => ok(s.exists() ? s.data() : null, s.metadata.fromCache), fail),
    // changes: { belge: [[yol, değer], …] }, değer undefined ise alan silinir; belge null ise belge silinir
    write(changes) {
      const b = F.writeBatch(db);
      for (const [id, list] of Object.entries(changes)) {
        if (list) b.set(ref(id), nest(list.map(([p, v]) => [p, v === undefined ? F.deleteField() : v])), { merge: true });
        else b.delete(ref(id));
      }
      return b.commit();
    },
    onAuth: cb => U.onAuthStateChanged(auth, u => cb(u?.email === config.ADMIN_EMAIL)),
    login: password => U.signInWithEmailAndPassword(auth, config.ADMIN_EMAIL, password),
    logout: () => U.signOut(auth),
    // Eski sitenin koleksiyonları (aynı Firebase projesinde)
    async readOld() {
      const col = n => F.getDocsFromServer(F.collection(db, "artifacts", "rubik-comp-app", "public", "data", n));
      const [c, s] = await Promise.all([col("competitors"), col("scores")]);
      return { competitors: c.docs.map(d => d.data()), scores: s.docs.map(d => d.data()) };
    },
  };
}

async function demoStore() {
  const KEY = "sct-demo-2";
  let docs;
  try { docs = JSON.parse(localStorage.getItem(KEY)); } catch { /* depolama kapalı olabilir */ }
  docs ||= (await import("./demo.js")).demoData();
  const subs = new Set();
  let admin = false, authCb = () => {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(docs)); } catch { /* yalnızca bellekte */ } };
  const emit = () => subs.forEach(s => s.ok(docs[s.id] ? structuredClone(docs[s.id]) : null, false));
  addEventListener("storage", e => { if (e.key === KEY && e.newValue) { docs = JSON.parse(e.newValue); emit(); } });
  return {
    sub(id, ok) {
      const s = { id, ok };
      subs.add(s);
      queueMicrotask(() => subs.has(s) && ok(docs[id] ? structuredClone(docs[id]) : null, false));
      return () => subs.delete(s);
    },
    async write(changes) {
      for (const [id, list] of Object.entries(changes)) {
        if (!list) { delete docs[id]; continue; }
        for (const [path, value] of list) {
          let o = (docs[id] ??= {});
          path.slice(0, -1).forEach(k => (o = o[k] ??= {}));
          if (value === undefined) delete o[path.at(-1)]; else o[path.at(-1)] = structuredClone(value);
        }
      }
      save(); emit();
    },
    onAuth(cb) { authCb = cb; cb(admin); },
    async login() { admin = true; authCb(true); },
    async logout() { admin = false; authCb(false); },
    async readOld() { throw new Error("demo"); },
  };
}

export const openStore = () => (isDemo ? demoStore() : firebaseStore());
