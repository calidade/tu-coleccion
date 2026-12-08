import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
export const dataDir =
  process.env.DATA_DIR || join(import.meta.dirname, "data");
mkdirSync(dataDir, { recursive: true });
const opened = new Map();
export function database(id) {
  if (!/^[a-zA-Z0-9-]{1,60}$/.test(id)) throw Error("Base de datos no válida");
  if (opened.has(id)) return opened.get(id);
  const db = new DatabaseSync(join(dataDir, id + ".sqlite"));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
  CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY,name TEXT NOT NULL,icon TEXT NOT NULL,fields TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,categoryId TEXT NOT NULL REFERENCES categories(id),title TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('owned','wish')),market REAL,purchase REAL,notes TEXT NOT NULL DEFAULT '',link TEXT NOT NULL DEFAULT '',barcode TEXT NOT NULL DEFAULT '',data TEXT NOT NULL DEFAULT '{}',created TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY,itemId TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,note TEXT NOT NULL,mime TEXT NOT NULL,bytes BLOB NOT NULL);`);
  opened.set(id, db);
  return db;
}
export const fields = {
  platform: { id: "platform", label: "Plataforma / formato", type: "text" },
  language: { id: "language", label: "Idioma", type: "text" },
  game: { id: "game", label: "Juego / universo", type: "text" },
  character: { id: "character", label: "Personaje / contenido", type: "text" },
  material: { id: "material", label: "Material", type: "text" },
  condition: {
    id: "condition",
    label: "Estado de conservación",
    type: "select",
    options: [
      "Precintado",
      "Excelente",
      "Bueno",
      "Con desgaste",
      "Por revisar",
    ],
  },
};
export const presets = [
  ["games", "Juegos", "◈", ["platform", "language", "condition"]],
  ["movies", "Películas", "▷", ["platform", "language", "condition"]],
  ["music", "Música", "♫", ["platform", "language", "condition"]],
  ["guides", "Guías", "▤", ["language", "condition"]],
  ["books", "Libros", "▥", ["language", "condition"]],
  [
    "figures",
    "Figuras y otros",
    "♟",
    ["game", "character", "material", "condition"],
  ],
  ["posters", "Pósteres", "▧", ["game", "character", "material", "condition"]],
  ["cards", "Cartas", "▦", ["language", "condition"]],
].map(([id, name, icon, keys]) => ({
  id,
  name,
  icon,
  fields: keys.map((k) => fields[k]),
}));
export function getMeta(db) {
  return Object.fromEntries(
    db
      .prepare("SELECT * FROM meta")
      .all()
      .map((r) => [r.key, JSON.parse(r.value)]),
  );
}
export function setMeta(db, values) {
  const s = db.prepare("INSERT OR REPLACE INTO meta VALUES (?,?)");
  for (const [k, v] of Object.entries(values)) s.run(k, JSON.stringify(v));
}
export function createCollection(name, categories = presets) {
  const id = randomUUID(),
    db = database(id);
  setMeta(db, {
    name,
    accent: "#8b7cf8",
    theme: "dark",
    fontSize: 16,
    logo: "",
    externalLookup: false,
  });
  const s = db.prepare("INSERT INTO categories VALUES (?,?,?,?)");
  for (const c of categories)
    s.run(
      c.id || randomUUID(),
      c.name,
      c.icon || "◇",
      JSON.stringify(c.fields || []),
    );
  return id;
}
export function listCollections() {
  return readdirSync(dataDir)
    .filter((x) => x.endsWith(".sqlite"))
    .map((x) => {
      const id = x.slice(0, -7);
      return { id, name: getMeta(database(id)).name || id };
    });
}
export function itemRow(r) {
  return { ...r, data: JSON.parse(r.data) };
}
export function writeItem(db, item, id = randomUUID()) {
  if (!item || typeof item !== "object" || Array.isArray(item))
    throw Error("Artículo no válido");
  if (typeof id !== "string" || !id || id.length > 100)
    throw Error("Identificador no válido");
  if (
    item.data != null &&
    (typeof item.data !== "object" || Array.isArray(item.data))
  )
    throw Error("Los campos deben ser un objeto");
  if (!["owned", "wish"].includes(item.status || "owned"))
    throw Error("Estado no válido");
  if (item.link && !/^https?:\/\//i.test(item.link))
    throw Error("El enlace debe empezar por http:// o https://");
  if (!String(item.title || "").trim()) throw Error("El nombre es obligatorio");
  if (!db.prepare("SELECT id FROM categories WHERE id=?").get(item.categoryId))
    throw Error("Selecciona una categoría válida");
  const money = (v) => (v === "" || v == null ? null : Number(v));
  for (const v of [item.market, item.purchase])
    if (v !== "" && v != null && (!Number.isFinite(Number(v)) || Number(v) < 0))
      throw Error("El importe debe ser positivo");
  db.prepare(
    `INSERT INTO items VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET categoryId=excluded.categoryId,title=excluded.title,status=excluded.status,market=excluded.market,purchase=excluded.purchase,notes=excluded.notes,link=excluded.link,barcode=excluded.barcode,data=excluded.data`,
  ).run(
    id,
    item.categoryId,
    String(item.title).trim(),
    item.status || "owned",
    money(item.market),
    money(item.purchase),
    String(item.notes || ""),
    String(item.link || ""),
    String(item.barcode || ""),
    JSON.stringify(item.data || {}),
    item.created || new Date().toISOString(),
  );
  return id;
}
// Only used to discard a newly created database when its import fails.
export function discardNewDatabase(id) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("Identificador no válido");
  opened.get(id)?.close();
  opened.delete(id);
  for (const suffix of ["", "-wal", "-shm"])
    rmSync(join(dataDir, id + ".sqlite" + suffix), { force: true });
}
export function transaction(db, fn) {
  db.exec("BEGIN");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
