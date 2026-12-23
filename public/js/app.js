(() => {
  const C = window.CONFIG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const crear = (tag, props = {}, ...hijos) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...hijos);
    return n;
  };
  const ICONOS = {
    marca: '<path d="M24 5 11 27l6 11h14l6-11zM24 5v19M18 38v5h12v-5"/><circle cx="24" cy="27" r="3"/>',
    megafono: '<path d="M8 19h9l19-10v28L17 27H8zM13 27l3 13h6l-3-12M41 18l4-3M42 23h5M41 28l4 3"/>',
    editorial: '<path d="M13 9h25v29H13zM13 14H8v29h25v-5M19 17h13M19 23h13M19 29h9"/>',
    caja: '<path d="M24 5 42 15v19L24 44 6 34V15zM6 15l18 10 18-10M24 25v19"/>',
    redes: '<path d="M7 9h34v26H24l-9 8v-8H7z"/><path d="M24 29c-13-8-4-17 0-10 4-7 13 2 0 10z"/>',
    impresora: '<path d="M13 18V6h22v12M13 34H6V18h36v16h-7M13 28h22v15H13zM18 34h12M18 38h12"/>'
  };
  const icono = n => `<svg viewBox="0 0 48 48" class="linea" aria-hidden="true">${ICONOS[n] || ""}</svg>`;
  const marca = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${window.ICONOS_REDES[n]}"/></svg>`;

  let temporizador;
  const avisar = texto => {
    const a = $("#aviso");
    const abierto = $("dialog[open]");
    (abierto || document.body).append(a);
    a.textContent = texto;
    a.classList.add("ver");
    clearTimeout(temporizador);
    temporizador = setTimeout(() => a.classList.remove("ver"), 3500);
  };
  const abrirWhatsapp = texto => {
    const numero = (C.whatsapp || "").replace(/\D/g, "");
    if (!numero) return avisar("WhatsApp aún no está disponible");
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  };

  /* Modales */
  const abrir = id => {
    cerrarMenu();
    $$("dialog[open]").forEach(d => d.close());
    $("#" + id).showModal();
    document.body.classList.add("sin-scroll");
  };
  $$("dialog").forEach(d => {
    $(".cerrar", d).onclick = () => d.close();
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => { if (!$("dialog[open]")) document.body.classList.remove("sin-scroll"); });
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-abrir]");
    if (b) abrir(b.dataset.abrir);
  });
  const cotizar = servicio => {
    abrir("m-contacto");
    if (servicio) $("#sel-servicio").value = servicio;
  };

  /* Imágenes generales */
  $(".hero-img img").src = C.imagenes.hero;
  $(".logo img").src = C.imagenes.logo;
  $(".logo-pie img").src = C.imagenes.logoPie;

  /* Servicios */
  C.servicios.forEach(s => {
    const b = crear("button", { type: "button", className: "servicio", innerHTML: icono(s.icono) }, crear("span", { textContent: s.titulo }));
    b.onclick = () => {
      $("#s-ico").innerHTML = icono(s.icono);
      $("#s-tit").textContent = s.titulo;
      $("#s-txt").textContent = s.texto;
      $("#s-lista").replaceChildren(...s.incluye.map(t => crear("li", { textContent: t })));
      $("#s-cotizar").onclick = () => cotizar(s.titulo);
      abrir("m-servicio");
    };
    $("#lista-servicios").append(b);
    $("#sel-servicio").append(new Option(s.titulo));
  });
  $("#sel-servicio").append(new Option("Otro"));

  /* Portafolio */
  let actual, indice = 0;
  const pintar = () => {
    $("#p-img").src = actual.imagenes[indice];
    $("#p-img").alt = actual.titulo;
    $("#g-ant").hidden = $("#g-sig").hidden = actual.imagenes.length < 2;
  };
  const mover = d => { indice = (indice + d + actual.imagenes.length) % actual.imagenes.length; pintar(); };
  $("#g-ant").onclick = () => mover(-1);
  $("#g-sig").onclick = () => mover(1);
  $("#m-trabajo").addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") mover(-1);
    if (e.key === "ArrowRight") mover(1);
  });
  C.trabajos.forEach(t => {
    const b = crear("button", { type: "button", className: "trabajo" },
      crear("img", { src: t.portada, alt: "", loading: "lazy" }),
      crear("span", {}, crear("i"), t.titulo, crear("b", { textContent: "→" })));
    b.onclick = () => {
      actual = t; indice = 0; pintar();
      $("#p-tit").textContent = t.titulo;
      $("#p-txt").textContent = t.texto;
      $("#p-cotizar").onclick = () => cotizar(C.servicios.find(s => t.titulo.toLowerCase().includes(s.titulo.toLowerCase()))?.titulo);
      abrir("m-trabajo");
    };
    $("#lista-trabajos").append(b);
  });

  /* Clientes: carrusel */
  const pista = $("#pista");
  C.clientes.forEach(c => pista.append(crear("div", { className: "cliente" },
    c.logo ? crear("img", { src: c.logo, alt: c.nombre }) : crear("span", { textContent: c.nombre }))));
  const girar = d => {
    if (!pista.firstElementChild) return;
    const paso = pista.firstElementChild.offsetWidth;
    const fin = pista.scrollWidth - pista.clientWidth;
    let x = pista.scrollLeft + d * paso;
    if (d > 0 && pista.scrollLeft >= fin - 2) x = 0;
    if (d < 0 && pista.scrollLeft <= 2) x = fin;
    pista.scrollTo({ left: x, behavior: "smooth" });
  };
  $("#cli-ant").onclick = () => girar(-1);
  $("#cli-sig").onclick = () => girar(1);
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!quieto) {
    const car = $(".carrusel");
    setInterval(() => { if (!car.matches(":hover, :focus-within") && !document.hidden) girar(1); }, 3500);
  }

  /* Nosotros, redes y datos */
  C.nosotros.forEach(t => $("#txt-nosotros").append(crear("p", { textContent: t })));
  const nombres = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };
  Object.entries(nombres).forEach(([clave, nombre]) => {
    const url = C.redes[clave];
    const a = crear("a", { href: url || "#", innerHTML: marca(clave), ariaLabel: nombre });
    a.setAttribute("aria-label", nombre);
    if (url) { a.target = "_blank"; a.rel = "noopener"; }
    else a.onclick = e => { e.preventDefault(); avisar(`${nombre} aún no está disponible`); };
    $("#redes").append(a);
  });
  Object.assign($("#correo"), { textContent: C.correo, href: "mailto:" + C.correo });
  Object.assign($("#ciudad"), { textContent: C.ciudad, href: C.mapa });
  const flot = $("#wsp-flotante");
  flot.innerHTML = marca("whatsapp");
  flot.onclick = e => { e.preventDefault(); abrirWhatsapp(C.mensajeWhatsapp); };

  /* Formulario */
  const form = $("#form");
  const armar = () => {
    const d = Object.fromEntries(new FormData(form));
    return `Hola, soy ${d.nombre.trim()}.\nMe interesa: ${d.servicio}.\n${d.mensaje.trim()}`;
  };
  form.onsubmit = e => { e.preventDefault(); abrirWhatsapp(armar()); };
  $("#por-correo").onclick = () => {
    if (form.reportValidity())
      location.href = `mailto:${C.correo}?subject=${encodeURIComponent("Nuevo proyecto")}&body=${encodeURIComponent(armar())}`;
  };

  /* Menú móvil, sección activa y animaciones */
  const hamb = $("#hamb"), menu = $("#menu");
  function cerrarMenu() { menu.classList.remove("abierto"); hamb.setAttribute("aria-expanded", "false"); }
  hamb.onclick = () => hamb.setAttribute("aria-expanded", menu.classList.toggle("abierto"));
  $$("#menu a").forEach(a => a.addEventListener("click", cerrarMenu));
  const alDesplazar = () => {
    $("#cabecera").classList.toggle("sombra", scrollY > 10);
    let id = "inicio";
    ["servicios", "portafolio"].forEach(s => { if ($("#" + s).getBoundingClientRect().top < innerHeight * .4) id = s; });
    $$("#menu a").forEach(a => a.classList.toggle("activo", a.hash === "#" + id));
  };
  addEventListener("scroll", alDesplazar, { passive: true });
  alDesplazar();
  if (!quieto && "IntersectionObserver" in window) {
    const ob = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.remove("oculto"); ob.unobserve(e.target); }
    }), { threshold: .08 });
    $$(".revelar").forEach(s => { if (s.getBoundingClientRect().top > innerHeight) { s.classList.add("oculto"); ob.observe(s); } });
  }
})();
