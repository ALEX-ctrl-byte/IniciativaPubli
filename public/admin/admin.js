const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
let C, cambios = false, temporizador;

const avisar = t => { $("#aviso").textContent = t; clearTimeout(temporizador); temporizador = setTimeout(() => ($("#aviso").textContent = ""), 4000); };
const marcar = (si = true) => { cambios = si; $("#estado").textContent = si ? "Hay cambios sin guardar" : "Todo guardado"; };
const pedir = async (url, method = "GET", body) => {
  const r = await fetch(url, { method, body, headers: { "X-Panel": "1" } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && url !== "/api/login") { mostrarLogin(); }
    throw new Error(d.error || "No se pudo completar");
  }
  return d;
};

/* Reduce la imagen antes de subirla, para que la página cargue rápido */
async function subir(archivo) {
  const bmp = await createImageBitmap(archivo);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const lienzo = el("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  lienzo.getContext("2d").drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise(ok => lienzo.toBlob(ok, "image/webp", 0.86));
  return (await pedir("/api/imagen", "POST", blob)).ruta;
}
const selector = (rotulo, varios, alSubir) => {
  const input = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp", multiple: varios });
  input.onchange = async () => {
    try {
      avisar("Subiendo imagen…");
      for (const f of input.files) alSubir(await subir(f));
      marcar(); pintar(); avisar("Imagen lista. Pulsa Guardar cambios");
    } catch (e) { avisar(e.message || "No se pudo leer la imagen"); }
  };
  return el("label", { className: "subir" }, rotulo, input);
};
const foto = (ruta, alQuitar) => {
  const f = el("div", { className: "foto" }, el("img", { src: "/" + ruta, alt: "" }));
  if (alQuitar) f.append(el("button", { type: "button", textContent: "Quitar", onclick: () => { alQuitar(); marcar(); pintar(); } }));
  return f;
};
const campo = (rotulo, obj, clave, tipo = "input") => {
  const c = el(tipo, { value: obj[clave] || "" });
  if (tipo === "textarea") c.rows = 3;
  c.oninput = () => { obj[clave] = c.value; marcar(); };
  return el("label", {}, rotulo, c);
};
const lineas = (rotulo, obj, clave, separador) => {
  const c = el("textarea", { rows: 4, value: obj[clave].join(separador) });
  c.oninput = () => { obj[clave] = c.value.split(separador).map(t => t.trim()).filter(Boolean); marcar(); };
  return el("label", {}, rotulo, c);
};
const coleccion = (arr, nuevo, dibujar, rotulo, max) => {
  const items = arr.map((x, i) => el("div", { className: "item" }, ...dibujar(x), el("button", {
    type: "button", className: "quitar", textContent: "Eliminar",
    onclick: () => { if (confirm("¿Eliminar este elemento?")) { arr.splice(i, 1); marcar(); pintar(); } }
  })));
  const agregar = el("button", { type: "button", textContent: "+ " + rotulo, onclick: () => { arr.push(nuevo()); marcar(); pintar(); } });
  agregar.hidden = arr.length >= max;
  return [...items, agregar];
};

function pintar() {
  const abiertas = [...document.querySelectorAll("details")].map(d => d.open);
  const seccion = (titulo, ...hijos) => el("details", {}, el("summary", {}, el("h2", { textContent: titulo })), el("div", { className: "cuerpo" }, ...hijos));
  const principal = (rotulo, clave) => el("div", { className: "item" }, el("strong", { textContent: rotulo }),
    el("div", { className: "fotos" }, foto(C.imagenes[clave]), selector("Cambiar imagen", false, r => (C.imagenes[clave] = r))));
  const iconos = { marca: "Pluma", megafono: "Megáfono", editorial: "Documento", caja: "Caja", redes: "Mensaje", impresora: "Impresora" };

  $("#secciones").replaceChildren(
    seccion("Datos de contacto",
      campo("WhatsApp (con código de país, ej. 591…)", C, "whatsapp"),
      campo("Mensaje inicial de WhatsApp", C, "mensajeWhatsapp", "textarea"),
      campo("Correo", C, "correo"), campo("Ciudad", C, "ciudad"), campo("Enlace del mapa (https://…)", C, "mapa")),
    seccion("Redes sociales", ...["facebook", "instagram", "tiktok", "youtube"].map(k => campo(`${k[0].toUpperCase()}${k.slice(1)} (https://…)`, C.redes, k))),
    seccion("Imagen principal y logos", principal("Imagen principal", "hero"), principal("Logo de arriba", "logo"), principal("Logo del pie (sobre azul)", "logoPie")),
    seccion("Nosotros", lineas("Párrafos (separados por una línea en blanco)", C, "nosotros", "\n\n")),
    seccion("Servicios", ...coleccion(C.servicios, () => ({ icono: "marca", titulo: "Nuevo servicio", texto: "", incluye: [] }), s => {
      const sel = el("select", {}, ...Object.entries(iconos).map(([v, t]) => new Option(t, v)));
      sel.value = s.icono;
      sel.onchange = () => { s.icono = sel.value; marcar(); };
      return [campo("Nombre", s, "titulo"), el("label", {}, "Icono", sel), campo("Descripción", s, "texto", "textarea"), lineas("Incluye (uno por línea)", s, "incluye", "\n")];
    }, "Agregar servicio", 12)),
    seccion("Trabajos / portafolio", ...coleccion(C.trabajos, () => ({ titulo: "Nuevo trabajo", texto: "", imagenes: [] }), t => [
      campo("Título", t, "titulo"), campo("Descripción", t, "texto", "textarea"),
      el("strong", { textContent: "Imágenes (la primera es la portada)" }),
      el("div", { className: "fotos" }, ...t.imagenes.map((r, i) => foto(r, () => t.imagenes.splice(i, 1))), selector("+ Subir imágenes", true, r => t.imagenes.push(r)))
    ], "Agregar trabajo", 60)),
    seccion("Clientes", ...coleccion(C.clientes, () => ({ nombre: "Nuevo cliente", logo: "" }), c => [
      campo("Nombre", c, "nombre"),
      el("div", { className: "fotos" }, ...(c.logo ? [foto(c.logo, () => (c.logo = ""))] : []), selector("Subir logo", false, r => (c.logo = r)))
    ], "Agregar cliente", 40))
  );
  document.querySelectorAll("details").forEach((d, i) => (d.open = !!abiertas[i]));
}

function mostrarLogin() { $("#panel").hidden = true; $("#login").hidden = false; }
async function cargar() {
  const d = await pedir("/api/contenido");
  // Si la sesión venció con cambios pendientes, se conservan
  if (!cambios) { C = d.contenido; marcar(false); }
  $("#alerta").hidden = !d.sinDisco;
  $("#login").hidden = true; $("#panel").hidden = false;
  pintar();
}
$("#login").onsubmit = async e => {
  e.preventDefault();
  try { await pedir("/api/login", "POST", JSON.stringify({ clave: $("#clave").value })); $("#clave").value = ""; await cargar(); }
  catch (err) { avisar(err.message); }
};
$("#guardar").onclick = async () => {
  try {
    C = (await pedir("/api/contenido", "PUT", JSON.stringify(C))).contenido;
    marcar(false); pintar(); avisar("Guardado. Recarga la página para verlo");
  } catch (e) { avisar(e.message); }
};
$("#salir").onclick = async () => {
  if (cambios && !confirm("Hay cambios sin guardar. ¿Salir?")) return;
  await pedir("/api/logout", "POST").catch(() => {});
  cambios = false; mostrarLogin();
};
addEventListener("beforeunload", e => { if (cambios) e.preventDefault(); });
cargar().catch(mostrarLogin);
