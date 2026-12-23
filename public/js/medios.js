// Fotos, videos subidos y enlaces de YouTube (lo usan la página y el panel)
(() => {
  const nodo = (tag, props) => Object.assign(document.createElement(tag), props);
  const idYoutube = r => /^https:\/\/youtu\.be\/([\w-]{11})$/.exec(r)?.[1];
  const esArchivoVideo = r => /\.(mp4|webm)$/.test(r);
  const esVideo = r => esArchivoVideo(r) || !!idYoutube(r);
  const url = r => (/^https:/.test(r) ? r : "/" + r);
  const miniatura = r => {
    if (esArchivoVideo(r)) return nodo("video", { src: url(r) + "#t=0.5", muted: true, preload: "metadata", playsInline: true });
    const id = idYoutube(r);
    return nodo("img", { src: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : url(r), alt: "", loading: "lazy" });
  };
  const visor = (r, titulo) => {
    const id = idYoutube(r);
    if (id) return nodo("iframe", { src: `https://www.youtube-nocookie.com/embed/${id}`, title: titulo, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true });
    if (esArchivoVideo(r)) return nodo("video", { src: url(r), controls: true, autoplay: true, playsInline: true });
    return nodo("img", { src: url(r), alt: titulo });
  };
  window.MEDIOS = { esVideo, miniatura, visor };
})();
