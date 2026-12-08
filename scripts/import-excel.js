import readWorkbook from "read-excel-file/node";
import {
  database,
  createCollection,
  presets,
  writeItem,
  setMeta,
  transaction,
  discardNewDatabase,
} from "../db.js";
const file = process.argv[2];
if (!file) throw Error("Uso: node scripts/import-excel.js archivo.xlsx");
const w = await readWorkbook(file);
const id = createCollection("Colección Final Fantasy", presets),
  db = database(id),
  report = [];
try {
  transaction(db, () => {
    for (const worksheet of w) {
      const sheet = worksheet.sheet;
      if (sheet === "Valor total" || sheet === "Panel colección") continue;
      const rows = worksheet.data;
      const valueColumn = rows[0].findIndex(
        (x) =>
          String(x).toLowerCase().includes("valor") &&
          String(x).toLowerCase().includes("mercado"),
      );
      let count = 0,
        total = 0;
      for (let n = 1; n < rows.length; n++) {
        const r = rows[n];
        let categoryId,
          title,
          market = r[valueColumn],
          data = {},
          status = "owned";
        if (sheet.startsWith("Juegos")) {
          if (!r[0]) continue;
          categoryId = String(r[1]).toLowerCase().includes("musica")
            ? "music"
            : /DVD|BluRay|VHS/.test(r[1] || "") ||
                /Advent Children UMD/.test(r[0])
              ? "movies"
              : "games";
          title = r[0];
          data = { platform: r[1] || "", language: r[2] || "" };
        } else if (sheet.startsWith("Guias")) {
          if (!r[0] && !r[1]) continue;
          categoryId = r[0] ? "guides" : "books";
          title = r[0] || r[1];
          data = { language: r[2] || "" };
        } else if (sheet.startsWith("Figuras")) {
          if (!r[0] && !r[1]) continue;
          categoryId = "figures";
          title = r[1] ? `${r[0]} · ${r[1]}` : r[0];
          data = {
            game: r[0] || "",
            character: r[1] || "",
            material: r[2] || "",
          };
        } else if (sheet === "Posters") {
          if (!r[0]) continue;
          categoryId = "posters";
          title = `${r[0]} · ${r[1] || "Póster"}`;
          data = { game: r[0], character: r[1] || "" };
        } else if (sheet === "Cartas") {
          if (!r[0]) continue;
          categoryId = "cards";
          title = r[0];
          data = { language: r[1] || "" };
        } else if (sheet.startsWith("Que me falta")) {
          if (!r[0]) continue;
          categoryId = /DVD|VHS|UMD/.test(r[1] || "") ? "movies" : "games";
          title = r[0];
          status = "wish";
          data = { platform: r[1] || "" };
          market = null;
        } else continue;
        writeItem(db, {
          title: String(title).trim(),
          categoryId,
          status,
          market,
          data: { ...data, sourceSheet: sheet, sourceRow: n + 1 },
          notes: "",
        });
        count++;
        total += Number(market) || 0;
      }
      report.push({ sheet, count, total });
    }
    setMeta(db, {
      importSource: file.split(/[\\/]/).pop(),
      importReport: report,
      importedAt: new Date().toISOString(),
    });
  });
} catch (error) {
  discardNewDatabase(id);
  throw error;
}
console.log(
  JSON.stringify(
    {
      id,
      report,
      total: report
        .filter((r) => !r.sheet.startsWith("Que"))
        .reduce((a, r) => a + r.total, 0),
    },
    null,
    2,
  ),
);
