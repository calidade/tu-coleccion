const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const euro = (v) =>
  v == null
    ? "—"
    : new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 2,
      }).format(v);
const uid = () =>
  crypto.randomUUID?.() ||
  "f" + Date.now() + Math.random().toString(16).slice(2);
let state = { meta: {}, categories: [], items: [] },
  collections = [],
  presets = [],
  active = localStorage.getItem("atlas-collection"),
  category = "all",
  mode = "owned",
  view = localStorage.getItem("atlas-view") || "table",
  selected = new Set(),
  modalCleanup = null;
async function api(path, options = {}) {
  const headers = { "x-collection": active, ...options.headers };
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  const r = await fetch("/api" + path, { ...options, headers });
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401) login();
    throw Error(data.error || "No se pudo completar");
  }
  return data;
}
function toast(text) {
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("#toast").hidden = true), 4200);
}
function error(e) {
  toast(e.message || String(e));
}
function options(cs, value) {
  return cs
    .map(
      (c) =>
        `<option value="${esc(c.id)}" ${c.id === value ? "selected" : ""}>${esc(c.name || c.label)}</option>`,
    )
    .join("");
}
function imgUrl(id) {
  return `/api/images/${encodeURIComponent(id)}?collection=${encodeURIComponent(active)}`;
}
const cat = (id) => state.categories.find((c) => c.id === id);
function closeModal() {
  modalCleanup?.();
  modalCleanup = null;
  $("#modal").close();
}
function modal(title, html, kicker = "TU COLECCIÓN") {
  modalCleanup?.();
  modalCleanup = null;
  $("#modal-title").textContent = title;
  $("#modal-kicker").textContent = kicker;
  $("#modal-body").innerHTML = html;
  if (!$("#modal").open) $("#modal").showModal();
  $("#modal").scrollTop = 0;
}
$("#close-modal").onclick = closeModal;
$("#modal").addEventListener("cancel", () => {
  modalCleanup?.();
  modalCleanup = null;
});
function login() {
  modal(
    "Accede a tu colección",
    `<form id="login-form"><p class="hint">Usa la contraseña indicada en la ventana del servidor.</p><label class="field">Contraseña<input name="password" type="password" required autocomplete="current-password"></label><div class="form-actions"><button class="primary">Entrar</button></div><div id="form-error"></div></form>`,
  );
  $("#login-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("/login", {
        method: "POST",
        body: { password: e.target.password.value },
      });
      closeModal();
      await init();
    } catch (e) {
      $("#form-error").textContent = e.message;
    }
  };
}
async function init() {
  try {
    const r = await api("/collections");
    collections = r.collections;
    presets = r.presets;
    if (!collections.some((c) => c.id === active))
      active =
        collections.find((c) => c.name === "Colección Final Fantasy")?.id ||
        collections[0]?.id;
    $("#collection-switch").innerHTML = options(collections, active);
    if (active) {
      localStorage.setItem("atlas-collection", active);
      await load();
    } else wizard();
  } catch (e) {
    if (!$("#modal").open) error(e);
  }
}
async function load() {
  state = await api("/state");
  selected.clear();
  applyTheme();
  render();
}
function applyTheme() {
  const m = state.meta;
  document.documentElement.style.setProperty(
    "--accent",
    /^#[0-9a-f]{6}$/i.test(m.accent) ? m.accent : "#8b7cf8",
  );
  document.documentElement.style.fontSize =
    Math.min(24, Math.max(14, Number(m.fontSize) || 16)) + "px";
  document.body.classList.toggle("light", m.theme === "light");
  for (const key of [
    "bg",
    "panel",
    "panel2",
    "line",
    "text",
    "muted",
    "side",
  ]) {
    document.documentElement.style.removeProperty("--" + key);
    if (/^#[0-9a-f]{6}$/i.test(m.palette?.[key] || ""))
      document.documentElement.style.setProperty("--" + key, m.palette[key]);
  }
  $("#collection-name").textContent = m.name;
  document.title = m.name + " · tu-coleccion";
  $("#logo").innerHTML = /^data:image\/(png|jpeg|webp);base64,/.test(
    m.logo || "",
  )
    ? `<img alt="Logo de la colección" src="${esc(m.logo)}">`
    : "◈";
}
function navButton(id, name, icon, count, cls = "") {
  return `<button data-nav="${esc(id)}" class="${cls}"><span class="nav-icon">${esc(icon)}</span>${esc(name)}<span class="count">${count}</span></button>`;
}
function render() {
  const owned = state.items.filter((i) => i.status === "owned"),
    wish = state.items.filter((i) => i.status === "wish");
  $("#nav").innerHTML =
    navButton(
      "all",
      "Toda la colección",
      "◈",
      owned.length,
      mode === "owned" && category === "all" ? "active" : "",
    ) +
    state.categories
      .map((c) =>
        navButton(
          c.id,
          c.name,
          c.icon,
          owned.filter((i) => i.categoryId === c.id).length,
          mode === "owned" && category === c.id ? "active" : "",
        ),
      )
      .join("") +
    '<div class="divider"></div>' +
    navButton(
      "wish",
      "Por conseguir",
      "♡",
      wish.length,
      mode === "wish" ? "active" : "",
    );
  const total = owned.reduce((a, i) => a + (i.market || 0), 0),
    cost = owned.reduce((a, i) => a + (i.purchase || 0), 0),
    unvalued = owned.filter((i) => i.market == null).length;
  $("#stats").innerHTML = [
    [
      "Artículos en colección",
      owned.length,
      "En " + state.categories.length + " categorías",
      "◈",
    ],
    [
      "Valor de mercado",
      euro(total),
      unvalued ? unvalued + " sin valorar" : "Estimación de tus piezas",
      "◇",
    ],
    [
      "Precio de compra",
      euro(cost),
      owned.filter((i) => i.purchase != null).length +
        " artículos con precio registrado",
      "€",
    ],
    ["Por conseguir", wish.length, "Tu próxima gran incorporación", "♡"],
  ]
    .map(
      ([label, value, detail, icon]) =>
        `<div class="stat"><span class="stat-icon">${icon}</span><label>${label}</label><strong>${value}</strong><small>${detail}</small></div>`,
    )
    .join("");
  renderContent();
}
function visibleItems() {
  const q = $("#search")
    .value.toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  let is = state.items
    .filter(
      (i) =>
        i.status === mode &&
        (mode === "wish" || category === "all" || i.categoryId === category),
    )
    .filter(
      (i) =>
        !q ||
        [i.title, i.notes, i.barcode, ...Object.values(i.data)]
          .join(" ")
          .toLocaleLowerCase()
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "")
          .includes(q),
    );
  const sort = $("#sort").value;
  if (sort === "az") is.sort((a, b) => a.title.localeCompare(b.title, "es"));
  if (sort === "za") is.sort((a, b) => b.title.localeCompare(a.title, "es"));
  if (sort === "value") is.sort((a, b) => (b.market ?? -1) - (a.market ?? -1));
  if (sort === "recent") is.sort((a, b) => b.created.localeCompare(a.created));
  return is;
}
function renderContent() {
  const is = visibleItems(),
    c = cat(category);
  $("#view-title").textContent =
    mode === "wish"
      ? "Por conseguir"
      : view === "summary"
        ? "El valor de tu colección"
        : c?.name || "Toda la colección";
  $("#view-kicker").textContent =
    mode === "wish"
      ? "TUS PRÓXIMAS HISTORIAS"
      : view === "summary"
        ? "RESUMEN POR CATEGORÍA"
        : "TU INVENTARIO";
  $("#view-description").textContent =
    mode === "wish"
      ? "Guarda tus hallazgos y conviértelos en parte de tu colección."
      : "Cada pieza tiene una historia. Encuentra la tuya.";
  $("#result-count").textContent =
    is.length +
    " artículos" +
    (selected.size ? " · " + selected.size + " seleccionados" : "");
  $("#result-value").textContent =
    "Valor visible: " + euro(is.reduce((a, i) => a + (i.market || 0), 0));
  ["table", "grid", "summary"].forEach((v) =>
    $("#" + v + "-view").classList.toggle("active", view === v),
  );
  renderBulk();
  if (!is.length) {
    $("#content").innerHTML =
      `<div class="empty"><div class="big">${mode === "wish" ? "♡" : "◇"}</div><h3>${$("#search").value ? "No hay coincidencias" : "Una historia por empezar"}</h3><p>${$("#search").value ? "Prueba con otro título, personaje o plataforma." : "Añade tu primera pieza a este espacio."}</p><button class="primary" data-action="add">＋ Añadir artículo</button></div>`;
    return;
  }
  if (view === "summary") {
    const sum = is.reduce((a, i) => a + (i.market || 0), 0);
    $("#content").innerHTML =
      `<div class="table-wrap"><table><thead><tr><th>Categoría</th><th>Piezas</th><th>Sin valorar</th><th class="money">Valor de mercado</th><th>Distribución</th></tr></thead><tbody>${state.categories
        .map((c) => {
          const a = is.filter((i) => i.categoryId === c.id),
            v = a.reduce((s, i) => s + (i.market || 0), 0);
          return `<tr><td>${esc(c.icon)} ${esc(c.name)}</td><td>${a.length}</td><td>${a.filter((i) => i.market == null).length}</td><td class="money">${euro(v)}</td><td><div class="summary-bar"><div style="width:${sum ? (v / sum) * 100 : 0}%"></div></div></td></tr>`;
        })
        .join(
          "",
        )}<tr><td><b>Total visible</b></td><td>${is.length}</td><td>${is.filter((i) => i.market == null).length}</td><td class="money"><b>${euro(sum)}</b></td><td></td></tr></tbody></table></div>`;
    return;
  }
  if (view === "grid") {
    $("#content").innerHTML =
      '<div class="cards">' +
      is
        .map(
          (i) =>
            `<article class="card"><input class="card-select" type="checkbox" aria-label="Seleccionar ${esc(i.title)}" data-select="${i.id}" ${selected.has(i.id) ? "checked" : ""}><div class="cover">${i.coverId ? `<img src="${imgUrl(i.coverId)}" loading="lazy" alt="${esc(i.title)}">` : esc(cat(i.categoryId)?.icon || "◇")}</div><div class="card-body"><span class="badge">${esc(cat(i.categoryId)?.name)}</span><h3>${esc(i.title)}</h3><p class="muted">${esc(itemSummary(i))}</p><div class="row-actions"><b>${euro(i.market)}</b><button data-action="detail" data-id="${i.id}">${i.imageCount ? "▧ " + i.imageCount + " · " : ""}Ver ficha</button></div>${mode === "wish" ? `<button style="width:100%;margin-top:12px" data-action="acquire" data-id="${i.id}">✓ Ya lo tengo</button>` : ""}</div></article>`,
        )
        .join("") +
      "</div>";
    return;
  }
  const fieldList = mode === "owned" && c ? c.fields : null;
  $("#content").innerHTML =
    `<div class="table-wrap"><table><thead><tr><th><input id="select-all" type="checkbox" aria-label="Seleccionar todos los resultados" ${is.every((i) => selected.has(i.id)) ? "checked" : ""}></th><th>Artículo</th>${!fieldList ? "<th>Categoría</th><th>Plataforma / detalle</th>" : fieldList.map((f) => `<th>${esc(f.label)}</th>`).join("")}<th class="money">Valor mercado</th><th>Imágenes</th><th>Acciones</th></tr></thead><tbody>${is.map((i) => `<tr><td><input type="checkbox" data-select="${i.id}" aria-label="Seleccionar ${esc(i.title)}" ${selected.has(i.id) ? "checked" : ""}></td><td class="title-cell"><div class="item-title"><span class="item-thumb">${i.coverId ? `<img alt="" loading="lazy" src="${imgUrl(i.coverId)}">` : esc(cat(i.categoryId)?.icon || "◇")}</span><button data-action="detail" data-id="${i.id}">${esc(i.title)}</button></div></td>${!fieldList ? `<td><span class="badge">${esc(cat(i.categoryId)?.name)}</span></td><td class="muted">${esc(itemSummary(i))}</td>` : fieldList.map((f) => `<td class="muted">${esc(displayValue(i.data[f.id], f))}</td>`).join("")}<td class="money">${euro(i.market)}</td><td>${i.imageCount ? `<button data-action="images" data-id="${i.id}" title="Ver imágenes">▧ ${i.imageCount}</button>` : '<span class="muted">—</span>'}</td><td><div class="row-actions">${mode === "wish" ? `<button data-action="acquire" data-id="${i.id}" title="Ya lo tengo">✓ Conseguido</button>` : ""}<button data-action="edit" data-id="${i.id}" aria-label="Editar ${esc(i.title)}">Editar</button><button data-action="delete" data-id="${i.id}" title="Borrar" aria-label="Borrar ${esc(i.title)}">×</button></div></td></tr>`).join("")}</tbody></table></div>`;
}
function displayValue(v, f) {
  return v == null || v === ""
    ? "—"
    : f?.type === "checkbox"
      ? v
        ? "Sí"
        : "No"
      : v;
}
function itemSummary(item) {
  for (const field of cat(item.categoryId)?.fields || []) {
    const value = item.data[field.id];
    if (value !== "" && value != null) return displayValue(value, field);
  }
  return "—";
}
function renderBulk() {
  $("#bulk").hidden = !selected.size;
  $("#bulk").innerHTML =
    `<b>${selected.size} seleccionados</b><button data-bulk="edit">Modificar</button><select id="bulk-category" aria-label="Categoría de destino">${options(state.categories, category)}</select><button data-bulk="move">Mover</button><button data-bulk="status">${mode === "wish" ? "Pasar a colección" : "Pasar a deseados"}</button><button class="danger" data-bulk="delete">Borrar</button><button data-bulk="clear">Cancelar selección</button>`;
}
$("#nav").onclick = (e) => {
  const b = e.target.closest("[data-nav]");
  if (!b) return;
  mode = b.dataset.nav === "wish" ? "wish" : "owned";
  category = mode === "wish" ? "all" : b.dataset.nav;
  selected.clear();
  $("#search").value = "";
  render();
};
$("#collection-switch").onchange = async (e) => {
  active = e.target.value;
  localStorage.setItem("atlas-collection", active);
  category = "all";
  mode = "owned";
  $("#search").value = "";
  try {
    await load();
  } catch (e) {
    error(e);
  }
};
$("#search").oninput = () => {
  selected.clear();
  renderContent();
};
$("#sort").onchange = renderContent;
["table", "grid", "summary"].forEach(
  (v) =>
    ($("#" + v + "-view").onclick = () => {
      view = v;
      localStorage.setItem("atlas-view", v);
      renderContent();
    }),
);
$("#add").onclick = () => editItem();
$("#new-collection").onclick = () => wizard();
$("#schema").onclick = () => schemaEditor();
$("#settings").onclick = () => settings();
$("#scan").onclick = () => scanner();
$("#content").onchange = (e) => {
  if (e.target.id === "select-all") {
    for (const i of visibleItems())
      e.target.checked ? selected.add(i.id) : selected.delete(i.id);
  } else if (e.target.dataset.select) {
    e.target.checked
      ? selected.add(e.target.dataset.select)
      : selected.delete(e.target.dataset.select);
  }
  renderContent();
};
$("#content").onclick = async (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const i = state.items.find((i) => i.id === b.dataset.id);
  try {
    if (b.dataset.action === "add") editItem();
    if (b.dataset.action === "detail") await detail(i);
    if (b.dataset.action === "images") await gallery(i);
    if (b.dataset.action === "edit") editItem(i);
    if (b.dataset.action === "acquire") acquire(i);
    if (b.dataset.action === "delete") {
      if (confirm("¿Borrar «" + i.title + "» y todas sus imágenes?")) {
        await api("/bulk", {
          method: "POST",
          body: { ids: [i.id], action: "delete" },
        });
        await load();
        toast("Artículo eliminado");
      }
    }
  } catch (e) {
    error(e);
  }
};
$("#bulk").onclick = async (e) => {
  const action = e.target.dataset.bulk;
  if (!action) return;
  try {
    if (action === "clear") {
      selected.clear();
      renderContent();
      return;
    }
    if (action === "edit") {
      bulkEdit();
      return;
    }
    if (action === "status" && mode === "wish") {
      acquireQueue([...selected]);
      return;
    }
    if (
      action === "delete" &&
      !confirm(
        "¿Borrar los " +
          selected.size +
          " artículos seleccionados y sus imágenes?",
      )
    )
      return;
    await api("/bulk", {
      method: "POST",
      body: {
        ids: [...selected],
        action,
        categoryId: $("#bulk-category").value,
        status: mode === "owned" ? "wish" : "owned",
      },
    });
    await load();
    toast("Selección actualizada");
  } catch (e) {
    error(e);
  }
};
function fieldInput(f, value) {
  const id = "f-" + f.id,
    label = esc(f.label);
  if (f.type === "select") {
    const vals = [...(f.options || [])];
    if (value && !vals.includes(value)) vals.unshift(value);
    return `<label class="field" for="${esc(id)}">${label}<select id="${esc(id)}" data-field="${esc(f.id)}"><option value="">Sin especificar</option>${vals.map((v) => `<option ${v === value ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
  }
  if (f.type === "checkbox")
    return `<label class="field">${label}<input type="checkbox" data-field="${esc(f.id)}" ${value ? "checked" : ""}></label>`;
  return `<label class="field">${label}<input data-field="${esc(f.id)}" type="${esc(f.type)}" ${f.type === "number" ? 'step="any"' : ""} value="${esc(value)}"></label>`;
}
function baseFields(i = {}) {
  return `<label class="field full">Nombre del artículo<input name="title" required maxlength="1000" value="${esc(i.title)}" placeholder="¿Qué vas a guardar en tu colección?"></label><label class="field">Categoría<select name="categoryId" id="item-category">${options(state.categories, i.categoryId || category)}</select></label><label class="field">Estado<select name="status"><option value="owned" ${i.status !== "wish" ? "selected" : ""}>En mi colección</option><option value="wish" ${i.status === "wish" ? "selected" : ""}>Por conseguir</option></select></label><div id="dynamic-fields" class="form-grid field full"></div><label class="field">Valor de mercado (€)<input name="market" type="number" min="0" step="0.01" value="${esc(i.market)}" placeholder="Sin valorar"></label><label class="field">Precio de compra (€)<input name="purchase" type="number" min="0" step="0.01" value="${esc(i.purchase)}" placeholder="No registrado"></label><label class="field">Código EAN / UPC / ISBN<input name="barcode" value="${esc(i.barcode)}"></label><label class="field">Enlace del producto<input name="link" type="url" placeholder="https://…" value="${esc(i.link)}"></label><label class="field full">Notas<textarea name="notes" placeholder="Edición, dónde encontrarlo, detalles de esta pieza…">${esc(i.notes)}</textarea></label>`;
}
function bindDynamic(form, data) {
  const draw = () => {
    $("#dynamic-fields").innerHTML = (cat(form.categoryId.value)?.fields || [])
      .map((f) => fieldInput(f, data[f.id]))
      .join("");
  };
  form.categoryId.onchange = () => {
    for (const e of $$("#dynamic-fields [data-field]"))
      data[e.dataset.field] = e.type === "checkbox" ? e.checked : e.value;
    draw();
  };
  draw();
}
function readForm(form, data) {
  for (const e of $$("#dynamic-fields [data-field]"))
    data[e.dataset.field] = e.type === "checkbox" ? e.checked : e.value;
  return { ...Object.fromEntries(new FormData(form)), data };
}
function editItem(i, override = {}) {
  const draft = {
    status: mode,
    categoryId: cat(category)?.id || state.categories[0]?.id,
    ...i,
    ...override,
  };
  modal(
    i ? "Editar artículo" : "Una nueva pieza",
    `<form id="item-form"><div class="form-grid">${baseFields(draft)}<label class="field full">Imágenes (opcional)<input id="item-images" type="file" accept="image/png,image/jpeg,image/webp" multiple><span class="hint">Puedes añadir tantas como necesites. PNG, JPG o WebP; hasta 30 MB por imagen. Las notas se editan en la galería.</span></label></div><div id="form-error"></div><div class="form-actions"><button type="button" id="cancel-item">Cancelar</button><button class="primary">Guardar artículo</button></div></form>`,
    i ? "EDICIÓN DE LA FICHA" : "AMPLÍA TU COLECCIÓN",
  );
  const form = $("#item-form"),
    data = { ...draft.data };
  bindDynamic(form, data);
  $("#cancel-item").onclick = closeModal;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = form.querySelector("button.primary");
    button.disabled = true;
    let savedId;
    try {
      savedId = (
        await api(i ? "/items/" + i.id : "/items", {
          method: i ? "PUT" : "POST",
          body: readForm(form, data),
        })
      ).id;
      const files = $("#item-images").files;
      await uploadImages(savedId, files);
      closeModal();
      await load();
      toast("Artículo guardado");
    } catch (e) {
      if (savedId) {
        await load();
        closeModal();
        await gallery(state.items.find((x) => x.id === savedId));
        toast(
          "Artículo guardado; no se subieron todas las imágenes: " + e.message,
        );
      } else {
        $("#form-error").className = "error";
        $("#form-error").textContent = e.message;
        button.disabled = false;
      }
    }
  };
}
async function uploadImages(id, files) {
  for (const file of files) {
    const f = new FormData();
    f.append("images", file);
    await api("/items/" + id + "/images", { method: "POST", body: f });
  }
}
async function detail(i) {
  const c = cat(i.categoryId);
  modal(
    "Ficha de colección",
    `<span class="badge">${esc(c?.name)}</span><h2 class="detail-title" style="margin-top:12px">${esc(i.title)}</h2><span class="status-text">${i.status === "wish" ? "♡ Por conseguir" : "✓ En tu colección"}</span><dl class="details">${(c?.fields || []).map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(displayValue(i.data[f.id], f))}</dd></div>`).join("")}<div><dt>Valor de mercado</dt><dd>${euro(i.market)}</dd></div><div><dt>Precio de compra</dt><dd>${euro(i.purchase)}</dd></div><div><dt>Código de barras</dt><dd>${esc(i.barcode || "—")}</dd></div><div><dt>Origen</dt><dd>${esc(i.data.sourceSheet || "Registro manual")}${i.data.sourceRow ? " · fila " + i.data.sourceRow : ""}</dd></div></dl>${i.notes ? `<h3>Notas</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere" class="hint">${esc(i.notes)}</p>` : ""}${/^https?:\/\//i.test(i.link) ? `<a href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">Abrir enlace del producto</a>` : ""}<div class="form-actions"><button id="detail-gallery">▧ Imágenes (${i.imageCount})</button>${i.status === "wish" ? '<button id="detail-acquire">✓ Ya lo tengo</button>' : ""}<button class="primary" id="detail-edit">Editar ficha</button></div>`,
  );
  $("#detail-gallery").onclick = () => gallery(i).catch(error);
  $("#detail-edit").onclick = () => editItem(i);
  if ($("#detail-acquire")) $("#detail-acquire").onclick = () => acquire(i);
}
async function gallery(i) {
  const images = await api("/items/" + i.id + "/images");
  modal(
    "Imágenes de la pieza",
    `<h3>${esc(i.title)}</h3><p class="hint">Sin límite de cantidad. Cada imagen puede tener su propia nota. Pulsa una imagen para ampliarla.</p><label class="file-button">＋ Añadir imágenes<input id="gallery-upload" type="file" accept="image/png,image/jpeg,image/webp" multiple></label><div class="gallery">${images.map((im) => `<figure><img src="${imgUrl(im.id)}" alt="${esc(im.note)}" data-full="${im.id}"><textarea aria-label="Nota de la imagen" data-note="${im.id}">${esc(im.note)}</textarea><button data-save-note="${im.id}">Guardar nota</button> <button class="danger" data-delete-image="${im.id}">Borrar</button><label class="file-button" style="padding:6px;margin-top:8px">Sustituir imagen<input data-replace-image="${im.id}" type="file" accept="image/png,image/jpeg,image/webp"></label></figure>`).join("")}</div>${!images.length ? '<p class="hint">Todavía no hay imágenes de este artículo.</p>' : ""}<div class="form-actions"><button id="gallery-back">Volver a la ficha</button></div>`,
  );
  $("#gallery-back").onclick = () =>
    detail(state.items.find((x) => x.id === i.id));
  $("#gallery-upload").onchange = async (e) => {
    try {
      await uploadImages(i.id, e.target.files);
      await load();
      await gallery(state.items.find((x) => x.id === i.id));
      toast("Imágenes añadidas");
    } catch (e) {
      error(e);
    }
  };
  $("#modal-body").onclick = async (e) => {
    try {
      const t = e.target;
      if (t.dataset.saveNote) {
        const note = $$("[data-note]").find(
          (x) => x.dataset.note === t.dataset.saveNote,
        ).value;
        await api("/images/" + t.dataset.saveNote, {
          method: "PUT",
          body: { note },
        });
        toast("Nota guardada");
      }
      if (t.dataset.deleteImage && confirm("¿Eliminar esta imagen?")) {
        await api("/images/" + t.dataset.deleteImage, { method: "DELETE" });
        await load();
        await gallery(state.items.find((x) => x.id === i.id));
      }
      if (t.dataset.full) {
        const url = imgUrl(t.dataset.full),
          figure = t.closest("figure");
        modal(
          "Vista de imagen",
          `<img src="${url}" alt="${esc(figure.querySelector("textarea").value)}" style="width:100%;max-height:65vh;object-fit:contain"><p class="hint">${esc(figure.querySelector("textarea").value)}</p><div class="form-actions"><button id="image-back">Volver a imágenes</button></div>`,
        );
        $("#image-back").onclick = () => gallery(i);
      }
    } catch (e) {
      error(e);
    }
  };
  $$("[data-replace-image]").forEach(
    (input) =>
      (input.onchange = async () => {
        if (!input.files.length) return;
        try {
          const f = new FormData();
          f.append("image", input.files[0]);
          await api("/images/" + input.dataset.replaceImage + "/file", {
            method: "PUT",
            body: f,
          });
          await gallery(i);
          toast("Imagen sustituida");
        } catch (e) {
          error(e);
        }
      }),
  );
  modalCleanup = () => {
    $("#modal-body").onclick = null;
  };
}
function acquireQueue(ids) {
  const next = () => {
    const id = ids.shift();
    if (!id) {
      load()
        .then(() => toast("Artículos incorporados"))
        .catch(error);
      closeModal();
      return;
    }
    acquire(
      state.items.find((i) => i.id === id),
      next,
      ids.length + 1,
    );
  };
  next();
}
function acquire(i, done, remaining) {
  modal(
    "¡Una pieza más en tu colección!",
    `<div class="step-indicator"><span class="active"></span><span></span></div><p class="hint">${remaining ? "Quedan " + remaining + " artículos. " : ""}Confirma la categoría de «${esc(i.title)}». En el siguiente paso podrás completar sus datos y precio.</p><label class="field">Categoría de destino<select id="acquire-category">${options(state.categories, i.categoryId)}</select></label><div class="form-actions"><button id="acquire-next" class="primary">Siguiente</button></div>`,
    "DE DESEADO A CONSEGUIDO",
  );
  $("#acquire-next").onclick = () => {
    const categoryId = $("#acquire-category").value;
    modal(
      "Completa tu nueva incorporación",
      `<div class="step-indicator"><span class="active"></span><span class="active"></span></div><form id="acquire-form"><div class="form-grid">${baseFields({ ...i, categoryId, status: "owned" })}</div><div id="form-error"></div><div class="form-actions"><button type="button" id="acquire-back">Anterior</button><button class="primary">✓ Incorporar a la colección</button></div></form>`,
      "DE DESEADO A CONSEGUIDO",
    );
    const f = $("#acquire-form"),
      data = { ...i.data };
    f.status.closest("label").hidden = true;
    bindDynamic(f, data);
    $("#acquire-back").onclick = () => acquire(i, done, remaining);
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("/items/" + i.id, {
          method: "PUT",
          body: { ...readForm(f, data), status: "owned" },
        });
        await load();
        if (done) done();
        else {
          closeModal();
          toast("¡Ya forma parte de tu colección!");
        }
      } catch (e) {
        $("#form-error").className = "error";
        $("#form-error").textContent = e.message;
      }
    };
  };
}
function bulkEdit() {
  const items = state.items.filter((i) => selected.has(i.id)),
    same = items.every((i) => i.categoryId === items[0].categoryId),
    fields = same ? cat(items[0].categoryId).fields : [];
  modal(
    "Modificar " + items.length + " artículos",
    `<p class="hint">Marca los campos que quieres aplicar a toda la selección. Los demás conservarán su valor.</p><form id="bulk-form"><div class="form-grid">${[{ id: "market", label: "Valor de mercado (€)", type: "number" }, { id: "purchase", label: "Precio de compra (€)", type: "number" }, ...fields].map((f) => `<div><label class="hint"><input type="checkbox" data-enable="${f.id}"> Aplicar este campo</label>${fieldInput(f, "")}</div>`).join("")}</div><div class="form-actions"><button class="primary">Guardar selección</button></div></form>`,
  );
  $("#bulk-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const changes = $$("[data-enable]:checked").map((x) => x.dataset.enable);
      if (!changes.length) return toast("Selecciona al menos un campo");
      const updates = [];
      for (const i of items) {
        const d = { ...i, data: { ...i.data } };
        for (const id of changes) {
          const input = $$("[data-field]").find((x) => x.dataset.field === id),
            v = input.type === "checkbox" ? input.checked : input.value;
          if (["market", "purchase"].includes(id)) d[id] = v;
          else d.data[id] = v;
        }
        updates.push(d);
      }
      await api("/batch-edit", { method: "POST", body: { items: updates } });
      await load();
      closeModal();
      toast("Artículos modificados");
    } catch (e) {
      error(e);
    }
  };
}
function schemaMarkup(categories) {
  return categories
    .map(
      (c, ci) =>
        `<section class="schema-cat" data-ci="${ci}"><div class="schema-head"><input data-cat-name="${ci}" value="${esc(c.name)}" placeholder="Nombre de categoría" aria-label="Nombre de categoría"><button type="button" data-add-field="${ci}">＋ Campo</button><button type="button" class="danger" data-remove-cat="${ci}" aria-label="Borrar categoría">×</button></div>${c.fields.map((f, fi) => `<div class="schema-field" data-fi="${fi}"><input data-field-label value="${esc(f.label)}" placeholder="Nombre del campo" aria-label="Nombre del campo"><select data-field-type aria-label="Tipo de campo">${["text", "number", "date", "select", "checkbox", "url"].map((t, j) => `<option value="${t}" ${t === f.type ? "selected" : ""}>${["Texto", "Número", "Fecha", "Lista", "Casilla", "Enlace"][j]}</option>`).join("")}</select><input class="options" data-field-options value="${esc((f.options || []).join(", "))}" placeholder="Opciones separadas por comas" aria-label="Opciones para campos de lista" ${f.type !== "select" ? "hidden" : ""}><button type="button" data-remove-field="${ci}:${fi}" class="danger" aria-label="Borrar campo">×</button></div>`).join("")}</section>`,
    )
    .join("");
}
function readSchema(cs) {
  $$("[data-ci]").forEach((el) => {
    const c = cs[Number(el.dataset.ci)];
    c.name = el.querySelector("[data-cat-name]").value;
    el.querySelectorAll("[data-fi]").forEach((row) => {
      const f = c.fields[Number(row.dataset.fi)];
      f.label = row.querySelector("[data-field-label]").value;
      f.type = row.querySelector("[data-field-type]").value;
      f.options = row
        .querySelector("[data-field-options]")
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    });
  });
}
function bindSchema(cs, redraw) {
  $("#schema-container").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    readSchema(cs);
    if (b.dataset.addField !== undefined)
      cs[+b.dataset.addField].fields.push({
        id: uid(),
        label: "Nuevo campo",
        type: "text",
        options: [],
      });
    if (b.dataset.removeCat !== undefined) {
      const c = cs[+b.dataset.removeCat];
      if (state.items.some((i) => i.categoryId === c.id) && $("#schema-save"))
        return toast(
          "Mueve sus artículos a otra categoría antes de eliminarla.",
        );
      if (!confirm("¿Eliminar esta categoría de la configuración?")) return;
      cs.splice(+b.dataset.removeCat, 1);
    }
    if (b.dataset.removeField) {
      if (
        !confirm(
          "¿Ocultar este campo? Sus datos existentes se conservarán en la base de datos.",
        )
      )
        return;
      const [ci, fi] = b.dataset.removeField.split(":").map(Number);
      cs[ci].fields.splice(fi, 1);
    }
    redraw();
  };
  $("#schema-container").onchange = (e) => {
    if (e.target.matches("[data-field-type]")) {
      readSchema(cs);
      redraw();
    }
  };
}
function schemaEditor() {
  const cs = structuredClone(state.categories);
  const draw = () => {
    modal(
      "Categorías y campos",
      `<p class="hint">Define qué información corresponde a cada tipo de artículo. Nombre, valoración, compra, notas, enlace e imágenes están disponibles en todas las categorías. Las figuras y los pósteres no tienen idioma por defecto.</p><div id="schema-container">${schemaMarkup(cs)}</div><button id="schema-add">＋ Añadir categoría</button><div class="form-actions"><button id="schema-save" class="primary">Guardar configuración</button></div>`,
    );
    bindSchema(cs, draw);
    $("#schema-add").onclick = () => {
      readSchema(cs);
      cs.push({ id: uid(), name: "Nueva categoría", icon: "◇", fields: [] });
      draw();
    };
    $("#schema-save").onclick = async () => {
      readSchema(cs);
      try {
        await api("/categories", { method: "PUT", body: { categories: cs } });
        if (!cs.some((c) => c.id === category)) category = "all";
        await load();
        closeModal();
        toast("Categorías actualizadas");
      } catch (e) {
        error(e);
      }
    };
  };
  draw();
}
function wizard() {
  let step = 0,
    name = "",
    cs = structuredClone(presets),
    template = "ff";
  const draw = () => {
    modal(
      "Crea un espacio para tu colección",
      `<div class="step-indicator">${[0, 1, 2].map((n) => `<span class="${n <= step ? "active" : ""}"></span>`).join("")}</div>${step === 0 ? `<p class="hint">Una nueva base de datos SQLite independiente. Tus otras colecciones seguirán disponibles.</p><label class="field">Nombre de la colección<input id="wizard-name" value="${esc(name)}" placeholder="Mi colección de…" required></label><label class="field" style="margin-top:18px">Punto de partida<select id="wizard-template"><option value="ff" ${template === "ff" ? "selected" : ""}>Categorías de esta colección de Final Fantasy</option><option value="blank" ${template === "blank" ? "selected" : ""}>Empezar desde cero</option></select></label>` : step === 1 ? `<p class="hint">Elige tus categorías y los campos de cada una. Puedes cambiarlos más adelante.</p><div id="schema-container">${schemaMarkup(cs)}</div><button id="wizard-add">＋ Añadir categoría</button>` : `<h3>${esc(name)}</h3><p class="hint">Se creará una base de datos vacía con ${cs.length} categorías:</p>${cs.map((c) => `<p><span class="badge">${esc(c.name)}</span> <span class="hint">${c.fields.map((f) => esc(f.label)).join(" · ") || "Solo campos comunes"}</span></p>`).join("")}<p class="hint">Después podrás personalizar el logo, los colores y el tamaño de letra en Configuración.</p>`}<div class="form-actions">${step ? '<button id="wizard-back">Anterior</button>' : ""}<button class="primary" id="wizard-next">${step === 2 ? "Crear colección" : "Siguiente"}</button></div>`,
      "ASISTENTE · PASO " + (step + 1) + " DE 3",
    );
    if (step === 1) {
      bindSchema(cs, draw);
      $("#wizard-add").onclick = () => {
        readSchema(cs);
        cs.push({ id: uid(), name: "Nueva categoría", icon: "◇", fields: [] });
        draw();
      };
    }
    if ($("#wizard-back"))
      $("#wizard-back").onclick = () => {
        if (step === 1) readSchema(cs);
        step--;
        draw();
      };
    $("#wizard-next").onclick = async () => {
      if (step === 0) {
        name = $("#wizard-name").value.trim();
        if (!name) return toast("Escribe un nombre");
        const t = $("#wizard-template").value;
        if (t !== template) {
          template = t;
          cs =
            t === "blank"
              ? [{ id: uid(), name: "Mi categoría", icon: "◇", fields: [] }]
              : structuredClone(presets);
        }
        step++;
        draw();
      } else if (step === 1) {
        readSchema(cs);
        if (
          !cs.length ||
          cs.some(
            (c) => !c.name.trim() || c.fields.some((f) => !f.label.trim()),
          )
        )
          return toast("Completa los nombres de categorías y campos");
        step++;
        draw();
      } else {
        try {
          active = (
            await api("/collections", {
              method: "POST",
              body: { name, categories: cs },
            })
          ).id;
          localStorage.setItem("atlas-collection", active);
          category = "all";
          mode = "owned";
          closeModal();
          await init();
          toast("Tu colección ya está preparada");
        } catch (e) {
          error(e);
        }
      }
    };
  };
  draw();
}
function fileData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function settings() {
  const m = { ...state.meta };
  modal(
    "Hazla tuya",
    `<div class="tabs"><button class="active" id="appearance-tab">Apariencia</button><button id="backup-tab">Datos y copias</button></div><div id="settings-panel"></div>`,
  );
  const draw = () => {
    $("#settings-panel").innerHTML =
      `<form id="settings-form"><div class="form-grid"><label class="field full">Nombre visible<input name="name" value="${esc(m.name)}" required></label><label class="field">Color de acento<input type="color" name="accent" value="${esc(m.accent)}"></label><label class="field">Tema<select name="theme"><option value="dark" ${m.theme === "dark" ? "selected" : ""}>Noche</option><option value="light" ${m.theme === "light" ? "selected" : ""}>Día</option></select></label><label class="field">Tamaño de fuente<select name="fontSize">${[14, 16, 18, 20, 22, 24].map((v) => `<option value="${v}" ${Number(m.fontSize) === v ? "selected" : ""}>${v} px</option>`).join("")}</select></label><label class="field">Logo de la colección<input id="logo-file" type="file" accept="image/png,image/jpeg,image/webp"></label><details class="field full"><summary>Colores personalizados</summary><label class="hint"><input id="custom-palette" type="checkbox" ${Object.keys(m.palette || {}).length ? "checked" : ""}> Usar mi propia paleta</label><div class="palette-grid">${Object.entries(
        m.theme === "light"
          ? {
              bg: "#f4f6fb",
              panel: "#ffffff",
              panel2: "#f0f2f8",
              line: "#dce1ec",
              text: "#22263a",
              muted: "#616a80",
              side: "#ffffff",
            }
          : {
              bg: "#10121b",
              panel: "#181b27",
              panel2: "#202432",
              line: "#2c3041",
              text: "#eef0f8",
              muted: "#a3aabd",
              side: "#141620",
            },
      )
        .map(
          ([k, v]) =>
            `<label class="field">${{ bg: "Fondo", panel: "Paneles", panel2: "Superficies", line: "Bordes", text: "Texto", muted: "Texto secundario", side: "Barra lateral" }[k]}<input type="color" data-color="${k}" value="${esc(m.palette?.[k] || v)}"></label>`,
        )
        .join(
          "",
        )}</div></details><label class="field full"><span><input id="remove-logo" type="checkbox"> Quitar el logo actual</span></label><label class="field full"><span><input name="externalLookup" type="checkbox" ${m.externalLookup ? "checked" : ""}> Buscar códigos en catálogos externos</span><span class="hint">Al buscar un código que no esté en tu colección, se enviará a Open Library (libros) y UPCitemdb (otros productos). La disponibilidad y los límites dependen del proveedor. Revisa los datos antes de guardar.</span></label></div><div class="form-actions"><button class="primary">Guardar preferencias</button></div></form>`;
    $("#settings-form").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const f = e.target,
          v = Object.fromEntries(new FormData(f));
        let logo = m.logo;
        if ($("#remove-logo").checked) logo = "";
        if ($("#logo-file").files.length) {
          const file = $("#logo-file").files[0];
          if (file.size > 5 * 1024 * 1024)
            throw Error("El logo debe ocupar menos de 5 MB");
          logo = await fileData(file);
        }
        await api("/settings", {
          method: "PUT",
          body: {
            ...v,
            fontSize: Number(v.fontSize),
            logo,
            externalLookup: f.externalLookup.checked,
            palette: $("#custom-palette").checked
              ? Object.fromEntries(
                  $("[data-color]").map((e) => [e.dataset.color, e.value]),
                )
              : {},
          },
        });
        await init();
        closeModal();
        toast("Preferencias guardadas");
      } catch (e) {
        error(e);
      }
    };
  };
  $("#appearance-tab").onclick = () => {
    $("#appearance-tab").classList.add("active");
    $("#backup-tab").classList.remove("active");
    draw();
  };
  $("#backup-tab").onclick = () => {
    $("#appearance-tab").classList.remove("active");
    $("#backup-tab").classList.add("active");
    $("#settings-panel").innerHTML =
      `<h3>Una copia completa, siempre contigo</h3><p class="hint">El archivo JSON incluye categorías, campos, artículos e imágenes de esta colección. Restaurarlo crea otra base de datos sin sobrescribir la actual.</p><button id="backup-download" class="primary">Descargar copia completa</button><label class="file-button" style="margin-top:20px">Restaurar una copia JSON<input id="backup-restore" type="file" accept="application/json,.json"></label>${m.importReport ? `<h3 style="margin-top:25px">Importación del Excel</h3><p class="hint">${esc(m.importSource)}</p><div class="table-wrap"><table><thead><tr><th>Hoja</th><th>Artículos</th><th>Valor</th></tr></thead><tbody>${m.importReport.map((r) => `<tr><td>${esc(r.sheet)}</td><td>${r.count}</td><td>${euro(r.total)}</td></tr>`).join("")}</tbody></table></div><p class="hint">Se conservan los duplicados y los valores vacíos. Los importes son valores de mercado, no precios de compra.</p>` : ""}`;
    $("#backup-download").onclick = async () => {
      try {
        const b = await api("/export");
        download(
          JSON.stringify(b, null, 2),
          "coleccion-backup.json",
          "application/json",
        );
      } catch (e) {
        error(e);
      }
    };
    $("#backup-restore").onchange = async (e) => {
      try {
        const file = e.target.files[0];
        if (!file) return;
        const b = JSON.parse(await file.text());
        active = (await api("/restore", { method: "POST", body: b })).id;
        localStorage.setItem("atlas-collection", active);
        await init();
        closeModal();
        toast("Copia restaurada en una nueva colección");
      } catch (e) {
        error(e);
      }
    };
  };
  draw();
}
function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
$("#export-csv").onclick = () => {
  const items = visibleItems(),
    fields = [
      ...new Map(
        state.categories.flatMap((c) => c.fields).map((f) => [f.id, f]),
      ).values(),
    ],
    rows = [
      [
        "Artículo",
        "Categoría",
        "Estado",
        "Valor de mercado",
        "Precio de compra",
        "Código",
        "Enlace",
        "Notas",
        ...fields.map((f) => f.label),
      ],
      ...items.map((i) => [
        i.title,
        cat(i.categoryId)?.name,
        i.status === "owned" ? "En colección" : "Por conseguir",
        i.market,
        i.purchase,
        i.barcode,
        i.link,
        i.notes,
        ...fields.map((f) => i.data[f.id]),
      ]),
    ];
  const cell = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  download(
    "\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n"),
    "coleccion.csv",
    "text/csv;charset=utf-8",
  );
};
function scanner() {
  let controls = null,
    reader = null,
    scanBusy = false;
  modal(
    "Encuentra tu próxima pieza",
    `<p class="hint">Escanea un EAN, UPC o ISBN, sube una foto del código o escríbelo. Se buscará primero en tu colección.</p><div class="form-grid"><label class="field full">Código de barras<input id="barcode-input" inputmode="numeric" placeholder="Ej. 978…"></label><button id="barcode-find" class="primary">Buscar código</button><button id="camera-start">Activar cámara</button><label class="file-button field full">Leer código desde una foto<input id="barcode-photo" type="file" accept="image/*" capture="environment"></label><video id="barcode-video" class="scan-video field full" hidden muted playsinline></video></div><div id="scan-result"></div><p class="hint">La cámara en directo necesita HTTPS o localhost. En el móvil puedes usar «Leer código desde una foto» aunque accedas por red local.</p>`,
    "ESCÁNER DE COLECCIÓN",
  );
  const stop = () => {
    controls?.stop();
    controls = null;
    const video = $("#barcode-video");
    if (video?.srcObject) video.srcObject.getTracks().forEach((t) => t.stop());
  };
  modalCleanup = stop;
  const lookup = async () => {
    if (scanBusy) return;
    const code = $("#barcode-input").value.trim();
    if (!code) return toast("Introduce o escanea un código");
    scanBusy = true;
    $("#scan-result").innerHTML =
      '<p class="hint">Consultando el catálogo…</p>';
    try {
      const r = await api("/barcode/" + encodeURIComponent(code));
      $("#scan-result").innerHTML = r.item
        ? `<div class="schema-cat"><span class="badge">${esc(r.source)}</span><h3 style="margin:12px 0">${esc(r.item.title)}</h3><p class="hint">Comprueba la edición, plataforma e idioma antes de guardar.${r.item.id ? " Este código ya existe en tu colección." : ""}</p>${r.item.id ? '<button id="scan-open">Ver artículo existente</button> ' : ""}<button class="primary" id="scan-use">${r.item.id ? "Añadir otro ejemplar" : "Usar estos datos"}</button></div>`
        : `<p class="hint">${esc(r.message)}</p><button id="scan-manual">Crear ficha manual</button>`;
      if ($("#scan-use"))
        $("#scan-use").onclick = () => {
          stop();
          const { id, created, imageCount, coverId, ...draft } = r.item;
          editItem(null, {
            ...draft,
            status: mode,
            categoryId:
              cat(category)?.id || draft.categoryId || state.categories[0].id,
            barcode: code,
          });
        };
      if ($("#scan-open"))
        $("#scan-open").onclick = () => {
          stop();
          detail(r.item);
        };
      if ($("#scan-manual"))
        $("#scan-manual").onclick = () => {
          stop();
          editItem(null, { barcode: code });
        };
    } catch (e) {
      $("#scan-result").innerHTML = `<p class="error">${esc(e.message)}</p>`;
    } finally {
      scanBusy = false;
    }
  };
  $("#barcode-find").onclick = lookup;
  $("#barcode-input").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      lookup();
    }
  };
  $("#camera-start").onclick = async () => {
    try {
      if (!window.isSecureContext)
        throw Error(
          "Para la cámara en directo abre la aplicación mediante HTTPS. Puedes leer una foto del código ahora.",
        );
      if (!window.ZXingBrowser) throw Error("El lector no está disponible");
      stop();
      reader = new ZXingBrowser.BrowserMultiFormatReader();
      $("#barcode-video").hidden = false;
      controls = await reader.decodeFromVideoDevice(
        undefined,
        $("#barcode-video"),
        (result) => {
          if (result) {
            $("#barcode-input").value = result.getText();
            stop();
            lookup();
          }
        },
      );
    } catch (e) {
      error(e);
    }
  };
  $("#barcode-photo").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      reader = new ZXingBrowser.BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(url);
      $("#barcode-input").value = result.getText();
      await lookup();
    } catch (e) {
      toast(
        "No se pudo leer el código. Prueba con una foto más nítida o escríbelo.",
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  };
}
init();
