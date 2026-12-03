/* Panel de Umarti Digital Profesionales: cliente y administrador */
(function () {
  "use strict";
  var P = window.PROF;
  var sb = window.supabase.createClient(P.url, P.key);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DIAS = [["lun", "Lunes"], ["mar", "Martes"], ["mie", "Miércoles"], ["jue", "Jueves"], ["vie", "Viernes"], ["sab", "Sábado"], ["dom", "Domingo"]];
  var PASOS = ["Tus datos", "Armado", "Revisión", "Publicado"];
  var PASO_DE = { datos: 0, armado: 1, cambios: 1, aprobacion: 2, publicado: 3, pausado: 3 };
  var PLANES = { estandar: "Estándar", agenda: "Estándar + Agenda" };
  var EST_ADMIN = { datos: "Cargando datos", armado: "Para armar", aprobacion: "En revisión", cambios: "Con cambios", publicado: "Publicado", pausado: "Pausado" };
  var yo = null;

  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(t) { var el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 3200); }
  function fecha(d) { if (!d) return "—"; var x = new Date(d.length === 10 ? d + "T12:00:00" : d); return x.toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" }); }
  function fechaCorta(d) { var x = new Date(d + "T12:00:00"); return x.toLocaleDateString("es-AR", { weekday: "short", day: "2-digit", month: "short" }); }
  function hoy() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function urlSitio(s) { return P.sitioBase + encodeURIComponent(s.slug); }
  function prof(s) { return P.profesiones[s.profesion] || { nombre: s.profesion, color: "#17BBBD" }; }
  function tag(e) { return '<span class="tag tag--' + esc(e) + '">' + esc(EST_ADMIN[e] || e) + "</span>"; }
  function errTxt(e) { var m = (e && (e.message || e.error || e)) + ""; return m.replace(/^.*?:\s*/, "") || "Algo salió mal. Prueba de nuevo."; }
  function mostrar(id) { ["#v-login", "#v-cliente", "#v-admin"].forEach(function (v) { $(v).hidden = v !== id; }); }

  /* ---------------- Sesión ---------------- */
  async function iniciar() {
    var r = await sb.auth.getSession();
    var ses = r.data.session;
    if (!ses) { $("#user").hidden = true; mostrar("#v-login"); return; }
    yo = ses.user;
    $("#userMail").textContent = yo.email;
    $("#user").hidden = false;
    var adm = await sb.rpc("prof_es_admin");
    if (adm.data === true) { await admin(); } else { await cliente(); }
  }

  $("#fLogin").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var msg = $("#lMsg"); msg.className = "msg"; msg.textContent = "";
    var email = $("#lEmail").value.trim(), pass = $("#lPass").value;
    if (!email || !pass) { msg.textContent = "Completa tu email y tu contraseña."; return; }
    var b = ev.target.querySelector("button"); b.disabled = true;
    var r = await sb.auth.signInWithPassword({ email: email, password: pass });
    b.disabled = false;
    if (r.error) { msg.textContent = "El email o la contraseña no coinciden."; return; }
    iniciar();
  });
  $("#salir").addEventListener("click", async function () { await sb.auth.signOut(); location.reload(); });

  /* ---------------- Formulario del sitio (cliente y admin) ---------------- */
  function formSitio(box, s, opt) {
    opt = opt || {};
    var pr = prof(s);
    var serv = Array.isArray(s.servicios) && s.servicios.length ? s.servicios.slice() : [{ nombre: pr.servicio || "", precio: "" }];
    var hor = s.horarios && typeof s.horarios === "object" ? s.horarios : {};
    var fotos = Array.isArray(s.fotos) ? s.fotos.slice() : [];
    var h = "";
    h += '<div class="card"><h3>Datos principales</h3><div class="grid2">';
    h += '<label>Nombre del consultorio o estudio<input name="nombre" maxlength="120" value="' + esc(s.nombre) + '"></label>';
    h += '<label>Profesional<input name="profesional" maxlength="120" value="' + esc(s.profesional) + '" placeholder="Ej.: Dra. Ana López"></label>';
    h += "</div>";
    h += '<label>Frase principal<input name="titulo" maxlength="160" value="' + esc(s.titulo) + '" placeholder="' + esc(pr.titulo || "") + '"><span class="hint">Es lo primero que se lee en tu sitio. Si la dejas vacía uso una sugerida.</span></label>';
    h += '<label>Sobre mí<textarea name="sobre_mi" maxlength="2000" placeholder="Tu experiencia, cómo trabajas y qué te diferencia.">' + esc(s.sobre_mi) + "</textarea></label></div>";

    h += '<div class="card"><h3>Contacto y ubicación</h3><div class="grid2">';
    h += '<label>WhatsApp<input name="whatsapp" maxlength="30" inputmode="tel" value="' + esc(s.whatsapp) + '" placeholder="+54 9 11 1234 5678"></label>';
    h += '<label>Email de contacto<input name="email_contacto" type="email" maxlength="120" value="' + esc(s.email_contacto) + '"></label>';
    h += '<label>Dirección<input name="direccion" maxlength="200" value="' + esc(s.direccion) + '" placeholder="Calle, número, piso"></label>';
    h += '<label>Ciudad<input name="ciudad" maxlength="80" value="' + esc(s.ciudad) + '"></label>';
    h += '<label>País<input name="pais" maxlength="60" value="' + esc(s.pais || "Argentina") + '"></label>';
    h += "</div></div>";

    h += '<div class="card"><h3>Servicios</h3><p class="muted small">El precio es opcional. Si no quieres mostrarlo, déjalo vacío.</p><div class="rowlist" data-serv></div><button type="button" class="btn btn--ghost btn--small" data-addserv>Agregar servicio</button></div>';

    h += '<div class="card"><h3>Horarios de atención</h3><div class="hours">';
    DIAS.forEach(function (d) {
      var x = hor[d[0]] || {};
      var abre = d[0] === "sab" || d[0] === "dom" ? !!x.abre : x.abre !== false;
      h += '<label style="margin:0;display:flex;gap:8px;align-items:center"><input type="checkbox" data-dia="' + d[0] + '"' + (abre ? " checked" : "") + ' style="width:auto;margin:0">' + d[1] + "</label>";
      h += '<input type="time" data-desde="' + d[0] + '" value="' + esc(x.desde || "09:00") + '" aria-label="' + d[1] + ' desde">';
      h += '<input type="time" data-hasta="' + d[0] + '" value="' + esc(x.hasta || "18:00") + '" aria-label="' + d[1] + ' hasta">';
    });
    h += "</div>";
    if (s.plan === "agenda") {
      h += '<label style="margin-top:16px;max-width:260px">Duración de cada turno<select name="turno_min">' + [15, 20, 30, 45, 60, 90].map(function (m) { return '<option value="' + m + '"' + ((s.turno_min || 30) === m ? " selected" : "") + ">" + m + " minutos</option>"; }).join("") + "</select></label>";
    }
    h += "</div>";

    h += '<div class="card"><h3>Fotos</h3><p class="muted small">Tu foto de perfil, el consultorio o tu equipo. Hasta 8 imágenes, de 8 MB como máximo cada una.</p><div class="fotos" data-fotos></div>';
    h += '<label class="drop">Subir fotos<input type="file" accept="image/jpeg,image/png,image/webp" multiple data-subir></label></div>';

    h += '<div class="card"><h3>Estilo</h3><label>¿Cómo quieres que se vea tu sitio?<textarea name="estilo" maxlength="500" placeholder="Colores que te gustan, sitios que te inspiran, el tono que buscas (cercano, formal…).">' + esc(s.estilo) + "</textarea></label></div>";
    box.innerHTML = h;

    function pintarServ() {
      var c = $("[data-serv]", box);
      c.innerHTML = serv.map(function (x, i) {
        return '<div class="svc"><label>Servicio<input data-sn="' + i + '" maxlength="80" value="' + esc(x.nombre) + '"></label><label>Precio<input data-sp="' + i + '" maxlength="20" value="' + esc(x.precio) + '"></label><button type="button" class="btn btn--ghost btn--small" data-delserv="' + i + '" aria-label="Quitar servicio">Quitar</button></div>';
      }).join("");
    }
    function leerServ() { serv = serv.map(function (x, i) { return { nombre: ($('[data-sn="' + i + '"]', box) || {}).value || "", precio: ($('[data-sp="' + i + '"]', box) || {}).value || "" }; }); }
    function pintarFotos() {
      $("[data-fotos]", box).innerHTML = fotos.map(function (f, i) { return '<div class="foto"><img src="' + esc(f.url) + '" alt=""><button type="button" data-delfoto="' + i + '" aria-label="Quitar foto">×</button></div>'; }).join("");
    }
    pintarServ(); pintarFotos();

    box.addEventListener("click", async function (ev) {
      var t = ev.target;
      if (t.hasAttribute("data-addserv")) { leerServ(); serv.push({ nombre: "", precio: "" }); pintarServ(); }
      if (t.hasAttribute("data-delserv")) { leerServ(); serv.splice(+t.getAttribute("data-delserv"), 1); pintarServ(); }
      if (t.hasAttribute("data-delfoto")) {
        var i = +t.getAttribute("data-delfoto"), f = fotos[i];
        fotos.splice(i, 1); pintarFotos();
        if (f && f.path) sb.storage.from(P.bucket).remove([f.path]);
      }
    });
    $("[data-subir]", box).addEventListener("change", async function (ev) {
      var files = Array.prototype.slice.call(ev.target.files || []);
      for (var k = 0; k < files.length; k++) {
        if (fotos.length >= 8) { toast("Puedes subir hasta 8 fotos."); break; }
        var f = files[k];
        if (f.size > 8 * 1024 * 1024) { toast(f.name + " supera los 8 MB."); continue; }
        var ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        var path = (opt.carpeta || s.owner) + "/" + Date.now() + "-" + k + "." + ext;
        toast("Subiendo " + f.name + "…");
        var up = await sb.storage.from(P.bucket).upload(path, f, { contentType: f.type, upsert: false });
        if (up.error) { toast("No se pudo subir " + f.name); continue; }
        fotos.push({ url: sb.storage.from(P.bucket).getPublicUrl(path).data.publicUrl, path: path });
        pintarFotos();
      }
      ev.target.value = "";
      toast("Fotos listas. Recuerda guardar.");
    });

    return function leer() {
      leerServ();
      var o = {};
      $$("[name]", box).forEach(function (el) { o[el.name] = el.value.trim(); });
      o.servicios = serv.filter(function (x) { return x.nombre.trim(); }).map(function (x) { return { nombre: x.nombre.trim(), precio: x.precio.trim() }; });
      var hh = {};
      DIAS.forEach(function (d) { hh[d[0]] = { abre: $('[data-dia="' + d[0] + '"]', box).checked, desde: $('[data-desde="' + d[0] + '"]', box).value, hasta: $('[data-hasta="' + d[0] + '"]', box).value }; });
      o.horarios = hh;
      o.fotos = fotos;
      if (o.turno_min) o.turno_min = parseInt(o.turno_min, 10);
      return o;
    };
  }

  function faltantes(s) {
    var f = [];
    if (!s.nombre) f.push("nombre del consultorio o estudio");
    if (!s.profesional) f.push("nombre del profesional");
    if (!s.whatsapp && !s.email_contacto) f.push("un WhatsApp o email de contacto");
    if (!Array.isArray(s.servicios) || !s.servicios.length) f.push("al menos un servicio");
    if (!s.sobre_mi) f.push("el texto sobre ti");
    return f;
  }

  /* ---------------- Panel del cliente ---------------- */
  var C = { s: null, tab: "estado" };

  async function cliente() {
    mostrar("#v-cliente");
    var r = await sb.from("prof_sitios").select("*").eq("owner", yo.id).limit(1).maybeSingle();
    if (!r.data) {
      $("#cNombre").textContent = "Tu cuenta todavía no tiene un sitio";
      $("#cSteps").innerHTML = ""; $("#cTabs").innerHTML = "";
      $("#t-estado").innerHTML = '<div class="card"><p>Escríbeme a hola@umartidigital.com y lo resolvemos.</p></div>';
      return;
    }
    C.s = r.data;
    pintarCliente();
  }

  function pintarCliente() {
    var s = C.s, pr = prof(s);
    $("#cProfesion").textContent = pr.nombre + " · Plan " + (PLANES[s.plan] || s.plan);
    $("#cNombre").textContent = s.nombre || "Mi sitio";
    var paso = PASO_DE[s.estado];
    $("#cSteps").innerHTML = PASOS.map(function (p, i) { return '<li class="' + (i < paso || (i === 3 && s.estado === "publicado") ? "done" : i === paso ? "now" : "") + '">' + p + "</li>"; }).join("");
    var tabs = [["estado", "Estado"], ["sitio", "Mi sitio"]];
    if (s.plan === "agenda") tabs.push(["agenda", "Agenda"]);
    tabs.push(["cuenta", "Cuenta"]);
    if (!tabs.some(function (t) { return t[0] === C.tab; })) C.tab = "estado";
    $("#cTabs").innerHTML = tabs.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" class="' + (t[0] === C.tab ? "on" : "") + '">' + t[1] + "</button>"; }).join("");
    ["estado", "sitio", "agenda", "cuenta"].forEach(function (t) { $("#t-" + t).hidden = t !== C.tab; });
    ({ estado: tabEstado, sitio: tabSitio, agenda: tabAgenda, cuenta: tabCuenta })[C.tab]();
  }
  $("#cTabs").addEventListener("click", function (ev) { var t = ev.target.getAttribute("data-tab"); if (t) { C.tab = t; pintarCliente(); } });

  async function recargar() { var r = await sb.from("prof_sitios").select("*").eq("id", C.s.id).single(); if (r.data) C.s = r.data; pintarCliente(); }

  async function tabEstado() {
    var s = C.s, box = $("#t-estado"), h = "";
    if (s.estado === "datos") {
      var f = faltantes(s);
      h += '<div class="card card--accent"><h2>Completa los datos de tu sitio</h2><p>Con esta información armo tu sitio. Puedes guardar y volver cuando quieras.</p>';
      h += f.length ? '<p class="muted">Te falta: ' + esc(f.join(", ")) + ".</p>" : '<p class="msg ok">Ya está todo lo necesario.</p>';
      h += '<div class="actions"><button class="btn btn--ghost" data-ir="sitio">Completar mis datos</button><button class="btn" data-enviar' + (f.length ? " disabled" : "") + ">Enviar para armar mi sitio</button></div></div>";
    } else if (s.estado === "armado" || s.estado === "cambios") {
      h += '<div class="card card--accent"><h2>' + (s.estado === "armado" ? "Estoy armando tu sitio" : "Estoy aplicando tus cambios") + '</h2><p>Te aviso apenas esté listo para revisar. Mientras tanto puedes seguir sumando fotos o ajustando tus datos.</p><div class="actions"><button class="btn btn--ghost" data-ir="sitio">Ver mis datos</button></div></div>';
    } else if (s.estado === "aprobacion") {
      h += '<div class="card card--accent"><h2>Tu sitio está listo para revisar</h2><p>Míralo con calma. Si está todo bien, apruébalo y lo publico. Si quieres ajustar algo, cuéntame qué.</p>';
      h += '<div class="actions"><a class="btn btn--dark" href="' + esc(urlSitio(s)) + '" target="_blank" rel="noopener">Ver vista previa</a><button class="btn" data-aprobar>Aprobar y publicar</button></div>';
      h += '<label style="margin-top:20px">¿Qué te gustaría cambiar?<textarea data-cambio maxlength="2000" placeholder="Ej.: cambiar la foto principal, agregar un servicio, otro color…"></textarea></label><button class="btn btn--ghost" data-pedir>Pedir cambios</button></div>';
    } else if (s.estado === "publicado") {
      var dir = s.dominio ? "https://" + s.dominio.replace(/^https?:\/\//, "") : urlSitio(s);
      h += '<div class="card card--accent"><h2>Tu sitio está publicado</h2><p>' + (s.dominio ? "Tu dirección: <b>" + esc(s.dominio) + "</b>" : "Estoy conectando tu dominio. Mientras tanto puedes verlo acá.") + '</p><div class="actions"><a class="btn btn--dark" href="' + esc(dir) + '" target="_blank" rel="noopener">Ver mi sitio</a></div></div>';
      h += '<div class="card"><h3>Pedir un cambio</h3><p class="muted small">Textos, fotos, servicios o lo que necesites. Lo reviso y te aviso.</p><textarea data-cambio maxlength="2000"></textarea><div class="actions" style="margin-top:10px"><button class="btn btn--ghost" data-pedir>Enviar pedido</button></div></div>';
    } else {
      h += '<div class="card"><h2>Tu sitio está pausado</h2><p>Escríbeme a hola@umartidigital.com para reactivarlo.</p></div>';
    }
    var sol = await sb.from("prof_solicitudes").select("*").eq("sitio_id", s.id).order("creado", { ascending: false }).limit(20);
    if (sol.data && sol.data.length) {
      h += '<div class="card"><h3>Tus pedidos</h3>' + sol.data.map(function (x) { return '<p style="margin:0 0 12px"><span class="tag tag--' + (x.estado === "resuelta" ? "publicado" : "pendiente") + '">' + (x.estado === "resuelta" ? "Resuelto" : "En curso") + '</span> <small class="muted">' + fecha(x.creado) + "</small><br>" + esc(x.texto) + "</p>"; }).join("") + "</div>";
    }
    box.innerHTML = h;
  }

  $("#t-estado").addEventListener("click", async function (ev) {
    var t = ev.target;
    if (t.getAttribute("data-ir")) { C.tab = t.getAttribute("data-ir"); pintarCliente(); return; }
    var acc = t.hasAttribute("data-enviar") ? "enviar_datos" : t.hasAttribute("data-aprobar") ? "aprobar" : t.hasAttribute("data-pedir") ? "pedir_cambios" : null;
    if (!acc) return;
    var com = "";
    if (acc === "pedir_cambios") { com = ($("[data-cambio]", this) || {}).value || ""; if (com.trim().length < 3) { toast("Cuéntame qué te gustaría cambiar."); return; } }
    t.disabled = true;
    var r = await sb.rpc("prof_avanzar", { accion: acc, comentario: com });
    t.disabled = false;
    if (r.error) { toast(errTxt(r.error)); return; }
    toast(acc === "enviar_datos" ? "¡Listo! Ya empiezo a armar tu sitio." : acc === "aprobar" ? "¡Aprobado! Tu sitio queda publicado." : "Recibí tu pedido.");
    recargar();
  });

  function tabSitio() {
    var box = $("#t-sitio");
    box.innerHTML = '<div data-form></div><div class="card"><div class="actions"><button class="btn" data-guardar>Guardar cambios</button>' + (C.s.estado === "datos" ? '<span class="muted small">Cuando esté todo, envíalo desde la pestaña Estado.</span>' : "") + "</div></div>";
    var leer = formSitio($("[data-form]", box), C.s, { carpeta: yo.id });
    $("[data-guardar]", box).onclick = async function () {
      this.disabled = true;
      var r = await sb.rpc("prof_guardar_sitio", { p: leer() });
      this.disabled = false;
      if (r.error) { toast(errTxt(r.error)); return; }
      toast("Guardado.");
      var x = await sb.from("prof_sitios").select("*").eq("id", C.s.id).single(); if (x.data) C.s = x.data;
      $("#cNombre").textContent = C.s.nombre || "Mi sitio";
    };
  }

  async function listaTurnos(sitioId, box) {
    var r = await sb.from("prof_turnos").select("*").eq("sitio_id", sitioId).gte("fecha", hoy()).order("fecha").order("hora").limit(200);
    var t = r.data || [];
    if (!t.length) { box.innerHTML = '<p class="muted">No hay turnos próximos.</p>'; return; }
    box.innerHTML = '<div class="agenda">' + t.map(function (x) {
      return '<div class="ap"><div class="t">' + esc(String(x.hora).slice(0, 5)) + "<small>" + esc(fechaCorta(x.fecha)) + '</small></div><div class="who"><b>' + esc(x.nombre) + "</b><small>" + esc(x.servicio || "") + " · " + esc(x.telefono) + '</small></div><div class="acts"><span class="tag tag--' + esc(x.estado) + '">' + ({ pendiente: "Pendiente", confirmado: "Confirmado", cancelado: "Cancelado" }[x.estado] || esc(x.estado)) + "</span>" +
        (x.estado === "pendiente" ? '<button class="btn btn--small" data-turno="' + x.id + '" data-e="confirmado">Confirmar</button>' : "") +
        (x.estado !== "cancelado" ? '<a class="btn btn--ghost btn--small" target="_blank" rel="noopener" href="https://wa.me/' + esc(String(x.telefono).replace(/\D/g, "")) + '">WhatsApp</a><button class="btn btn--ghost btn--small" data-turno="' + x.id + '" data-e="cancelado">Cancelar</button>' : "") +
        "</div></div>";
    }).join("") + "</div>";
  }
  async function cambiarTurno(ev, recarga) {
    var b = ev.target.closest("[data-turno]"); if (!b) return;
    b.disabled = true;
    var r = await sb.from("prof_turnos").update({ estado: b.getAttribute("data-e") }).eq("id", b.getAttribute("data-turno"));
    if (r.error) { toast(errTxt(r.error)); b.disabled = false; return; }
    toast(b.getAttribute("data-e") === "confirmado" ? "Turno confirmado." : "Turno cancelado.");
    recarga();
  }

  function tabAgenda() {
    var s = C.s, box = $("#t-agenda");
    box.innerHTML = '<div class="card"><h2>Próximos turnos</h2><p class="muted small">' + (s.estado === "publicado" ? "Tus pacientes y clientes reservan desde tu sitio. Confirma o cancela cada turno; para avisarles, usa el botón de WhatsApp." : "La agenda se activa cuando tu sitio esté publicado.") + '</p><div data-lista></div></div>';
    var l = $("[data-lista]", box);
    listaTurnos(s.id, l);
    box.onclick = function (ev) { cambiarTurno(ev, function () { listaTurnos(s.id, l); }); };
  }

  function tabCuenta() {
    var s = C.s;
    $("#t-cuenta").innerHTML = '<div class="card"><h2>Tu cuenta</h2>' +
      "<p><b>Email de ingreso:</b> " + esc(yo.email) + "<br><b>Plan:</b> " + esc(PLANES[s.plan] || s.plan) + (s.plan === "estandar" ? " (USD 20 al mes, dominio incluido)" : "") + "<br><b>Dominio:</b> " + esc(s.dominio || "Lo defino contigo antes de publicar") + "<br><b>Alta:</b> " + fecha(s.creado) + "</p>" +
      (s.plan === "estandar" ? '<p class="muted small">¿Quieres que tus pacientes o clientes reserven turnos desde tu sitio? Pídeme sumar la agenda online.</p>' : "") +
      '</div><div class="card"><h3>Cambiar contraseña</h3><label>Nueva contraseña<input type="password" data-np minlength="8" autocomplete="new-password"><span class="hint">Mínimo 8 caracteres.</span></label><button class="btn btn--ghost" data-cp>Cambiar contraseña</button></div>';
    $("[data-cp]").onclick = async function () {
      var np = $("[data-np]").value;
      if (np.length < 8) { toast("La contraseña necesita al menos 8 caracteres."); return; }
      var r = await sb.auth.updateUser({ password: np });
      toast(r.error ? errTxt(r.error) : "Contraseña actualizada.");
      if (!r.error) $("[data-np]").value = "";
    };
  }

  /* ---------------- Panel del administrador ---------------- */
  var A = { lista: [], filtro: "todos", abiertas: {} };

  async function admin() {
    mostrar("#v-admin");
    var r = await sb.from("prof_sitios").select("*").order("creado", { ascending: false });
    A.lista = r.data || [];
    var so = await sb.from("prof_solicitudes").select("sitio_id").eq("estado", "abierta");
    A.abiertas = {}; (so.data || []).forEach(function (x) { A.abiertas[x.sitio_id] = (A.abiertas[x.sitio_id] || 0) + 1; });
    pintarAdmin();
  }

  function pintarAdmin() {
    var L = A.lista, cnt = function (f) { return L.filter(f).length; };
    var abiertas = Object.keys(A.abiertas).reduce(function (a, k) { return a + A.abiertas[k]; }, 0);
    $("#aKpis").innerHTML = [
      [L.length, "Clientes"], [cnt(function (s) { return s.estado === "publicado"; }), "Publicados"],
      [cnt(function (s) { return s.estado === "armado" || s.estado === "cambios"; }), "Para armar o ajustar"],
      [cnt(function (s) { return s.estado === "aprobacion"; }), "Esperando aprobación"], [abiertas, "Pedidos abiertos"],
      [cnt(function (s) { return s.estado === "publicado"; }) * 20, "USD por mes (estimado)"]
    ].map(function (k) { return "<div><b>" + k[0] + "</b><small>" + k[1] + "</small></div>"; }).join("");
    var f = [["todos", "Todos"]].concat(Object.keys(EST_ADMIN).map(function (e) { return [e, EST_ADMIN[e]]; }));
    $("#aFiltros").innerHTML = f.map(function (x) { return '<button type="button" class="chip' + (A.filtro === x[0] ? " on" : "") + '" data-f="' + x[0] + '">' + esc(x[1]) + "</button>"; }).join("");
    var vis = L.filter(function (s) { return A.filtro === "todos" || s.estado === A.filtro; });
    $("#aTabla tbody").innerHTML = vis.map(function (s) {
      return '<tr data-id="' + s.id + '"><td><b>' + esc(s.nombre || s.slug) + "</b><small>" + esc(s.profesional || "") + (A.abiertas[s.id] ? " · " + A.abiertas[s.id] + " pedido(s)" : "") + "</small></td><td>" + esc(prof(s).nombre) + "</td><td>" + esc(PLANES[s.plan] || s.plan) + "</td><td>" + tag(s.estado) + "</td><td>" + esc(s.ciudad || "—") + "</td><td>" + fecha(s.creado) + "</td></tr>";
    }).join("");
    $("#aVacio").hidden = L.length > 0;
    $("#aTabla").parentElement.hidden = L.length === 0;
  }
  $("#aFiltros").addEventListener("click", function (ev) { var f = ev.target.getAttribute("data-f"); if (f) { A.filtro = f; pintarAdmin(); } });
  $("#aTabla").addEventListener("click", function (ev) { var tr = ev.target.closest("tr[data-id]"); if (tr) detalle(tr.getAttribute("data-id")); });

  function drawer(titulo, html) { $("#dTitulo").textContent = titulo; $("#dBody").innerHTML = html; $("#drawer").hidden = false; $(".drawer__box").scrollTop = 0; }
  function cerrar() { $("#drawer").hidden = true; }
  $("#drawer").addEventListener("click", function (ev) { if (ev.target.hasAttribute("data-cerrar")) cerrar(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !$("#drawer").hidden) cerrar(); });

  function slugDe(t) { return (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60); }
  function claveAzar() { var c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", a = new Uint32Array(12), o = ""; crypto.getRandomValues(a); for (var i = 0; i < 12; i++) o += c[a[i] % c.length]; return o; }
  function opciones(obj, sel) { return Object.keys(obj).map(function (k) { var v = typeof obj[k] === "string" ? obj[k] : obj[k].nombre; return '<option value="' + k + '"' + (k === sel ? " selected" : "") + ">" + esc(v) + "</option>"; }).join(""); }

  async function edge(body) {
    var r = await sb.functions.invoke("prof-alta", { body: body });
    if (r.error) {
      var m = r.error.message;
      try { var j = await r.error.context.json(); m = j.error || m; } catch (e) { /* sin cuerpo */ }
      throw new Error(m);
    }
    return r.data;
  }

  $("#aNuevoBtn").addEventListener("click", function () {
    drawer("Nuevo cliente",
      '<div class="card"><form data-alta novalidate>' +
      '<div class="grid2"><label>Profesión<select name="profesion">' + opciones(P.profesiones, "odontologia") + '</select></label><label>Plan<select name="plan">' + opciones(PLANES, "estandar") + "</select></label></div>" +
      '<label>Nombre del consultorio o estudio<input name="nombre" maxlength="120" required></label>' +
      '<label>Profesional<input name="profesional" maxlength="120"></label>' +
      '<div class="grid2"><label>Ciudad<input name="ciudad" maxlength="80" value="Ciudad de Buenos Aires"></label><label>País<input name="pais" maxlength="60" value="Argentina"></label></div>' +
      '<label>Dirección del sitio (slug)<input name="slug" maxlength="60" pattern="[a-z0-9-]{3,60}" required><span class="hint">Solo minúsculas, números y guiones. Vista previa: /sitio/?s=slug</span></label>' +
      '<label>Dominio (opcional)<input name="dominio" maxlength="120" placeholder="drlopez.com"></label>' +
      '<div class="grid2"><label>Email de ingreso del cliente<input name="email" type="email" required autocomplete="off"></label><label>Contraseña inicial<input name="password" value="' + claveAzar() + '" minlength="8" required autocomplete="off"></label></div>' +
      '<button class="btn" type="submit">Crear cuenta</button><p class="msg" data-m></p></form></div><div data-cred></div>');
    var f = $("[data-alta]");
    f.nombre.addEventListener("input", function () { if (!f.slug.dataset.tocado) f.slug.value = slugDe(f.nombre.value); });
    f.slug.addEventListener("input", function () { f.slug.dataset.tocado = "1"; });
    f.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var m = $("[data-m]"); m.className = "msg"; m.textContent = "";
      var o = {}; $$("[name]", f).forEach(function (el) { o[el.name] = el.value.trim(); });
      if (!o.nombre || !o.email || !/^[a-z0-9-]{3,60}$/.test(o.slug) || o.password.length < 8) { m.textContent = "Revisa nombre, email, slug y contraseña (8 caracteres o más)."; return; }
      o.accion = "alta";
      var b = f.querySelector("button"); b.disabled = true;
      try {
        await edge(o);
        f.hidden = true;
        $("[data-cred]").innerHTML = '<div class="card card--accent"><h3>Cuenta creada</h3><p>Envíale estos datos al cliente:</p><div class="cred">Panel: https://panel.umartidigital.com<br>Email: ' + esc(o.email) + "<br>Contraseña: " + esc(o.password) + '</div><div class="actions" style="margin-top:12px"><button class="btn btn--ghost btn--small" data-copiar>Copiar</button></div></div>';
        $("[data-copiar]").onclick = function () { navigator.clipboard.writeText("Panel: https://panel.umartidigital.com\nEmail: " + o.email + "\nContraseña: " + o.password).then(function () { toast("Copiado."); }); };
        admin();
      } catch (e) { m.textContent = errTxt(e); b.disabled = false; }
    });
  });

  async function detalle(id) {
    var s = A.lista.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var h = '<p>' + tag(s.estado) + ' <span class="muted small">' + esc(prof(s).nombre) + " · alta " + fecha(s.creado) + (s.datos_enviados ? " · datos " + fecha(s.datos_enviados) : "") + (s.aprobado ? " · aprobado " + fecha(s.aprobado) : "") + "</span></p>";
    h += '<div class="card"><h3>Gestión</h3><div class="grid2">';
    h += '<label>Estado<select data-k="estado">' + opciones(EST_ADMIN, s.estado) + "</select></label>";
    h += '<label>Plan<select data-k="plan">' + opciones(PLANES, s.plan) + "</select></label>";
    h += '<label>Profesión<select data-k="profesion">' + opciones(P.profesiones, s.profesion) + "</select></label>";
    h += '<label>Slug<input data-k="slug" value="' + esc(s.slug) + '" pattern="[a-z0-9-]{3,60}"></label>';
    h += '<label>Dominio<input data-k="dominio" value="' + esc(s.dominio) + '"></label></div>';
    h += '<label>Notas internas<textarea data-k="notas_admin" placeholder="Solo las ves tú.">' + esc(s.notas_admin) + "</textarea></label>";
    h += '<div class="actions"><a class="btn btn--dark btn--small" href="' + esc(urlSitio(s)) + '" target="_blank" rel="noopener">Vista previa</a><button class="btn btn--ghost btn--small" data-email>Ver email del cliente</button><button class="btn btn--ghost btn--small" data-clave>Nueva contraseña</button></div><p class="small" data-info></p></div>';
    h += '<div class="card"><h3>Pedidos del cliente</h3><div data-sol><p class="muted">Cargando…</p></div></div>';
    if (s.plan === "agenda") h += '<div class="card"><h3>Turnos próximos</h3><div data-tur></div></div>';
    h += '<div data-form></div><div class="card savebar"><div class="actions"><button class="btn" data-guardar>Guardar todo</button><span class="msg" data-m style="margin:0"></span></div></div>';
    drawer(s.nombre || s.slug, h);
    var body = $("#dBody");
    var leer = formSitio($("[data-form]", body), s, { carpeta: s.owner });

    async function pintarSol() {
      var r = await sb.from("prof_solicitudes").select("*").eq("sitio_id", s.id).order("creado", { ascending: false });
      var l = r.data || [];
      $("[data-sol]", body).innerHTML = l.length ? l.map(function (x) {
        return '<div class="ap" style="grid-template-columns:minmax(0,1fr) auto;margin-bottom:8px"><div class="who">' + esc(x.texto) + "<small>" + fecha(x.creado) + '</small></div><div class="acts">' + (x.estado === "abierta" ? '<button class="btn btn--small" data-resolver="' + x.id + '">Marcar resuelto</button>' : '<span class="tag tag--publicado">Resuelto</span>') + "</div></div>";
      }).join("") : '<p class="muted">Sin pedidos.</p>';
    }
    pintarSol();
    var tur = $("[data-tur]", body);
    if (tur) listaTurnos(s.id, tur);

    body.onclick = async function (ev) {
      var t = ev.target;
      if (t.closest("[data-turno]")) { cambiarTurno(ev, function () { listaTurnos(s.id, tur); }); return; }
      if (t.hasAttribute("data-resolver")) {
        t.disabled = true;
        await sb.from("prof_solicitudes").update({ estado: "resuelta" }).eq("id", t.getAttribute("data-resolver"));
        pintarSol(); admin(); return;
      }
      var info = $("[data-info]", body);
      if (t.hasAttribute("data-email")) {
        try { var d = await edge({ accion: "email_de", sitio_id: s.id }); info.textContent = "Email de ingreso: " + d.email; } catch (e) { info.textContent = errTxt(e); }
      }
      if (t.hasAttribute("data-clave")) {
        var nueva = claveAzar();
        t.disabled = true;
        try { await edge({ accion: "clave", sitio_id: s.id, password: nueva }); info.innerHTML = 'Nueva contraseña: <code class="cred" style="display:inline-block;padding:4px 8px">' + esc(nueva) + "</code> Envíasela al cliente."; } catch (e) { info.textContent = errTxt(e); }
        t.disabled = false;
      }
      if (t.hasAttribute("data-guardar")) {
        var m = $("[data-m]", body); m.className = "msg"; m.textContent = "";
        var o = leer();
        $$("[data-k]", body).forEach(function (el) { o[el.getAttribute("data-k")] = el.value.trim() || null; });
        if (!/^[a-z0-9-]{3,60}$/.test(o.slug || "")) { m.textContent = "El slug no es válido."; return; }
        if (o.estado === "publicado" && !s.aprobado) o.aprobado = new Date().toISOString();
        if (!o.turno_min) delete o.turno_min;
        t.disabled = true;
        var r = await sb.from("prof_sitios").update(o).eq("id", s.id).select().single();
        t.disabled = false;
        if (r.error) { m.textContent = errTxt(r.error); return; }
        m.className = "msg ok"; m.textContent = "Guardado.";
        A.lista = A.lista.map(function (x) { return x.id === s.id ? r.data : x; });
        s = r.data; pintarAdmin();
      }
    };
  }

  iniciar();
})();
