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
    letrero: '<path d="M6 10h36v18H6zM13 19h22M14 28v14M34 28v14M9 42h30"/>',
    luminaria: '<path d="M11 16h26v18H11zM24 5v6M9 7l5 5M39 7l-5 5M17 25h14M24 34v9M16 43h16"/>',
    banner: '<path d="M8 8h32M12 8v28l12-6 12 6V8M18 16h12M18 22h12"/>',
    led: '<path d="M6 14h36v20H6zM13 20h.1M21 20h.1M29 20h.1M35 20h.1M13 28h.1M21 28h.1M29 28h.1M35 28h.1M24 8V4M10 9 7 6M38 9l3-3"/>',
    giganto: '<path d="M5 8h38v28H5zM5 31l12-12 9 9 6-6 11 11M32 15h.1M14 36v7M34 36v7"/>',
    valla: '<path d="M5 8h38v20H5zM14 28v15M34 28v15M14 31l20 10M34 31 14 41"/>',
    stand: '<path d="M6 17 10 7h28l4 10zM10 17v12M38 17v12M9 29h30v14H9zM9 36h30"/>',
    isla: '<path d="M16 6h16v10H16zM24 16v10M8 26h32l-3 17H11zM16 33h16"/>',
    laser: '<path d="M18 5h12v12l-6 7-6-7zM24 24v10M17 31l4 3M31 31l-4 3M6 40h36M24 37v3"/>',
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
  // Muestra los dos números para que la persona elija
  const abrirWhatsapp = texto => {
    const botones = [C.whatsapp, C.whatsapp2].map((valor, i) => {
      const n = (valor || "").replace(/\D/g, "");
      if (!n) return crear("span", { className: "btn btn-wsp apagado", textContent: `WhatsApp ${i + 1}` });
      return crear("a", { className: "btn btn-wsp", textContent: `WhatsApp ${i + 1}`,
        href: `https://wa.me/${n}?text=${encodeURIComponent(texto)}`, target: "_blank", rel: "noopener" });
    });
    $("#w-lista").replaceChildren(...botones);
    abrir("m-wsp");
  };

  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hamb = $("#hamb"), menu = $("#menu");
  const cerrarMenu = () => { menu.classList.remove("abierto"); hamb.setAttribute("aria-expanded", "false"); };
  /* Cada bloque va protegido: si uno falla, el resto de la página sigue funcionando */
  const parte = fn => { try { fn(); } catch (e) { console.error(e); } };

  /* Ventana de correo: se crea aquí para no depender de otros archivos */
  const titulo = crear("h3", { id: "c-tit", textContent: "Escríbenos" });
  const ventana = crear("dialog", { id: "m-correo" },
    crear("button", { type: "button", className: "cerrar", textContent: "×", ariaLabel: "Cerrar" }),
    crear("div", { className: "m-cuerpo" }, titulo, crear("p", { id: "c-dir" }), crear("div", { id: "c-lista" })));
  ventana.setAttribute("aria-labelledby", "c-tit");
  document.body.insertBefore(ventana, $("#aviso"));
  Object.assign($("#c-lista").style, { display: "grid", gap: "10px", width: "100%" });

  // Correo: se puede escribir desde Gmail u Outlook en el navegador, o desde la app del equipo
  const escribirCorreo = (asunto, cuerpo = "") => {
    const e = encodeURIComponent, para = C.correo;
    const enlace = (textContent, href, clase, nueva = true) =>
      crear("a", { className: "btn " + clase, textContent, href, ...(nueva ? { target: "_blank", rel: "noopener" } : {}) });
    const copiar = crear("button", { type: "button", className: "btn btn-borde", textContent: "Copiar correo" });
    copiar.onclick = () => navigator.clipboard.writeText(para).then(() => avisar("Correo copiado"), () => avisar(para));
    $("#c-dir").textContent = para;
    $("#c-lista").replaceChildren(
      enlace("Escribir con Gmail", `https://mail.google.com/mail/?view=cm&fs=1&to=${e(para)}&su=${e(asunto)}&body=${e(cuerpo)}`, "btn-naranja"),
      enlace("Escribir con Outlook", `https://outlook.live.com/mail/0/deeplink/compose?to=${e(para)}&subject=${e(asunto)}&body=${e(cuerpo)}`, "btn-borde"),
      enlace("Usar mi app de correo", `mailto:${para}?subject=${e(asunto)}&body=${e(cuerpo)}`, "btn-borde", false),
      copiar);
    abrir("m-correo");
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

  /* Logos */
  parte(() => {
  $(".logo img").src = C.imagenes.logo;
  $(".logo-pie img").src = C.imagenes.logoPie;
  });

  /* Logo animado: se arma por piezas al estar en Inicio */
  parte(() => {
    // Solo con el logo original; si suben otro desde el panel se muestra quieto
    if (C.imagenes.logo !== "img/logo.png" || quieto) return;
    const logo = $(".logo");
    ["simbolo", "iniciativa", "publicidad"].forEach(n => logo.append(crear("img", { src: `img/logo-${n}.png`, alt: "", className: `pieza ${n}` })));
    const piezas = $$(".pieza", logo);
    let fuera = false;
    const animar = () => {
      logo.classList.remove("animar");
      void logo.offsetWidth; // reinicia la animación
      logo.classList.add("animar");
    };
    // El logo completo queda como respaldo hasta que las tres piezas cargan
    Promise.all(piezas.map(p => p.decode())).then(() => {
      logo.classList.add("por-piezas");
      if (scrollY < 80) animar();
      addEventListener("scroll", () => {
        if (scrollY > 300) fuera = true;
        else if (scrollY < 20 && fuera) { fuera = false; animar(); }
      }, { passive: true });
    }).catch(() => {});
  });

  /* Portada en carrusel: imagen, collage de miniaturas y videos */
  parte(() => {
    // Primero el mosaico de fotos (o la imagen fija si no hay ninguna) y luego los videos
    const rutas = [C.miniaturas.length ? C.miniaturas : C.imagenes.hero, ...C.portadas];
    const caja = $("#diapos"), puntos = $("#puntos");
    caja.replaceChildren();
    const nodos = rutas.map((ruta, i) => {
      let n;
      if (Array.isArray(ruta)) {
        n = crear("div", { className: "mosaico" });
        const columnas = Math.ceil(Math.sqrt(ruta.length * 1.3));
        n.style.gridTemplateColumns = `repeat(${columnas}, 1fr)`;
        n.style.gridTemplateRows = `repeat(${Math.ceil(ruta.length / columnas)}, 1fr)`;
        ruta.forEach((foto, k) => {
          const b = crear("button", { type: "button" }, crear("img", { src: foto, alt: "" }));
          b.setAttribute("aria-label", `Ver foto ${k + 1}`);
          b.style.transitionDelay = `${k * 60}ms`;
          b.onclick = () => verFotos(ruta, k);
          n.append(b);
        });
      } else if (/\.(mp4|webm)$/.test(ruta)) {
        n = crear("video", { src: ruta, muted: true, playsInline: true, preload: "metadata", controls: quieto });
        if (ruta.startsWith("img/portada/")) n.poster = ruta.replace(/mp4$/, "jpg");
        // Los videos verticales se muestran completos, sin recortarlos
        n.addEventListener("loadedmetadata", () => n.classList.toggle("vertical", n.videoHeight > n.videoWidth));
      } else n = crear("img", { src: ruta, alt: i ? "" : "Trabajos de Iniciativa Publicidad" });
      caja.append(n);
      return n;
    });
    let actual = 0, reloj;
    const mostrar = i => {
      clearTimeout(reloj);
      void caja.offsetWidth; // para que las miniaturas entren animadas desde el inicio
      actual = i;
      nodos.forEach((n, k) => {
        n.classList.toggle("ver", k === i);
        if (n.tagName === "VIDEO" && k !== i) n.pause();
      });
      $$("button", puntos).forEach((b, k) => b.classList.toggle("ver", k === i));
      if (quieto) return;
      const n = nodos[i];
      let espera = Array.isArray(rutas[i]) ? Math.min(rutas[i].length * 60 + 4500, 9000) : 5000;
      if (n.tagName === "VIDEO") {
        n.currentTime = 0;
        n.play().catch(() => {});
        espera = Math.min(Math.max((n.duration || 8) * 1000, 6000), 15000);
        n.loop = true; // los videos cortos se repiten hasta que pasa la diapositiva
      }
      const seguir = () => {
        // Se detiene mientras hay una foto abierta
        if ($("dialog[open]")) reloj = setTimeout(seguir, 1000);
        else mostrar((actual + 1) % rutas.length);
      };
      if (rutas.length > 1) reloj = setTimeout(seguir, espera);
    };
    if (rutas.length > 1) rutas.forEach((_, i) => {
      const p = crear("button", { type: "button" });
      p.setAttribute("aria-label", `Diapositiva ${i + 1}`);
      p.onclick = () => mostrar(i);
      puntos.append(p);
    });
    mostrar(0);
  });

  /* Servicios: lista en columnas que entra desde la izquierda */
  parte(() => {
    const lista = $("#lista-servicios");
    C.servicios.forEach((s, i) => {
      const b = crear("button", { type: "button", textContent: s.titulo });
      b.onclick = () => {
        $("#s-ico").replaceChildren(...(s.imagen ? [crear("img", { src: s.imagen, alt: s.titulo })] : []));
        $("#s-tit").textContent = s.titulo;
        $("#s-txt").textContent = s.texto;
        $("#s-lista").replaceChildren(...s.incluye.map(t => crear("li", { textContent: t })));
        $("#s-cotizar").onclick = () => cotizar(s.titulo);
        abrir("m-servicio");
      };
      const li = crear("li", {}, b);
      li.style.transitionDelay = `${i * 70}ms`;
      lista.append(li);
      $("#sel-servicio").append(new Option(s.titulo));
    });
    $("#sel-servicio").append(new Option("Otro"));
    if (quieto || !("IntersectionObserver" in window)) return;
    lista.classList.add("espera");
    const ob = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      lista.classList.remove("espera");
      ob.disconnect();
    }, { threshold: .2 });
    ob.observe(lista);
  });

  /* Visor de fotos y videos, compartido por el collage y la fila de trabajos */
  let visibles = [], indice = 0;
  const pintarVisor = () => {
    $("#p-medio").replaceChildren(window.MEDIOS.visor(visibles[indice], "Trabajo realizado"));
    $("#g-ant").hidden = $("#g-sig").hidden = visibles.length < 2;
  };
  function verFotos(lista, i) { visibles = lista; indice = i; pintarVisor(); abrir("m-trabajo"); }
  parte(() => {
    const mover = d => { indice = (indice + d + visibles.length) % visibles.length; pintarVisor(); };
    $("#g-ant").onclick = () => mover(-1);
    $("#g-sig").onclick = () => mover(1);
    $("#m-trabajo").addEventListener("close", () => $("#p-medio").replaceChildren());
    $("#p-cotizar").onclick = () => {
      const enlace = new URL(visibles[indice], location.href).href;
      cotizar("Otro");
      form.elements.mensaje.value = `Quiero algo así: ${enlace}`;
    };
  });

  /* Nuestro trabajo: una sola fila de fotos y videos que se desliza */
  parte(() => {
    const M = window.MEDIOS, fotos = C.galeria, tira = $("#lista-trabajos");
    fotos.forEach((ruta, i) => {
      const b = crear("button", { type: "button", className: "trabajo" }, M.miniatura(ruta));
      b.setAttribute("aria-label", `Ver trabajo ${i + 1}`);
      if (M.esVideo(ruta)) b.append(crear("u", { textContent: "▶" }));
      b.onclick = () => verFotos(fotos, i);
      tira.append(b);
    });
    const girar = d => {
      if (!tira.firstElementChild) return;
      const paso = tira.firstElementChild.offsetWidth + 16;
      const fin = tira.scrollWidth - tira.clientWidth;
      let x = tira.scrollLeft + d * paso;
      if (d > 0 && tira.scrollLeft >= fin - 2) x = 0;
      if (d < 0 && tira.scrollLeft <= 2) x = fin;
      tira.scrollTo({ left: x, behavior: "smooth" });
    };
    $("#t-ant").onclick = () => girar(-1);
    $("#t-sig").onclick = () => girar(1);
    const revisar = () => ($("#t-ant").hidden = $("#t-sig").hidden = tira.scrollWidth <= tira.clientWidth + 2);
    revisar();
    addEventListener("resize", revisar);
    const caja = $(".tira-caja");
    if (!quieto) setInterval(() => {
      if (!caja.matches(":hover, :focus-within") && !document.hidden && !$("dialog[open]")) girar(1);
    }, 3500);
  });

  /* Misión, visión y objetivos */
  parte(() => {
  C.identidad.forEach(b => {
    const texto = crear("div", {}, crear("h2", { textContent: b.titulo }), crear("p", { textContent: b.texto }));
    if (b.puntos.length) texto.append(crear("ul", {}, ...b.puntos.map(t => crear("li", { textContent: t }))));
    $("#identidad").append(crear("article", { className: "revelar" }, texto, crear("img", { src: b.imagen, alt: b.titulo, loading: "lazy" })));
  });
  });

  /* Años de trayectoria, con conteo al aparecer */
  parte(() => {
    const total = Number(C.anios) || 14;
    $("#anios-sello").textContent = total;
    const n = $("#anios");
    n.textContent = total;
    if (quieto || !("IntersectionObserver" in window)) return;
    const ob = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      ob.disconnect();
      let i = 0;
      const t = setInterval(() => { n.textContent = ++i; if (i >= total) clearInterval(t); }, 80);
    }, { threshold: .5 });
    ob.observe(n);
  });

  /* Proceso, testimonios y preguntas */
  parte(() => {
  const pasos = $("#proceso");
  C.proceso.forEach((p, i) => {
    const li = crear("li", {}, crear("h3", { textContent: p.titulo }), crear("p", { textContent: p.texto }));
    li.style.transitionDelay = `${i * 450}ms`;
    pasos.append(li);
  });
  // Los pasos aparecen uno por uno al llegar a la sección
  if (!quieto && "IntersectionObserver" in window) {
    pasos.classList.add("espera");
    const ob = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      pasos.classList.remove("espera");
      ob.disconnect();
    }, { threshold: .3 });
    ob.observe(pasos);
  }
  C.testimonios.forEach(t => $("#lista-testimonios").append(crear("figure", {},
    crear("blockquote", { textContent: t.texto }), crear("figcaption", {}, crear("strong", { textContent: t.nombre }), crear("span", { textContent: t.empresa })))));
  $("#testimonios").hidden = !C.testimonios.length;
  C.preguntas.forEach(p => $("#lista-preguntas").append(crear("details", {}, crear("summary", { textContent: p.pregunta }), crear("p", { textContent: p.respuesta }))));
  $("#preguntas").hidden = !C.preguntas.length;
  $("#arriba").onclick = () => scrollTo({ top: 0, behavior: "smooth" });
  });

  /* Nosotros, redes y datos */
  parte(() => {
  C.nosotros.forEach(t => $("#txt-nosotros").append(crear("p", { textContent: t })));
  const nombres = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };
  Object.entries(nombres).forEach(([clave, nombre]) => {
    const url = C.redes[clave];
    if (!url) return; // solo se muestran las redes que existen
    const a = crear("a", { href: url, innerHTML: marca(clave), target: "_blank", rel: "noopener" });
    a.setAttribute("aria-label", nombre);
    $("#redes").append(a);
  });
  Object.assign($("#correo"), { textContent: C.correo, href: "mailto:" + C.correo });
  Object.assign($("#ciudad"), { textContent: [C.direccion, C.ciudad].filter(Boolean).join(", "), href: C.mapa });
  const flot = $("#wsp-flotante");
  flot.innerHTML = marca("whatsapp");
  flot.onclick = e => { e.preventDefault(); abrirWhatsapp(C.mensajeWhatsapp); };
  });

  /* Ubicación */
  parte(() => {
    const punto = /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/.exec(C.mapa || "");
    $("#direccion").textContent = [C.direccion, C.ciudad].filter(Boolean).join(" · ");
    $("#como-llegar").href = C.mapa;
    if (punto) $("#mapa-marco").src = `https://maps.google.com/maps?q=${punto[1]},${punto[2]}&z=17&hl=es&output=embed`;
    else $("#mapa-marco").hidden = true;
  });

  /* Formulario */
  parte(() => {
  const form = $("#form");
  const armar = () => {
    const d = Object.fromEntries(new FormData(form));
    return `Hola, soy ${d.nombre.trim()}.\nMe interesa: ${d.servicio}.\n${d.mensaje.trim()}`;
  };
  form.onsubmit = e => { e.preventDefault(); abrirWhatsapp(armar()); };
  $("#por-correo").onclick = () => {
    if (form.reportValidity()) escribirCorreo("Nuevo proyecto", armar());
  };
  $("#correo").onclick = ev => { ev.preventDefault(); escribirCorreo("Consulta desde la página web"); };
  });

  /* Menú móvil, sección activa y animaciones */
  hamb.onclick = () => hamb.setAttribute("aria-expanded", menu.classList.toggle("abierto"));
  $$("#menu a").forEach(a => a.addEventListener("click", cerrarMenu));
  const alDesplazar = () => {
    $("#cabecera").classList.toggle("sombra", scrollY > 10);
    let id = "inicio";
    $("#arriba").hidden = scrollY < 600;
    ["nosotros", "portafolio", "servicios"].forEach(s => { if ($("#" + s).getBoundingClientRect().top < innerHeight * .4) id = s; });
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
