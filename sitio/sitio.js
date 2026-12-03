/* Sitio público de cada profesional, con reserva de turnos en el plan Agenda */
(function () {
  "use strict";
  var P = window.PROF;
  var sb = window.supabase.createClient(P.url, P.key);
  var app = document.getElementById("app");
  var DIAS = [["dom", "Domingo"], ["lun", "Lunes"], ["mar", "Martes"], ["mie", "Miércoles"], ["jue", "Jueves"], ["vie", "Viernes"], ["sab", "Sábado"]];
  var ORDEN = [1, 2, 3, 4, 5, 6, 0];
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function iso(d) { var x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); }
  function min(t) { var p = String(t || "0:0").split(":"); return +p[0] * 60 + +p[1]; }
  function hhmm(m) { return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function wa(n, txt) { var d = String(n || "").replace(/\D/g, ""); return d ? "https://wa.me/" + d + (txt ? "?text=" + encodeURIComponent(txt) : "") : ""; }

  var slug = new URLSearchParams(location.search).get("s") || (location.pathname.match(/^\/sitio\/([a-z0-9-]{3,60})/) || [])[1];

  async function cargar() {
    if (!slug) { app.innerHTML = '<p class="nada">Sitio no encontrado.</p>'; document.title = "Sitio no encontrado"; return; }
    var r = await sb.from("prof_sitios").select("*").eq("slug", slug).maybeSingle();
    if (!r.data) { app.innerHTML = '<p class="nada">Este sitio no está disponible.</p>'; document.title = "Sitio no disponible"; return; }
    pintar(r.data);
  }

  function pintar(s) {
    var pr = P.profesiones[s.profesion] || {};
    document.documentElement.style.setProperty("--c", pr.color || "#1f8f88");
    document.documentElement.style.setProperty("--s", pr.suave || "#eef6f5");
    var nombre = s.nombre || s.profesional || "Consultorio";
    var titulo = s.titulo || pr.titulo || nombre;
    document.title = nombre + (s.ciudad ? " · " + s.ciudad : "");
    var md = document.querySelector('meta[name="description"]'); md.content = (s.sobre_mi || titulo).slice(0, 155);
    if (s.estado !== "publicado") { var rb = document.createElement("meta"); rb.name = "robots"; rb.content = "noindex"; document.head.appendChild(rb); }
    var fotos = Array.isArray(s.fotos) ? s.fotos : [];
    var serv = Array.isArray(s.servicios) ? s.servicios.filter(function (x) { return x && x.nombre; }) : [];
    var hor = s.horarios || {};
    var agenda = s.plan === "agenda";
    var waUrl = wa(s.whatsapp, "Hola, vi tu sitio y quería hacer una consulta.");
    var hoyKey = DIAS[new Date().getDay()][0];
    var h = "";

    if (s.estado !== "publicado") h += '<div class="aviso"><b>Vista previa.</b> Solo la ves tú: el sitio todavía no está publicado.</div>';
    h += '<header class="nav"><div class="wrap"><a class="marca" href="#inicio">' + esc(nombre) + "</a><nav>" +
      (s.sobre_mi ? '<a href="#sobre">Sobre mí</a>' : "") + (serv.length ? '<a href="#servicios">Servicios</a>' : "") + '<a href="#contacto">Contacto</a>' +
      (agenda ? '<a class="btn" href="#reservar">Reservar turno</a>' : waUrl ? '<a class="btn" href="' + esc(waUrl) + '" target="_blank" rel="noopener">Escribir</a>' : "") + "</nav></div></header>";

    h += '<section class="hero" id="inicio"><div class="wrap"><div><span class="kicker">' + esc(pr.nombre || "") + (s.ciudad ? " · " + esc(s.ciudad) : "") + "</span><h1>" + esc(titulo) + '</h1><p class="lead">' + esc(s.profesional ? s.profesional + (s.nombre && s.nombre !== s.profesional ? " — " + s.nombre : "") : nombre) + '</p><div class="acts">' +
      (agenda ? '<a class="btn" href="#reservar">Reservar turno</a>' : "") + (waUrl ? '<a class="btn' + (agenda ? " btn--line" : "") + '" href="' + esc(waUrl) + '" target="_blank" rel="noopener">Escribir por WhatsApp</a>' : "") +
      "</div></div>" + (fotos[0] ? '<div class="hero__foto"><img src="' + esc(fotos[0].url) + '" alt="' + esc(s.profesional || nombre) + '"></div>' : '<div class="hero__foto hero__foto--vacia" aria-hidden="true">' + esc(nombre.charAt(0)) + "</div>") + "</div></section>";

    if (s.sobre_mi) {
      h += '<section class="sec" id="sobre"><div class="wrap sobre"><div><span class="kicker">Sobre mí</span><h2>' + esc(s.profesional || nombre) + "</h2></div><div><p>" + esc(s.sobre_mi) + "</p></div></div></section>";
    }
    if (serv.length) {
      h += '<section class="sec sec--alt" id="servicios"><div class="wrap"><span class="kicker">Servicios</span><h2>Cómo puedo ayudarte</h2><div class="servicios">' +
        serv.map(function (x) { return '<div class="serv"><b>' + esc(x.nombre) + "</b>" + (x.precio ? "<span>" + esc(x.precio) + "</span>" : "") + "</div>"; }).join("") + "</div>" +
        (fotos.length > 1 ? '<div class="galeria">' + fotos.slice(1).map(function (f) { return '<img src="' + esc(f.url) + '" alt="" loading="lazy">'; }).join("") + "</div>" : "") + "</div></section>";
    }
    if (agenda) {
      h += '<section class="sec" id="reservar"><div class="wrap"><span class="kicker">Turnos online</span><h2>Reserva tu turno</h2><p class="muted">Elige el día y el horario. Te confirmo por WhatsApp.</p><div class="reserva"><div class="box"><h3>1. Día y horario</h3><div class="dias" data-dias></div><div class="horarios" data-horas></div></div>' +
        '<div class="box"><h3>2. Tus datos</h3><form data-res novalidate>' + (serv.length ? '<label>Motivo<select name="servicio">' + serv.map(function (x) { return "<option>" + esc(x.nombre) + "</option>"; }).join("") + "</select></label>" : "") +
        '<label>Nombre y apellido<input name="nombre" maxlength="120" autocomplete="name" required></label><label>Teléfono / WhatsApp<input name="telefono" maxlength="30" inputmode="tel" autocomplete="tel" required></label>' +
        '<p class="muted" data-sel>Elige un horario.</p><button class="btn" type="submit" disabled>Confirmar reserva</button><p class="msg" data-m role="status"></p></form></div></div></div></section>';
    }

    var horasTabla = ORDEN.map(function (i) { var d = DIAS[i], x = hor[d[0]]; var abre = x ? x.abre : (i >= 1 && i <= 5); return '<tr class="' + (d[0] === hoyKey ? "hoy" : "") + '"><td>' + d[1] + "</td><td>" + (abre ? esc((x && x.desde) || "09:00") + " – " + esc((x && x.hasta) || "18:00") : "Cerrado") + "</td></tr>"; }).join("");
    var mapa = s.direccion ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.direccion + ", " + (s.ciudad || "") + ", " + (s.pais || "")) : "";
    h += '<section class="sec sec--alt" id="contacto"><div class="wrap"><span class="kicker">Contacto</span><h2>Dónde y cuándo</h2><div class="info"><div class="box"><h3>Horarios</h3><table class="horas">' + horasTabla + '</table></div><div class="box"><h3>Contacto</h3>' +
      (s.direccion ? "<p>" + esc(s.direccion) + (s.ciudad ? "<br>" + esc(s.ciudad) : "") + '<br><a href="' + esc(mapa) + '" target="_blank" rel="noopener">Ver en el mapa</a></p>' : "") +
      (s.whatsapp ? '<p>WhatsApp: <a href="' + esc(waUrl) + '" target="_blank" rel="noopener">' + esc(s.whatsapp) + "</a></p>" : "") +
      (s.email_contacto ? '<p>Email: <a href="mailto:' + esc(s.email_contacto) + '">' + esc(s.email_contacto) + "</a></p>" : "") + "</div></div></div></section>";

    h += '<section class="sec cta"><div class="wrap"><h2>¿Hablamos?</h2><p>Escríbeme y coordinamos tu consulta.</p>' + (agenda ? '<a class="btn" href="#reservar">Reservar turno</a>' : waUrl ? '<a class="btn" href="' + esc(waUrl) + '" target="_blank" rel="noopener">Escribir por WhatsApp</a>' : "") + "</div></section>";
    h += '<footer><div class="wrap"><span>© ' + new Date().getFullYear() + " " + esc(nombre) + '</span><span>Sitio hecho por <a href="https://profesionales.umartidigital.com/" target="_blank" rel="noopener">Umarti Digital Profesionales</a></span></div></footer>';
    if (waUrl) h += '<a class="wa" href="' + esc(waUrl) + '" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg></a>';
    app.innerHTML = h;
    if (agenda) reservas(s, hor, waUrl);
  }

  function reservas(s, hor, waUrl) {
    var paso = s.turno_min || 30, cajaD = document.querySelector("[data-dias]"), cajaH = document.querySelector("[data-horas]");
    var f = document.querySelector("[data-res]"), sel = { fecha: null, hora: null };
    var dias = [], d = new Date();
    for (var i = 0; dias.length < 14 && i < 60; i++) {
      var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i), k = DIAS[x.getDay()][0], hx = hor[k];
      var abre = hx ? hx.abre : (x.getDay() >= 1 && x.getDay() <= 5);
      if (abre) dias.push(x);
    }
    if (!dias.length) { cajaD.innerHTML = '<p class="muted">No hay días disponibles por ahora.</p>'; return; }
    cajaD.innerHTML = dias.map(function (x) { return '<button type="button" class="dia" data-f="' + iso(x) + '"><small>' + x.toLocaleDateString("es-AR", { weekday: "short" }) + "</small><b>" + x.getDate() + "</b><small>" + x.toLocaleDateString("es-AR", { month: "short" }) + "</small></button>"; }).join("");

    async function elegirDia(fe) {
      sel.fecha = fe; sel.hora = null; actualizar();
      Array.prototype.forEach.call(cajaD.children, function (b) { b.classList.toggle("on", b.getAttribute("data-f") === fe); });
      cajaH.innerHTML = '<p class="muted">Buscando horarios…</p>';
      var dt = new Date(fe + "T12:00:00"), hx = hor[DIAS[dt.getDay()][0]] || {};
      var ini = min(hx.desde || "09:00"), fin = min(hx.hasta || "18:00");
      var r = s.estado === "publicado" ? await sb.rpc("prof_ocupados", { p_slug: s.slug, p_fecha: fe }) : { data: [] };
      var ocup = (r.data || []).map(function (t) { return String(t.prof_ocupados || t).slice(0, 5); });
      var ahora = new Date(), esHoy = fe === iso(ahora), mAhora = ahora.getHours() * 60 + ahora.getMinutes() + 60;
      var slots = [];
      for (var m = ini; m + paso <= fin; m += paso) slots.push(m);
      cajaH.innerHTML = slots.length ? slots.map(function (m) { var t = hhmm(m), no = ocup.indexOf(t) >= 0 || (esHoy && m < mAhora); return '<button type="button" class="hora" data-h="' + t + '"' + (no ? " disabled" : "") + ">" + t + "</button>"; }).join("") : '<p class="muted">Sin horarios ese día.</p>';
    }
    function actualizar() {
      if (!f.querySelector("[data-sel]")) return;
      f.querySelector("[data-sel]").textContent = sel.fecha && sel.hora ? "Turno: " + new Date(sel.fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }) + " a las " + sel.hora + " h." : "Elige un horario.";
      f.querySelector("button").disabled = !(sel.fecha && sel.hora);
    }
    cajaD.addEventListener("click", function (ev) { var b = ev.target.closest("[data-f]"); if (b) elegirDia(b.getAttribute("data-f")); });
    cajaH.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-h]"); if (!b || b.disabled) return;
      sel.hora = b.getAttribute("data-h");
      Array.prototype.forEach.call(cajaH.children, function (x) { x.classList.toggle("on", x === b); });
      actualizar();
    });
    f.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var m = f.querySelector("[data-m]"); m.className = "msg"; m.textContent = "";
      if (s.estado !== "publicado") { m.textContent = "Es una vista previa: las reservas se activan al publicar."; return; }
      var nom = f.nombre.value.trim(), tel = f.telefono.value.trim();
      if (nom.length < 2 || tel.replace(/\D/g, "").length < 6) { m.textContent = "Completa tu nombre y un teléfono válido."; return; }
      var b = f.querySelector("button"); b.disabled = true;
      var r = await sb.rpc("prof_reservar", { p_slug: s.slug, p_fecha: sel.fecha, p_hora: sel.hora, p_servicio: f.servicio ? f.servicio.value : "", p_nombre: nom, p_telefono: tel });
      if (r.error) {
        b.disabled = false;
        m.textContent = /ocupado/.test(r.error.message) ? "Ese horario se acaba de ocupar. Elige otro." : "No se pudo reservar. Prueba de nuevo o escríbeme por WhatsApp.";
        if (/ocupado/.test(r.error.message)) elegirDia(sel.fecha);
        return;
      }
      var txt = "Hola, reservé un turno desde tu sitio para el " + sel.fecha.split("-").reverse().join("/") + " a las " + sel.hora + " h. Soy " + nom + ".";
      f.innerHTML = '<h3>¡Listo, ' + esc(nom.split(" ")[0]) + "!</h3><p>Tu turno quedó reservado para el " + esc(new Date(sel.fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })) + " a las " + esc(sel.hora) + " h. Te confirmo por WhatsApp.</p>" + (waUrl ? '<a class="btn" href="' + esc(wa(s.whatsapp, txt)) + '" target="_blank" rel="noopener">Avisar por WhatsApp</a>' : "");
    });
    elegirDia(iso(dias[0]));
  }

  cargar();
})();
