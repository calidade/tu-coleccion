import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("Persistencia, categorías, movimientos, imágenes, copias y aislamiento", async () => {
  const dir = mkdtempSync(join(tmpdir(), "atlas-test-")),
    port = 31379,
    base = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["server.js"], {
    cwd: join(import.meta.dirname, ".."),
    env: { ...process.env, PORT: String(port), DATA_DIR: dir },
    stdio: "pipe",
  });
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error("No arranca")), 15000);
      child.stdout.on("data", (d) => {
        if (d.toString().includes("tu-coleccion")) {
          clearTimeout(timeout);
          resolve();
        }
      });
      child.on("error", reject);
      child.on("exit", (c) => {
        if (c) reject(Error("Salida " + c));
      });
    });
    let id;
    const request = async (path, method = "GET", body, expected = 200) => {
      const r = await fetch(base + "/api" + path, {
        method,
        headers: {
          "x-collection": id || "",
          ...(!(body instanceof FormData) && body
            ? { "Content-Type": "application/json" }
            : {}),
        },
        body:
          body instanceof FormData
            ? body
            : body
              ? JSON.stringify(body)
              : undefined,
      });
      assert.equal(r.status, expected, await r.clone().text());
      return r.headers.get("content-type")?.includes("json")
        ? r.json()
        : r.arrayBuffer();
    };
    const c = await request("/collections");
    id = c.collections[0].id;
    const cats = (await request("/state")).categories;
    assert(
      !cats
        .find((c) => c.id === "figures")
        .fields.some((f) => f.id === "language"),
    );
    const item = {
      categoryId: "games",
      title: "Ejemplar de prueba",
      status: "wish",
      market: null,
      purchase: null,
      data: { platform: "PS5" },
      barcode: "1234567890123",
    };
    const { id: itemId } = await request("/items", "POST", item);
    assert.equal((await request("/state")).items.length, 1);
    await request("/items", "POST", { ...item, market: -10 }, 400);
    await request("/items/" + itemId, "PUT", {
      ...item,
      status: "owned",
      purchase: 45,
      market: 60,
    });
    await request("/bulk", "POST", {
      ids: [itemId],
      action: "move",
      categoryId: "figures",
    });
    let s = await request("/state");
    assert.equal(s.items[0].data.platform, "PS5");
    assert.equal(s.items[0].purchase, 45);
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    );
    const form = new FormData();
    form.append("images", new Blob([png], { type: "image/png" }), "prueba.png");
    await request("/items/" + itemId + "/images", "POST", form);
    let ims = await request("/items/" + itemId + "/images");
    assert.equal(ims.length, 1);
    await request("/images/" + ims[0].id, "PUT", { note: "Vista frontal" });
    const bytes = await request("/images/" + ims[0].id);
    assert.deepEqual(Buffer.from(bytes), png);
    const replace = new FormData();
    replace.append("image", new Blob([png], { type: "image/png" }), "otra.png");
    await request("/images/" + ims[0].id + "/file", "PUT", replace);
    const copy = await request("/export");
    assert.equal(copy.images[0].note, "Vista frontal");
    const restored = await request("/restore", "POST", copy);
    const original = id;
    id = restored.id;
    s = await request("/state");
    assert.equal(s.items.length, 1);
    assert.equal(s.items[0].imageCount, 1);
    await request("/bulk", "POST", { ids: [itemId], action: "delete" });
    assert.equal((await request("/state")).items.length, 0);
    assert.equal((await request("/items/" + itemId + "/images")).length, 0);
    id = original;
    assert.equal((await request("/state")).items.length, 1);
    await request(
      "/categories",
      "PUT",
      { categories: cats.filter((c) => c.id !== "figures") },
      400,
    );
    assert.equal(
      (await request("/barcode/1234567890123")).source,
      "Tu colección",
    );
    const r = await fetch(base + "/api/items", {
      method: "POST",
      headers: {
        Origin: "https://example.com",
        "Content-Type": "application/json",
        "x-collection": id,
      },
      body: JSON.stringify(item),
    });
    assert.equal(r.status, 403);
    // A failed batch must not partially update earlier items.
    const before = (await request("/state")).items[0];
    await request(
      "/batch-edit",
      "POST",
      {
        items: [
          { ...before, market: 999 },
          { ...before, id: "missing" },
        ],
      },
      400,
    );
    assert.equal((await request("/state")).items[0].market, before.market);
    await request("/batch-edit", "POST", { items: [{ ...before, market: 0 }] });
    assert.equal((await request("/state")).items[0].market, 0);
    // Corrupt backups must not create abandoned collections.
    const totalCollections = (await request("/collections")).collections.length;
    await request(
      "/restore",
      "POST",
      { ...copy, items: [{ ...copy.items[0], categoryId: "missing" }] },
      400,
    );
    assert.equal(
      (await request("/collections")).collections.length,
      totalCollections,
    );
    const custom = [
      {
        id: "custom",
        name: "Mi categoría",
        icon: "◇",
        fields: [
          { id: "date", label: "Fecha", type: "date" },
          { id: "signed", label: "Firmado", type: "checkbox" },
          {
            id: "format",
            label: "Formato",
            type: "select",
            options: ["A", "B"],
          },
        ],
      },
    ];
    const fresh = await request("/collections", "POST", {
      name: "Desde cero",
      categories: custom,
    });
    id = fresh.id;
    assert.equal((await request("/state")).items.length, 0);
    assert.deepEqual((await request("/state")).categories, custom);
    await request("/settings", "PUT", {
      name: "Personalizada",
      accent: "#123456",
      theme: "light",
      fontSize: 20,
      logo: "",
      palette: { bg: "#ffffff", text: "#222222" },
      externalLookup: false,
    });
    assert.equal((await request("/state")).meta.palette.bg, "#ffffff");
    await request("/items", "POST", {
      title: "Dato propio",
      categoryId: "custom",
      market: null,
      purchase: 0,
      data: { signed: true, date: "2026-01-01", format: "B" },
    });
    assert.equal((await request("/state")).items[0].purchase, 0);
    assert.equal((await request("/barcode/9780140328721")).source, null);
  } finally {
    child.kill();
    await new Promise((r) => child.once("exit", r));
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Acceso con contraseña, origen y persistencia tras reiniciar", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tu-coleccion-auth-")),
    base = "http://127.0.0.1:31380";
  let child;
  const start = async () => {
    child = spawn(process.execPath, ["server.js", "--lan"], {
      cwd: join(import.meta.dirname, ".."),
      env: {
        ...process.env,
        PORT: "31380",
        DATA_DIR: dir,
        COLLECTION_PASSWORD: "test-only-password",
      },
      stdio: "pipe",
    });
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error("No arranca")), 15000);
      child.stdout.on("data", (d) => {
        if (d.toString().includes("tu-coleccion:")) {
          clearTimeout(timeout);
          resolve();
        }
      });
      child.on("error", reject);
    });
  };
  const stop = async () => {
    if (child?.exitCode == null) {
      const exited = new Promise((r) => child.once("exit", r));
      child.kill();
      await exited;
    }
  };
  try {
    await start();
    assert.equal((await fetch(base + "/api/collections")).status, 401);
    assert.equal(
      (
        await fetch(base + "/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "incorrecta" }),
        })
      ).status,
      401,
    );
    const login = await fetch(base + "/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "test-only-password" }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const cs = await (
        await fetch(base + "/api/collections", { headers: { cookie } })
      ).json(),
      id = cs.collections[0].id;
    const result = await fetch(base + "/api/items", {
      method: "POST",
      headers: {
        cookie,
        "x-collection": id,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: "Persistente",
        categoryId: "games",
        status: "owned",
        data: { platform: "Prueba" },
      }),
    });
    assert.equal(result.status, 200);
    await stop();
    await start();
    assert.equal(
      (await fetch(base + "/api/collections", { headers: { cookie } })).status,
      401,
    );
    const next = await fetch(base + "/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "test-only-password" }),
    });
    const nextCookie = next.headers.get("set-cookie").split(";")[0];
    const state = await (
      await fetch(base + "/api/state", {
        headers: { cookie: nextCookie, "x-collection": id },
      })
    ).json();
    assert.equal(state.items[0].title, "Persistente");
  } finally {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
