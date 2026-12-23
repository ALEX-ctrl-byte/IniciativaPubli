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

const DURACION = 8 * 60 * 60 * 1000;
const sesiones = new Map(); // token -> vencimiento
const fallos = new Map();   // ip -> { n, hasta }
const ICONOS = ["marca", "megafono", "editorial", "caja", "redes", "impresora"];
const TIPOS = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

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
const limpiar = c => ({
  whatsapp: texto(c.whatsapp, 30).replace(/\D/g, ""),
  mensajeWhatsapp: texto(c.mensajeWhatsapp, 500),
  correo: texto(c.correo).trim(),
  ciudad: texto(c.ciudad),
  mapa: enlace(c.mapa),
  redes: Object.fromEntries(["facebook", "instagram", "tiktok", "youtube"].map(k => [k, enlace(c.redes?.[k])])),
  imagenes: {
    hero: imagen(c.imagenes?.hero) || "img/hero.jpg",
    logo: imagen(c.imagenes?.logo) || "img/logo.png",
    logoPie: imagen(c.imagenes?.logoPie) || "img/logo-footer.png"
  },
  nosotros: lista(c.nosotros, 10).map(t => texto(t, 2000)),
  servicios: lista(c.servicios, 12).map(s => ({
    icono: ICONOS.includes(s.icono) ? s.icono : "marca",
    titulo: texto(s.titulo, 60), texto: texto(s.texto, 600),
    incluye: lista(s.incluye, 15).map(t => texto(t, 120))
  })),
  trabajos: lista(c.trabajos, 60).map(t => {
    const imagenes = lista(t.imagenes, 20).map(imagen).filter(Boolean);
    return { titulo: texto(t.titulo, 80), texto: texto(t.texto, 600), portada: imagenes[0] || "img/hero.jpg", imagenes: imagenes.length ? imagenes : ["img/hero.jpg"] };
  }),
  clientes: lista(c.clientes).map(x => ({ nombre: texto(x.nombre, 60), logo: imagen(x.logo) }))
});

const firma = b =>
  b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png" :
  b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "jpg" :
  b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;

async function api(req, res, ruta) {
  // Exigir esta cabecera impide que otro sitio envíe formularios en nombre del administrador
  if (req.method !== "GET" && req.headers["x-panel"] !== "1") return responder(res, 403, { error: "Prohibido" });

  if (ruta === "/api/login" && req.method === "POST") {
    if (CLAVE.length < 10) return responder(res, 503, { error: "Define ADMIN_PASSWORD (mínimo 10 caracteres) en el servidor" });
    const ip = String(req.headers["x-real-ip"] || req.socket.remoteAddress);
    const f = fallos.get(ip);
    if (f && f.n >= 5 && f.hasta > Date.now()) return responder(res, 429, { error: "Demasiados intentos. Espera 15 minutos" });
    const { clave } = JSON.parse(await leerCuerpo(req, 2000));
    const h = v => crypto.createHash("sha256").update(String(v)).digest();
    if (!crypto.timingSafeEqual(h(clave), h(CLAVE))) {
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
  if (ruta === "/api/contenido" && req.method === "GET") {
    const sinDisco = !!process.env.RAILWAY_ENVIRONMENT && !process.env.RAILWAY_VOLUME_MOUNT_PATH && !process.env.DATA_DIR;
    return responder(res, 200, { contenido: JSON.parse(fs.readFileSync(CONTENIDO)), sinDisco });
  }
  if (ruta === "/api/contenido" && req.method === "PUT") {
    const nuevo = limpiar(JSON.parse(await leerCuerpo(req, 500_000)));
    fs.copyFileSync(CONTENIDO, CONTENIDO + ".bak");
    fs.writeFileSync(CONTENIDO + ".tmp", JSON.stringify(nuevo, null, 2));
    fs.renameSync(CONTENIDO + ".tmp", CONTENIDO);
    return responder(res, 200, { contenido: nuevo });
  }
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
    res.end("window.CONFIG = " + fs.readFileSync(CONTENIDO, "utf8") + ";");
    return true;
  }
  const subida = /^\/uploads\/([a-f0-9]{24}\.(png|jpg|webp))$/.exec(ruta);
  if (subida) {
    fs.readFile(path.join(SUBIDAS, subida[1]), (err, datos) => {
      res.writeHead(err ? 404 : 200, err ? {} : { "Content-Type": TIPOS[subida[2]], "Cache-Control": "public, max-age=31536000", "X-Content-Type-Options": "nosniff" });
      res.end(err ? undefined : datos);
    });
    return true;
  }
  if (!ruta.startsWith("/api/")) return false;
  api(req, res, ruta).catch(e => { if (!res.headersSent) responder(res, 400, { error: e.message }); });
  return true;
};
