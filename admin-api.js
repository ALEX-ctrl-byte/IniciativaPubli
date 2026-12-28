// Rutas del panel: sesión, guardado de contenido y subida de imágenes
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const CLAVE = process.env.ADMIN_PASSWORD || "";
const DATOS = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, "datos");
const SUBIDAS = path.join(DATOS, "uploads");
const CONTENIDO = path.join(DATOS, "contenido.json");
fs.mkdirSync(SUBIDAS, { recursive: true });
if (!fs.existsSync(CONTENIDO)) fs.copyFileSync(path.join(__dirname, "contenido-inicial.json"), CONTENIDO);

/* Contraseña propia del dueño: se guarda cifrada (scrypt) en el volumen */
const ARCHIVO_CLAVE = path.join(DATOS, "clave.json");
const huella = (v, sal) => crypto.scryptSync(String(v), sal, 64);
const propia = () => (fs.existsSync(ARCHIVO_CLAVE) ? JSON.parse(fs.readFileSync(ARCHIVO_CLAVE)) : null);
const claveValida = v => {
  const h = x => crypto.createHash("sha256").update(String(x)).digest();
  const inicial = CLAVE.length >= 10 && crypto.timingSafeEqual(h(v), h(CLAVE));
  const p = propia();
  const delDueno = !!p && crypto.timingSafeEqual(huella(v, p.sal), Buffer.from(p.hash, "hex"));
  return inicial || delDueno;
};

const DURACION = 8 * 60 * 60 * 1000;
const sesiones = new Map(); // token -> vencimiento
const fallos = new Map();   // ip -> { n, hasta }
const ICONOS = ["marca", "megafono", "editorial", "caja", "redes", "impresora", "letrero", "luminaria", "banner", "led", "giganto", "valla", "stand", "isla", "laser"];
const TIPOS = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };
const MAX_VIDEO = 80 * 1024 * 1024; // Cloudflare gratuito limita cada subida a 100 MB

// Completa con los valores iniciales los campos que aún no existan en lo guardado
// Compara sin importar el orden de las claves
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).filter(n => n !== "portada" && !(n === "categoria" && !x[n])).sort().map(n => [n, x[n]])) : x));

// Los clientes ya no se publican: se descartan aunque sigan guardados de antes
const leer = () => {
  const inicial = JSON.parse(fs.readFileSync(path.join(__dirname, "contenido-inicial.json")));
  const anteriores = JSON.parse(fs.readFileSync(path.join(__dirname, "anteriores.json")));
  const guardado = JSON.parse(fs.readFileSync(CONTENIDO));
  const { clientes, trabajos, ...c } = { ...inicial, ...guardado };
  // Los trabajos por secciones pasan a ser una sola galería, conservando lo que se subió
  if (!guardado.galeria && guardado.trabajos) {
    const subidos = [...new Set(guardado.trabajos.flatMap(t => t.imagenes))].filter(r => /^(uploads\/|https:)/.test(r));
    if (subidos.length) c.galeria = subidos;
  }
  // Lo que sigue igual a una versión anterior (nadie lo editó) toma el valor nuevo
  for (const [k, versiones] of Object.entries(anteriores)) if (versiones.some(v => canon(v) === canon(c[k]))) c[k] = inicial[k];
  if (["img/hero.jpg", "img/fisica/letrero.jpg", "img/portada/portada.jpg"].includes(c.imagenes?.hero)) c.imagenes.hero = inicial.imagenes.hero;
  if (!c.whatsapp) c.whatsapp = inicial.whatsapp;
  // Mosaico de ejemplo para quien todavía no subió miniaturas
  if (guardado.mosaico !== 1) { c.mosaico = 1; if (!c.miniaturas?.length) c.miniaturas = inicial.miniaturas; }
  // Datos reales confirmados por la empresa: se aplican una sola vez a lo guardado antes
  if (guardado.version !== 2) {
    Object.assign(c, { version: 2, servicios: inicial.servicios, direccion: inicial.direccion, mapa: inicial.mapa, correo: inicial.correo });
    c.redes = { ...inicial.redes, youtube: c.redes?.youtube || "" };
    const viejos = /banners|gigantograf|vallas|stands/i;
    if (viejos.test(c.nosotros?.[0] || "")) c.nosotros = inicial.nosotros;
    c.identidad = c.identidad.map((b, i) => (viejos.test(b.texto) ? { ...b, texto: inicial.identidad[i].texto } : b));
  }
  // Imágenes de ejemplo de Misión, Visión y Objetivos: se cambian por las nuevas
  c.identidad = c.identidad.map((b, i) => (/^img\/(fisica|portafolio)\//.test(b.imagen) ? { ...b, imagen: inicial.identidad[i].imagen } : b));
  // El video de las letras se retiró
  c.portadas = c.portadas.filter(r => r !== "img/portada/letras.mp4");
  return c;
};

const responder = (res, codigo, datos, extra = {}) => {
  res.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra });
  res.end(JSON.stringify(datos));
};
const leerCuerpo = (req, limite) => new Promise((ok, mal) => {
  const partes = []; let total = 0;
  req.on("data", p => {
    total += p.length;
    if (total > limite) { mal(new Error("Archivo demasiado grande")); req.destroy(); }
    else partes.push(p);
  });
  req.on("end", () => ok(Buffer.concat(partes)));
  req.on("error", mal);
});
const token = req => /(?:^|;\s*)sesion=([a-f0-9]{64})/.exec(req.headers.cookie || "")?.[1];
const conSesion = req => (sesiones.get(token(req)) || 0) > Date.now();
const cookie = (req, valor, segundos) =>
  `sesion=${valor}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${segundos}` +
  (req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "");

/* Solo se guardan los campos esperados, con formato válido */
const texto = (v, max = 200) => String(v ?? "").slice(0, max);
const lista = (v, max = 40) => (Array.isArray(v) ? v.slice(0, max) : []);
const enlace = v => (/^https?:\/\/\S+$/i.test(texto(v, 500).trim()) ? texto(v, 500).trim() : "");
const imagen = v => (/^(img|uploads)\/[\w\-/]+\.(png|jpg|webp)$/.test(v) ? v : "");
const youtube = v => {
  const m = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(texto(v, 300).trim());
  return m ? `https://youtu.be/${m[1]}` : "";
};
const video = v => (/^uploads\/[a-f0-9]{24}\.(mp4|webm)$|^img\/portada\/[\w-]+\.mp4$/.test(v) ? v : "");
const medio = v => imagen(v) || video(v) || youtube(v);
const limpiar = c => ({
  whatsapp: texto(c.whatsapp, 30).replace(/\D/g, ""),
  version: 2,
  mosaico: 1,
  direccion: texto(c.direccion, 250),
  whatsapp2: texto(c.whatsapp2, 30).replace(/\D/g, ""),
  miniaturas: lista(c.miniaturas, 80).map(imagen).filter(Boolean),
  mensajeWhatsapp: texto(c.mensajeWhatsapp, 500),
  correo: texto(c.correo).trim(),
  ciudad: texto(c.ciudad),
  mapa: enlace(c.mapa),
  redes: Object.fromEntries(["facebook", "instagram", "tiktok", "youtube"].map(k => [k, enlace(c.redes?.[k])])),
  imagenes: {
    hero: imagen(c.imagenes?.hero) || "img/portada/taller.jpg",
    logo: imagen(c.imagenes?.logo) || "img/logo.png",
    logoPie: imagen(c.imagenes?.logoPie) || "img/logo-footer.png"
  },
  nosotros: lista(c.nosotros, 10).map(t => texto(t, 2000)),
  servicios: lista(c.servicios, 24).map(s => ({
    icono: ICONOS.includes(s.icono) ? s.icono : "marca",
    titulo: texto(s.titulo, 60), texto: texto(s.texto, 600), imagen: imagen(s.imagen),
    incluye: lista(s.incluye, 15).map(t => texto(t, 120))
  })),
  galeria: lista(c.galeria, 100).map(medio).filter(Boolean),
  portadas: lista(c.portadas, 8).map(v => imagen(v) || video(v)).filter(Boolean),
  identidad: ["Misión", "Visión", "Objetivos"].map((nombre, i) => {
    const b = c.identidad?.[i] || {};
    return { titulo: texto(b.titulo, 60) || nombre, texto: texto(b.texto, 2000), puntos: lista(b.puntos, 12).map(t => texto(t, 200)), imagen: imagen(b.imagen) || "img/hero.jpg" };
  }),
  proceso: lista(c.proceso, 8).map(p => ({ titulo: texto(p.titulo, 60), texto: texto(p.texto, 300) })),
  preguntas: lista(c.preguntas, 20).map(p => ({ pregunta: texto(p.pregunta, 200), respuesta: texto(p.respuesta, 1000) })),
  testimonios: lista(c.testimonios, 20).map(t => ({ nombre: texto(t.nombre, 80), empresa: texto(t.empresa, 80), texto: texto(t.texto, 600) }))
});

const firma = b =>
  b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png" :
  b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpg" :
  b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;

// Borra archivos que ya no se usan (con un día de margen) para no llenar el volumen
function limpiarSubidas() {
  const usado = [CONTENIDO, CONTENIDO + ".bak"].filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, "utf8")).join();
  for (const n of fs.readdirSync(SUBIDAS)) {
    const f = path.join(SUBIDAS, n);
    if (!usado.includes("uploads/" + n) && Date.now() - fs.statSync(f).mtimeMs > 864e5) fs.unlinkSync(f);
  }
}

// El video se escribe directo al disco, sin cargarlo entero en memoria
function guardarVideo(req, res) {
  const temporal = path.join(SUBIDAS, crypto.randomBytes(12).toString("hex") + ".tmp");
  const salida = fs.createWriteStream(temporal);
  let total = 0, cabeza = Buffer.alloc(0), terminado = false;
  const fallar = (codigo, error) => {
    if (terminado) return;
    terminado = true;
    req.unpipe(salida); req.resume();
    salida.destroy();
    fs.rm(temporal, { force: true }, () => {});
    responder(res, codigo, { error });
  };
  req.on("data", p => {
    total += p.length;
    if (cabeza.length < 12) cabeza = Buffer.concat([cabeza, p]).subarray(0, 12);
    if (total > MAX_VIDEO) fallar(413, "El video supera 80 MB. Súbelo a YouTube y pega el enlace");
  });
  req.on("aborted", () => fallar(400, "Subida interrumpida"));
  salida.on("error", () => fallar(500, "No se pudo guardar. Revisa el espacio del volumen"));
  salida.on("finish", () => {
    if (terminado) return;
    const ext = cabeza.toString("ascii", 4, 8) === "ftyp" ? "mp4" : cabeza.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) ? "webm" : null;
    if (!ext) return fallar(400, "Solo se aceptan videos MP4 o WEBM");
    terminado = true;
    const nombre = path.basename(temporal, ".tmp") + "." + ext;
    fs.renameSync(temporal, path.join(SUBIDAS, nombre));
    responder(res, 200, { ruta: "uploads/" + nombre });
  });
  req.pipe(salida);
}

// Sirve archivos subidos, con soporte de rangos (necesario para reproducir video)
function enviarArchivo(req, res, archivo, ext) {
  fs.stat(archivo, (err, info) => {
    if (err) { res.writeHead(404); return res.end(); }
    const cab = { "Content-Type": TIPOS[ext], "Cache-Control": "public, max-age=31536000", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes" };
    let inicio = 0, fin = info.size - 1, codigo = 200;
    const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (r && (r[1] || r[2])) {
      if (r[1]) { inicio = Number(r[1]); if (r[2]) fin = Math.min(Number(r[2]), fin); }
      else inicio = Math.max(info.size - Number(r[2]), 0);
      if (inicio > fin) { res.writeHead(416, { "Content-Range": `bytes */${info.size}` }); return res.end(); }
      codigo = 206;
      cab["Content-Range"] = `bytes ${inicio}-${fin}/${info.size}`;
    }
    cab["Content-Length"] = fin - inicio + 1;
    res.writeHead(codigo, cab);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(archivo, { start: inicio, end: fin }).on("error", () => res.destroy()).pipe(res);
  });
}

async function api(req, res, ruta) {
  // Exigir esta cabecera impide que otro sitio envíe formularios en nombre del administrador
  if (req.method !== "GET" && req.headers["x-panel"] !== "1") return responder(res, 403, { error: "Prohibido" });

  if (ruta === "/api/login" && req.method === "POST") {
    if (CLAVE.length < 10 && !propia()) return responder(res, 503, { error: "Define ADMIN_PASSWORD (mínimo 10 caracteres) en el servidor" });
    const ip = String(req.headers["x-real-ip"] || req.socket.remoteAddress);
    const f = fallos.get(ip);
    if (f && f.n >= 5 && f.hasta > Date.now()) return responder(res, 429, { error: "Demasiados intentos. Espera 15 minutos" });
    const { clave } = JSON.parse(await leerCuerpo(req, 2000));
    if (!claveValida(clave)) {
      fallos.set(ip, { n: (f && f.hasta > Date.now() ? f.n : 0) + 1, hasta: Date.now() + 15 * 60 * 1000 });
      return responder(res, 401, { error: "Contraseña incorrecta" });
    }
    fallos.delete(ip);
    const t = crypto.randomBytes(32).toString("hex");
    sesiones.set(t, Date.now() + DURACION);
    return responder(res, 200, { ok: true }, { "Set-Cookie": cookie(req, t, DURACION / 1000) });
  }

  if (!conSesion(req)) return responder(res, 401, { error: "Inicia sesión" });

  if (ruta === "/api/logout" && req.method === "POST") {
    sesiones.delete(token(req));
    return responder(res, 200, { ok: true }, { "Set-Cookie": cookie(req, "", 0) });
  }
  if (ruta === "/api/clave" && req.method === "POST") {
    const { actual, nueva } = JSON.parse(await leerCuerpo(req, 2000));
    if (!claveValida(actual)) return responder(res, 400, { error: "La contraseña actual no es correcta" });
    if (typeof nueva !== "string" || nueva.length < 10 || nueva.length > 200) return responder(res, 400, { error: "La nueva contraseña necesita al menos 10 caracteres" });
    const sal = crypto.randomBytes(16).toString("hex");
    fs.writeFileSync(ARCHIVO_CLAVE, JSON.stringify({ sal, hash: huella(nueva, sal).toString("hex") }), { mode: 0o600 });
    for (const t of sesiones.keys()) if (t !== token(req)) sesiones.delete(t);
    return responder(res, 200, { ok: true });
  }
  if (ruta === "/api/contenido" && req.method === "GET") {
    const sinDisco = !!process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_VOLUME_MOUNT_PATH && !process.env.DATA_DIR;
    return responder(res, 200, { contenido: leer(), sinDisco });
  }
  if (ruta === "/api/contenido" && req.method === "PUT") {
    const nuevo = limpiar(JSON.parse(await leerCuerpo(req, 500_000)));
    fs.copyFileSync(CONTENIDO, CONTENIDO + ".bak");
    fs.writeFileSync(CONTENIDO + ".tmp", JSON.stringify(nuevo, null, 2));
    fs.renameSync(CONTENIDO + ".tmp", CONTENIDO);
    limpiarSubidas();
    return responder(res, 200, { contenido: nuevo });
  }
  if (ruta === "/api/video" && req.method === "POST") return guardarVideo(req, res);
  if (ruta === "/api/imagen" && req.method === "POST") {
    const datos = await leerCuerpo(req, 6 * 1024 * 1024);
    const ext = firma(datos);
    if (!ext) return responder(res, 400, { error: "Solo se aceptan imágenes PNG, JPG o WEBP" });
    const nombre = `${crypto.randomBytes(12).toString("hex")}.${ext}`;
    fs.writeFileSync(path.join(SUBIDAS, nombre), datos);
    return responder(res, 200, { ruta: `uploads/${nombre}` });
  }
  return responder(res, 404, { error: "No existe" });
}

// Devuelve true si la petición ya fue atendida aquí
module.exports = (req, res) => {
  const ruta = req.url.split("?")[0];
  if (ruta === "/admin") { res.writeHead(301, { Location: "/admin/" }); res.end(); return true; }
  if (ruta === "/js/config.js") {
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" });
    res.end("window.CONFIG = " + JSON.stringify(leer()) + ";");
    return true;
  }
  const propio = /^\/img\/portada\/([\w-]+\.mp4)$/.exec(ruta);
  if (propio) { enviarArchivo(req, res, path.join(__dirname, "public", "img", "portada", propio[1]), "mp4"); return true; }
  const subida = /^\/uploads\/([a-f0-9]{24}\.(png|jpg|webp|mp4|webm))$/.exec(ruta);
  if (subida) { enviarArchivo(req, res, path.join(SUBIDAS, subida[1]), subida[2]); return true; }
  if (!ruta.startsWith("/api/")) return false;
  api(req, res, ruta).catch(e => { if (!res.headersSent) responder(res, 400, { error: e.message }); });
  return true;
};
