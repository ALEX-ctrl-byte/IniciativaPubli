// Servidor estático sin dependencias, listo para Railway
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const admin = require("./admin-api");
const crypto = require("crypto");

const RAIZ = path.join(__dirname, "public");
const PUERTO = process.env.PORT || 3000;
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2"
};

// Versión de los archivos: así el navegador y Cloudflare nunca mezclan código viejo con nuevo
const VERSION = crypto.createHash("sha1").update(
  ["js/app.js", "js/medios.js", "js/iconos-redes.js", "css/styles.css", "admin/admin.js", "admin/admin.css"]
    .map(f => fs.readFileSync(path.join(__dirname, "public", f))).join("")
).digest("hex").slice(0, 10);

// Cabeceras de seguridad para todas las respuestas
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "font-src 'self'",
  "img-src 'self' data: https://i.ytimg.com", "media-src 'self'",
  "frame-src https://www.youtube-nocookie.com https://www.google.com https://maps.google.com", "connect-src 'self'",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"
].join("; ");
function seguridad(req, res) {
  res.setHeader("Content-Security-Policy", CSP);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  // HSTS: solo cuando la visita llega por HTTPS (180 días)
  if (req.headers["x-forwarded-proto"] === "https") res.setHeader("Strict-Transport-Security", "max-age=15552000");
}

const servidor = http.createServer((req, res) => {
  seguridad(req, res);
  if (admin(req, res)) return;
  const fin = (codigo, texto) => { res.writeHead(codigo, { "Content-Type": "text/plain; charset=utf-8" }); res.end(texto); };
  if (req.method !== "GET" && req.method !== "HEAD") return fin(405, "Método no permitido");
  let ruta;
  try { ruta = decodeURIComponent(req.url.split("?")[0]); } catch { return fin(400, "Solicitud inválida"); }
  if (ruta.endsWith("/")) ruta += "index.html";
  const archivo = path.join(RAIZ, path.normalize(ruta));
  if (!archivo.startsWith(RAIZ + path.sep) || archivo.includes("\0")) return fin(403, "Prohibido");

  fs.readFile(archivo, (err, datos) => {
    if (err) return fin(404, "Página no encontrada");
    const ext = path.extname(archivo).toLowerCase();
    if (ext === ".html") datos = Buffer.from(datos.toString().replace(/(src|href)="([^":]+\.(?:js|css))"/g, `$1="$2?v=${VERSION}"`));
    const cabeceras = {
      "Content-Type": TIPOS[ext] || "application/octet-stream",
      // Sin caché larga para que los cambios de imágenes y datos se vean pronto
      "Cache-Control": ext === ".woff2" ? "public, max-age=31536000" : "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    };
    if ([".html", ".css", ".js", ".svg"].includes(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      datos = zlib.gzipSync(datos);
      cabeceras["Content-Encoding"] = "gzip";
      cabeceras["Vary"] = "Accept-Encoding";
    }
    cabeceras["Content-Length"] = datos.length;
    res.writeHead(200, cabeceras);
    res.end(req.method === "HEAD" ? undefined : datos);
  });
});
servidor.requestTimeout = 15 * 60 * 1000; // subidas de video con conexiones lentas
servidor.listen(PUERTO, "0.0.0.0", () => console.log("Sitio en el puerto " + PUERTO));
