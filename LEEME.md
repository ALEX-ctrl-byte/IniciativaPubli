# Página web de Iniciativa Publicidad

## 1. Probar en tu computadora
Instala Node.js (versión 20 o superior) y en esta carpeta ejecuta `npm start`. Abre http://localhost:3000

## 2. Panel de administración
Dirección: `iniciativapubli.com/admin`. La contraseña se define en la variable `ADMIN_PASSWORD` (mínimo 10 caracteres).

Para probarlo en tu computadora:
- Mac o Linux: `ADMIN_PASSWORD="una-clave-larga" npm start`
- Windows (PowerShell): `$env:ADMIN_PASSWORD="una-clave-larga"; npm start`

**Contraseña del dueño:** en el panel, sección **Mi contraseña**. La de `ADMIN_PASSWORD` sigue sirviendo como acceso técnico y de recuperación. Para anularla, borra esa variable en Railway (solo después de crear la propia). Si el dueño olvida la suya, se entra con la variable y se crea otra.

Desde el panel se cambian portada, logos, "Nosotros", pasos de trabajo, servicios, trabajos (fotos y videos), clientes, testimonios, preguntas, contacto y redes.

**Videos:** MP4 (recomendado) o WEBM de hasta 80 MB. Ocupan espacio del volumen; para videos largos conviene YouTube y pegar el enlace. Después de editar, pulsa **Guardar cambios**.

## 3. Pendientes antes de publicar
- [ ] WhatsApp y enlaces de redes
- [ ] Imágenes definitivas (las actuales son recortes del boceto, en baja resolución)
- [ ] Revisar los textos borrador
- [ ] Publicar solo clientes reales, con su permiso

## 4. Desplegar en Railway
1. Crea un repositorio en GitHub y sube el contenido de esta carpeta (`package.json` debe quedar en la raíz).
2. En railway.com: **New Project > Deploy from GitHub repo** y elige el repositorio.
3. Railway detecta Node y ejecuta `npm start`.
4. **Variables**: agrega `ADMIN_PASSWORD` con una contraseña larga.
5. **Volumen (obligatorio)**: en el proyecto, clic derecho sobre el servicio > **Attach volume**, con ruta `/data`. Sin volumen, lo subido desde el panel se borra en cada despliegue.
6. En el servicio: **Settings > Networking > Generate Domain** para probar.

Cada cambio de código que subas a GitHub se publica solo. Lo editado en el panel queda en el volumen, así que `contenido-inicial.json` solo se usa la primera vez.

## 5. Dominio de Cloudflare
1. Compra el dominio en Cloudflare (**Domain Registration > Register Domains**).
2. En Railway: **Settings > Networking > Custom Domain**, escribe tu dominio. Te mostrará un registro **CNAME** y uno **TXT**.
3. En Cloudflare: **DNS > Records**, crea **los dos**, copiados tal cual. Para el dominio principal, el nombre del CNAME es `@`. Sin el TXT la página no abre.
4. En Cloudflare: **SSL/TLS > Overview**, elige **Full** (no "Full (strict)" ni "Flexible").
5. Repite los pasos 2 y 3 para `www`.
6. Espera la verificación en Railway. Puede tardar desde minutos hasta unas horas.

Guía oficial: https://docs.railway.com/networking/domains/working-with-domains

## 6. Correo info@tudominio
El sitio no crea buzones. Cloudflare **Email Routing** puede reenviar ese correo a tu Gmail.
