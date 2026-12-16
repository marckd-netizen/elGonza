// Corre dentro de la página de VUCE (no en el mundo aislado de la extensión).
// Mientras la extensión trabaja (atributo data-elgonza-misma en <html>), lo que VUCE abriría en una ventana
// nueva se abre en la misma pestaña: Chrome bloquea las ventanas que no abre una persona con un clic.
(function () {
  const activo = () => document.documentElement && document.documentElement.getAttribute('data-elgonza-misma') === '1';
  const abrir = window.open;
  window.open = function (url) {
    if (activo() && url && url !== 'about:blank') {
      window.location.assign(url);
      return window;
    }
    return abrir.apply(this, arguments);
  };
  const enviar = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (activo() && this.target && this.target !== '_self') this.target = '_self';
    return enviar.apply(this, arguments);
  };
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (activo() && f && f.target && f.target !== '_self') f.target = '_self';
  }, true);
  // la extensión pide apretar un control con los manejadores de la propia página (jQuery)
  document.addEventListener('elgonza-clic', (e) => {
    const el = document.getElementById(String(e.detail || ''));
    if (!el) return;
    if (window.jQuery) window.jQuery(el).trigger('click'); else el.click();
  });
})();
