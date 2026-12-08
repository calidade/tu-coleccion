import express from "express";
import multer from "multer";
import { randomUUID, randomBytes, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import https from "node:https";
import { readFileSync } from "node:fs";
import {
  database,
  dataDir,
  getMeta,
  setMeta,
  listCollections,
  createCollection,
  presets,
  itemRow,
  writeItem,
  transaction,
  discardNewDatabase,
} from "./db.js";
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "80mb" }));
const lan = process.argv.includes("--lan");
const password =
  process.env.COLLECTION_PASSWORD ||
  (lan ? randomBytes(12).toString("base64url") : "");
const sessions = new Set();
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (origin && origin !== `${req.protocol}://${req.get("host")}`)
    return res.status(403).json({ error: "Origen no permitido" });
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.post("/api/login", (req, res) => {
  const a = Buffer.from(String(req.body.password || "")),
    b = Buffer.from(password);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return res.status(401).json({ error: "Contraseña incorrecta" });
  const token = randomBytes(32).toString("hex");
  sessions.add(token);
  res.cookie("collection_session", token, {
    httpOnly: true,
    sameSite: "strict",
    secure: !!process.env.TLS_CERT,
  });
  res.json({ ok: true });
});
app.use("/api", (req, res, next) => {
  if (
    password &&
    !sessions.has(
      (req.headers.cookie || "")
        .split("; ")
        .find((x) => x.startsWith("collection_session="))
        ?.split("=")[1],
    )
  )
    return res.status(401).json({ error: "Introduce la contraseña de acceso" });
  next();
});
app.get("/api/collections", (req, res) =>
  res.json({ collections: listCollections(), presets }),
);
function validateCategories(cs) {
  if (!Array.isArray(cs) || !cs.length)
    throw Error("Añade al menos una categoría");
  const ids = new Set();
  for (const c of cs) {
    if (!c.name?.trim()) throw Error("La categoría necesita nombre");
    if (!c.id) c.id = randomUUID();
    if (ids.has(c.id)) throw Error("Categoría duplicada");
    ids.add(c.id);
    if (!Array.isArray(c.fields)) throw Error("Campos incorrectos");
    const fs = new Set();
    for (const f of c.fields) {
      if (
        !f.id ||
        !f.label?.trim() ||
        !["text", "number", "date", "select", "checkbox", "url"].includes(
          f.type,
        ) ||
        fs.has(f.id)
      )
        throw Error("Campo no válido o repetido");
      fs.add(f.id);
      if (f.type === "select" && !Array.isArray(f.options))
        throw Error("Faltan las opciones");
    }
  }
}
app.post("/api/collections", (req, res) => {
  validateCategories(req.body.categories);
  if (!req.body.name?.trim()) throw Error("Escribe un nombre");
  res.json({ id: createCollection(req.body.name.trim(), req.body.categories) });
});
app.use("/api", (req, res, next) => {
  const id =
    req.get("x-collection") ||
    (req.method === "GET" ? req.query.collection : null);
  if (!id || !listCollections().some((c) => c.id === id))
    return res.status(404).json({ error: "Selecciona una colección" });
  req.db = database(id);
  next();
});
app.get("/api/state", (req, res) => {
  const db = req.db;
  res.json({
    meta: getMeta(db),
    categories: db
      .prepare("SELECT * FROM categories ORDER BY rowid")
      .all()
      .map((c) => ({ ...c, fields: JSON.parse(c.fields) })),
    items: db
      .prepare(
        "SELECT items.*, (SELECT count(*) FROM images WHERE itemId=items.id) imageCount,(SELECT id FROM images WHERE itemId=items.id LIMIT 1) coverId FROM items ORDER BY created,rowid",
      )
      .all()
      .map(itemRow),
  });
});
app.put("/api/settings", (req, res) => {
  const {
    name,
    accent,
    theme,
    fontSize,
    logo,
    externalLookup,
    palette = {},
  } = req.body;
  for (const [k, v] of Object.entries(palette))
    if (
      !["bg", "panel", "panel2", "line", "text", "muted", "side"].includes(k) ||
      !/^#[0-9a-f]{6}$/i.test(v)
    )
      throw Error("Color no válido");
  if (
    !name?.trim() ||
    !/^#[0-9a-f]{6}$/i.test(accent) ||
    !["dark", "light"].includes(theme) ||
    fontSize < 14 ||
    fontSize > 24
  )
    throw Error("Configuración no válida");
  if (logo && !/^data:image\/(png|jpeg|webp);base64,/.test(logo))
    throw Error("Logo no válido");
  setMeta(req.db, {
    name,
    accent,
    theme,
    fontSize,
    logo,
    externalLookup: !!externalLookup,
    palette,
  });
  res.json({ ok: true });
});
app.put("/api/categories", (req, res) => {
  validateCategories(req.body.categories);
  transaction(req.db, () => {
    const cs = req.body.categories;
    for (const old of req.db.prepare("SELECT id FROM categories").all()) {
      if (!cs.some((c) => c.id === old.id)) {
        if (
          req.db
            .prepare("SELECT id FROM items WHERE categoryId=? LIMIT 1")
            .get(old.id)
        )
          throw Error("Mueve los artículos antes de borrar su categoría");
        req.db.prepare("DELETE FROM categories WHERE id=?").run(old.id);
      }
    }
    for (const c of cs)
      req.db
        .prepare(
          "INSERT INTO categories VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,icon=excluded.icon,fields=excluded.fields",
        )
        .run(c.id, c.name, c.icon || "◇", JSON.stringify(c.fields));
  });
  res.json({ ok: true });
});
app.post("/api/items", (req, res) =>
  res.json({ id: writeItem(req.db, req.body) }),
);
app.post("/api/batch-edit", (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items) || !items.length)
    throw Error("Selecciona artículos");
  transaction(req.db, () => {
    for (const item of items) {
      if (!req.db.prepare("SELECT id FROM items WHERE id=?").get(item.id))
        throw Error("Artículo no encontrado");
      writeItem(req.db, item, item.id);
    }
  });
  res.json({ ok: true });
});
app.put("/api/items/:id", (req, res) => {
  if (!req.db.prepare("SELECT id FROM items WHERE id=?").get(req.params.id))
    return res.status(404).json({ error: "Artículo no encontrado" });
  res.json({ id: writeItem(req.db, req.body, req.params.id) });
});
app.post("/api/bulk", (req, res) => {
  const { ids, action, categoryId, status } = req.body;
  if (!Array.isArray(ids) || !ids.length) throw Error("Selecciona artículos");
  if (!["delete", "move", "status"].includes(action))
    throw Error("Acción no válida");
  if (
    action === "move" &&
    !req.db.prepare("SELECT id FROM categories WHERE id=?").get(categoryId)
  )
    throw Error("Categoría no válida");
  if (action === "status" && !["owned", "wish"].includes(status))
    throw Error("Estado no válido");
  transaction(req.db, () => {
    for (const id of ids) {
      if (action === "delete")
        req.db.prepare("DELETE FROM items WHERE id=?").run(id);
      if (action === "move")
        req.db
          .prepare("UPDATE items SET categoryId=? WHERE id=?")
          .run(categoryId, id);
      if (action === "status")
        req.db.prepare("UPDATE items SET status=? WHERE id=?").run(status, id);
    }
  });
  res.json({ ok: true });
});
app.get("/api/items/:id/images", (req, res) =>
  res.json(
    req.db
      .prepare(
        "SELECT id,note,mime,length(bytes) size FROM images WHERE itemId=? ORDER BY rowid",
      )
      .all(req.params.id),
  ),
);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});
app.post("/api/items/:id/images", upload.array("images"), (req, res) => {
  transaction(req.db, () => {
    for (const f of req.files) {
      const b = f.buffer;
      const mime =
        b[0] === 137 && b.subarray(1, 4).toString() === "PNG"
          ? "image/png"
          : b[0] === 255 && b[1] === 216
            ? "image/jpeg"
            : b.subarray(0, 4).toString() === "RIFF" &&
                b.subarray(8, 12).toString() === "WEBP"
              ? "image/webp"
              : null;
      if (!mime) throw Error("Usa imágenes PNG, JPG o WebP");
      req.db
        .prepare("INSERT INTO images VALUES (?,?,?,?,?)")
        .run(randomUUID(), req.params.id, f.originalname, mime, b);
    }
  });
  res.json({ ok: true });
});
app.get("/api/images/:id", (req, res) => {
  const r = req.db
    .prepare("SELECT * FROM images WHERE id=?")
    .get(req.params.id);
  if (!r) return res.sendStatus(404);
  res.type(r.mime).send(Buffer.from(r.bytes));
});
app.put("/api/images/:id", (req, res) => {
  req.db
    .prepare("UPDATE images SET note=? WHERE id=?")
    .run(String(req.body.note || ""), req.params.id);
  res.json({ ok: true });
});
app.put("/api/images/:id/file", upload.single("image"), (req, res) => {
  const b = req.file?.buffer;
  if (!b) throw Error("Selecciona una imagen");
  const mime =
    b[0] === 137 && b.subarray(1, 4).toString() === "PNG"
      ? "image/png"
      : b[0] === 255 && b[1] === 216
        ? "image/jpeg"
        : b.subarray(0, 4).toString() === "RIFF" &&
            b.subarray(8, 12).toString() === "WEBP"
          ? "image/webp"
          : null;
  if (!mime) throw Error("Usa PNG, JPG o WebP");
  const r = req.db
    .prepare("UPDATE images SET mime=?,bytes=? WHERE id=?")
    .run(mime, b, req.params.id);
  if (!r.changes) throw Error("Imagen no encontrada");
  res.json({ ok: true });
});
app.delete("/api/images/:id", (req, res) => {
  req.db.prepare("DELETE FROM images WHERE id=?").run(req.params.id);
  res.json({ ok: true });
});
app.get("/api/export", (req, res) => {
  const db = req.db;
  res.attachment("coleccion-backup.json").json({
    version: 1,
    meta: getMeta(db),
    categories: db
      .prepare("SELECT * FROM categories")
      .all()
      .map((c) => ({ ...c, fields: JSON.parse(c.fields) })),
    items: db.prepare("SELECT * FROM items").all().map(itemRow),
    images: db
      .prepare("SELECT * FROM images")
      .all()
      .map((r) => ({ ...r, bytes: Buffer.from(r.bytes).toString("base64") })),
  });
});
app.post("/api/restore", (req, res) => {
  const b = req.body;
  if (
    b.version !== 1 ||
    !Array.isArray(b.items) ||
    !Array.isArray(b.images) ||
    !b.meta?.name
  )
    throw Error("Copia no compatible");
  validateCategories(b.categories);
  const id = createCollection(b.meta.name + " (restaurada)", b.categories),
    db = database(id);
  try {
    transaction(db, () => {
      setMeta(db, { ...b.meta, name: b.meta.name + " (restaurada)" });
      for (const i of b.items) writeItem(db, i, i.id);
      for (const im of b.images) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(im.mime))
          throw Error("Imagen no compatible");
        db.prepare("INSERT INTO images VALUES (?,?,?,?,?)").run(
          im.id,
          im.itemId,
          im.note,
          im.mime,
          Buffer.from(im.bytes, "base64"),
        );
      }
    });
  } catch (error) {
    discardNewDatabase(id);
    throw error;
  }
  res.json({ id });
});
app.get("/api/barcode/:code", async (req, res) => {
  const code = req.params.code.replace(/[ -]/g, "");
  if (!/^(\d{8,14}|\d{9}[\dX])$/.test(code))
    return res.status(400).json({ error: "Código EAN, UPC o ISBN no válido" });
  const own = req.db
    .prepare("SELECT * FROM items WHERE barcode=? LIMIT 1")
    .get(code);
  if (own) return res.json({ source: "Tu colección", item: itemRow(own) });
  if (!getMeta(req.db).externalLookup)
    return res.json({
      source: null,
      message:
        "No está en tu colección. Activa las consultas externas en Configuración para buscar en catálogos.",
    });
  try {
    if (
      code.startsWith("978") ||
      code.startsWith("979") ||
      code.length === 10
    ) {
      const r = await fetch(
        `https://openlibrary.org/api/books?bibkeys=ISBN:${code}&format=json&jscmd=data`,
        {
          signal: AbortSignal.timeout(10000),
          headers: {
            "User-Agent": "TuColeccion/1.0 (personal collection manager)",
          },
        },
      );
      if (!r.ok) throw Error("Catálogo no disponible");
      const b = (await r.json())["ISBN:" + code];
      if (b)
        return res.json({
          source: "Open Library",
          item: {
            title: b.title,
            barcode: code,
            notes: (b.authors || []).map((x) => x.name).join(", "),
            data: {},
          },
        });
    }
    const r = await fetch(
      "https://api.upcitemdb.com/prod/trial/lookup?upc=" + code,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!r.ok)
      throw Error(
        r.status === 429
          ? "Límite de consultas alcanzado. Prueba más tarde."
          : "El catálogo no está disponible",
      );
    const b = (await r.json()).items?.[0];
    res.json(
      b
        ? {
            source: "UPCitemdb",
            item: {
              title: b.title,
              barcode: code,
              notes: [b.brand, b.description].filter(Boolean).join("\n"),
              data: {},
            },
          }
        : {
            source: null,
            message:
              "Sin coincidencias. Puedes completar la ficha manualmente.",
          },
    );
  } catch (e) {
    res.json({ source: null, message: e.message });
  }
});
app.use(
  "/vendor",
  express.static(join(import.meta.dirname, "node_modules/@zxing/browser/umd")),
);
app.use(express.static(join(import.meta.dirname, "public")));
app.use((err, req, res, next) => {
  console.error(err.message);
  res
    .status(400)
    .json({ error: err.message || "No se pudo completar la operación" });
});
if (!listCollections().length) createCollection("Mi colección");
const port = Number(process.env.PORT || 3000),
  host = lan ? "0.0.0.0" : "127.0.0.1";
const tls = process.env.TLS_CERT && process.env.TLS_KEY;
const server = tls
  ? https.createServer(
      {
        cert: readFileSync(process.env.TLS_CERT),
        key: readFileSync(process.env.TLS_KEY),
      },
      app,
    )
  : app;
server.listen(port, host, () => {
  console.log(`tu-coleccion: ${tls ? "https" : "http"}://localhost:${port}`);
  if (lan) console.log("Acceso en red activado. Contraseña: " + password);
});
