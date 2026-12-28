const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos); return n; };
let C, cambios = false, temporizador;

const avisar = (t, fijo) => { $("#aviso").textContent = t; clearTimeout(temporizador); if (!fijo) temporizador = setTimeout(() => ($("#aviso").textContent = ""), 5000); };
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
async function subir(archivo, maximo = 1600) {
  const bmp = await createImageBitmap(archivo);
  const k = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
  const lienzo = el("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  lienzo.getContext("2d").drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise(ok => lienzo.toBlob(ok, "image/webp", 0.86));
  return (await pedir("/api/imagen", "POST", blob)).ruta;
}
/* Video: XMLHttpRequest permite mostrar el porcentaje */
const subirVideo = archivo => new Promise((ok, mal) => {
  if (archivo.size > 80 * 1024 * 1024) return mal(new Error("El video supera 80 MB. Súbelo a YouTube y pega el enlace"));
  const x = new XMLHttpRequest();
  x.open("POST", "/api/video");
  x.setRequestHeader("X-Panel", "1");
  x.upload.onprogress = e => avisar(`Subiendo video… ${Math.round((e.loaded / e.total) * 100)}%`, true);
  x.onerror = () => mal(new Error("Se cortó la conexión"));
  x.onload = () => {
    let d = {};
    try { d = JSON.parse(x.responseText); } catch {}
    x.status === 200 ? ok(d.ruta) : mal(new Error(d.error || "No se pudo subir el video"));
  };
  x.send(archivo);
});
let subiendo = 0;
const selector = (rotulo, varios, alSubir, video, maximo) => {
  const input = el("input", { type: "file", accept: video ? "video/mp4,video/webm" : "image/png,image/jpeg,image/webp", multiple: varios });
  input.onchange = async () => {
    subiendo++; $("#guardar").disabled = true;
    try {
      avisar(video ? "Subiendo video…" : "Subiendo imagen…", true);
      for (const f of input.files) { alSubir(await (video ? subirVideo(f) : subir(f, maximo))); marcar(); }
      pintar(); avisar("Listo. Pulsa Guardar cambios");
    } catch (e) { pintar(); avisar(e.message || "No se pudo leer el archivo"); }
    finally { if (!--subiendo) $("#guardar").disabled = false; }
  };
  return el("label", { className: "subir" }, rotulo, input);
};

const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, ...extra });
const moverEn = (arr, i, d) => { [arr[i], arr[i + d]] = [arr[i + d], arr[i]]; marcar(); pintar(); };
/* Miniaturas con orden y quitar */
const galeria = arr => arr.map((r, i) => el("div", { className: "foto" }, MEDIOS.miniatura(r), el("div", {},
  boton("←", () => moverEn(arr, i, -1), { disabled: i === 0, title: "Mover antes" }),
  boton("→", () => moverEn(arr, i, 1), { disabled: i === arr.length - 1, title: "Mover después" }),
  boton("Quitar", () => { arr.splice(i, 1); marcar(); pintar(); }, { className: "quitar" }))));
const foto = (ruta, alQuitar) => {
  const f = el("div", { className: "foto" }, MEDIOS.miniatura(ruta));
  if (alQuitar) f.append(boton("Quitar", () => { alQuitar(); marcar(); pintar(); }, { className: "quitar" }));
  return f;
};
const campo = (rotulo, obj, clave, tipo = "input") => {
  const c = el(tipo, { value: obj[clave] || "" });
  if (tipo === "textarea") c.rows = 3;
  c.oninput = () => { obj[clave] = c.value; marcar(); };
  return el("label", {}, rotulo, c);
};
const lineas = (rotulo, obj, clave, separador) => {
  const c = el("textarea", { rows: 5, value: obj[clave].join(separador) });
  c.oninput = () => { obj[clave] = c.value.split(separador).map(t => t.trim()).filter(Boolean); marcar(); };
  return el("label", {}, rotulo, c);
};
const coleccion = (arr, nuevo, dibujar, rotulo, max) => {
  const items = arr.map((x, i) => el("div", { className: "item" },
    el("div", { className: "barra" },
      boton("↑ Subir", () => moverEn(arr, i, -1), { disabled: i === 0 }),
      boton("↓ Bajar", () => moverEn(arr, i, 1), { disabled: i === arr.length - 1 }),
      boton("Eliminar", () => { if (confirm("¿Eliminar este elemento?")) { arr.splice(i, 1); marcar(); pintar(); } }, { className: "quitar" })),
    ...dibujar(x)));
  const agregar = boton("+ " + rotulo, () => { arr.push(nuevo()); marcar(); pintar(); }, { className: "principal" });
  agregar.hidden = arr.length >= max;
  return [...items, agregar];
};
const enlaceYoutube = arr => {
  const c = el("input", { placeholder: "Pega un enlace de YouTube" });
  return el("div", { className: "enlace" }, c, boton("Agregar", () => {
    const id = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(c.value)?.[1];
    if (!id) return avisar("Ese enlace de YouTube no es válido");
    arr.push("https://youtu.be/" + id); marcar(); pintar();
  }));
};

const iconos = { marca: "Pluma", megafono: "Megáfono", editorial: "Documento", caja: "Caja", redes: "Mensaje", impresora: "Impresora", letrero: "Letrero", luminaria: "Luminaria", banner: "Banner", led: "Letrero LED", giganto: "Gigantografía", valla: "Valla", stand: "Stand", isla: "Isla", laser: "Corte láser" };
const redes = ["facebook", "instagram", "tiktok", "youtube"];
const principal = (rotulo, clave) => el("div", { className: "item" }, el("strong", { textContent: rotulo }),
  el("div", { className: "fotos" }, foto(C.imagenes[clave]), selector("Cambiar imagen", false, r => (C.imagenes[clave] = r))));

const SECCIONES = [
  ["Resumen", "Lo que hay publicado y lo que falta completar.", () => {
    const tarjeta = (n, rotulo, i) => el("button", { type: "button", onclick: () => ir(i) }, el("b", { textContent: n }), rotulo);
    const falta = [];
    if (!C.whatsapp) falta.push("Número de WhatsApp 1");
    if (!C.whatsapp2) falta.push("Número de WhatsApp 2");
    ["facebook", "tiktok"].filter(r => !C.redes[r]).forEach(r => falta.push("Enlace de " + r));
    if (!C.testimonios.length) falta.push("Testimonios (la sección se oculta mientras no haya)");
    return [el("div", { className: "tarjetas" }, tarjeta(C.galeria.length, "Trabajos", 4), tarjeta(C.servicios.length, "Servicios", 3), tarjeta(C.testimonios.length, "Testimonios", 5)),
      el("div", { className: "item" }, el("strong", { textContent: falta.length ? "Pendiente:" : "Todo completo ✓" }), ...falta.map(t => el("span", { textContent: "• " + t })))];
  }],
  ["Portada y logos", "Las imágenes de arriba pasan solas, en este orden.", () => [
    el("div", { className: "item" }, el("strong", { textContent: `Primera imagen: mosaico de fotos (${C.miniaturas.length} de 80)` }),
      el("span", { textContent: "Es lo primero que se ve, antes de los videos. Puedes agregar una o varias y quitar las que quieras." }),
      el("div", { className: "fotos" }, ...galeria(C.miniaturas), selector("+ Agregar fotos", true, r => C.miniaturas.push(r), false, 900))),
    el("div", { className: "item" }, el("strong", { textContent: "Más imágenes y videos del carrusel" }), el("div", { className: "fotos" }, ...galeria(C.portadas), selector("+ Subir imágenes", true, r => C.portadas.push(r)), selector("+ Subir video", false, r => C.portadas.push(r), true))),
    principal("Imagen de reserva (solo si el mosaico está vacío)", "hero"),
    Object.assign(principal("Logo de arriba", "logo"), { className: "item clara" }), principal("Logo del pie (sobre azul)", "logoPie")]],
  ["Nosotros", "Texto, misión, visión, objetivos y pasos de trabajo.", () => [
    el("div", { className: "item" }, campo("Años de trayectoria", C, "anios")),
    ...C.identidad.map(b => el("div", { className: "item" }, el("strong", { textContent: b.titulo }),
      campo("Título", b, "titulo"), campo("Texto", b, "texto", "textarea"), lineas("Lista (uno por línea, opcional)", b, "puntos", "\n"),
      el("div", { className: "fotos" }, foto(b.imagen), selector("Cambiar imagen", false, r => (b.imagen = r))))),
    el("div", { className: "item" }, lineas("Párrafos (separados por una línea en blanco)", C, "nosotros", "\n\n")),
    el("strong", { textContent: "Pasos de trabajo" }),
    ...coleccion(C.proceso, () => ({ titulo: "Nuevo paso", texto: "" }), p => [campo("Título", p, "titulo"), campo("Descripción", p, "texto", "textarea")], "Agregar paso", 8)]],
  ["Servicios", "Cada servicio abre una ventana con su detalle.", () => coleccion(C.servicios, () => ({ icono: "letrero", titulo: "Nuevo servicio", texto: "", incluye: [] }), s => {
    return [el("div", { className: "fotos" }, ...(s.imagen ? [foto(s.imagen, () => (s.imagen = ""))] : []), selector("Imagen del detalle (opcional)", false, r => (s.imagen = r))), campo("Nombre", s, "titulo"), campo("Descripción", s, "texto", "textarea"), lineas("Incluye (uno por línea)", s, "incluye", "\n")];
  }, "Agregar servicio", 24)],
  ["Trabajos", "Sube fotos o videos. Aparecen en una sola fila, en este orden. Videos: MP4 o WEBM de hasta 80 MB, o enlace de YouTube.", () => [
    el("div", { className: "item" },
      el("div", { className: "fotos" }, ...galeria(C.galeria), selector("+ Subir fotos", true, r => C.galeria.push(r)), selector("+ Subir video", false, r => C.galeria.push(r), true)),
      enlaceYoutube(C.galeria))]],
  ["Testimonios", "Solo opiniones reales de clientes que autorizaron publicarlas.", () => coleccion(C.testimonios, () => ({ nombre: "", empresa: "", texto: "" }), t => [
    campo("Nombre", t, "nombre"), campo("Empresa o cargo", t, "empresa"), campo("Opinión", t, "texto", "textarea")
  ], "Agregar testimonio", 20)],
  ["Preguntas", "Preguntas frecuentes del final de la página.", () => coleccion(C.preguntas, () => ({ pregunta: "", respuesta: "" }), p => [
    campo("Pregunta", p, "pregunta"), campo("Respuesta", p, "respuesta", "textarea")
  ], "Agregar pregunta", 20)],
  ["Contacto y redes", "WhatsApp, correo y enlaces.", () => [
    el("div", { className: "item" }, campo("WhatsApp 1 (con código de país, ej. 591…)", C, "whatsapp"), campo("WhatsApp 2", C, "whatsapp2"), campo("Mensaje inicial de WhatsApp", C, "mensajeWhatsapp", "textarea"),
      campo("Correo", C, "correo"), campo("Dirección", C, "direccion"), campo("Ciudad", C, "ciudad"), campo("Enlace del mapa (https://…)", C, "mapa")),
    el("div", { className: "item" }, ...redes.map(k => campo(`${k[0].toUpperCase()}${k.slice(1)} (https://…)`, C.redes, k)))]]
];

SECCIONES.push(["Mi contraseña", "Crea una contraseña propia para entrar al panel.", () => {
  const entrada = (rotulo, autocomplete) => {
    const c = el("input", { type: "password", required: true, autocomplete });
    return [c, el("label", {}, rotulo, c)];
  };
  const [actual, l1] = entrada("Contraseña con la que entraste", "current-password");
  const [nueva, l2] = entrada("Nueva contraseña (mínimo 10 caracteres)", "new-password");
  const [repetida, l3] = entrada("Repite la nueva contraseña", "new-password");
  const form = el("form", { className: "item" }, l1, l2, l3, el("button", { className: "principal", textContent: "Guardar contraseña" }));
  form.onsubmit = async e => {
    e.preventDefault();
    if (nueva.value !== repetida.value) return avisar("Las contraseñas nuevas no coinciden");
    try {
      await pedir("/api/clave", "POST", JSON.stringify({ actual: actual.value, nueva: nueva.value }));
      form.reset(); avisar("Contraseña creada. Úsala la próxima vez que entres");
    } catch (err) { avisar(err.message); }
  };
  return [form];
}]);

let activa = 0;
const ir = i => { activa = i; pintar(); scrollTo(0, 0); };
function pintar() {
  const [titulo, ayuda, dibujar] = SECCIONES[activa];
  $("#menu").replaceChildren(...SECCIONES.map(([t], i) => boton(t, () => ir(i), { className: i === activa ? "ver" : "" })));
  $("#titulo").textContent = titulo;
  $("#ayuda").textContent = ayuda;
  $("#seccion").dataset.s = titulo;
  $("#seccion").replaceChildren(...dibujar());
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
