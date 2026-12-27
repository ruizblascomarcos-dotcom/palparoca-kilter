{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const NUM=["00100 01100 00100 00100 00100 00100 01110","01110 10001 00001 00110 01000 10000 11111","01110 10001 00001 00110 00001 10001 01110","00010 00110 01010 10010 11111 00010 00010","11111 10000 11110 00001 00001 10001 01110","01110 10000 10000 11110 10001 10001 01110","11111 00001 00010 00100 00100 01000 01000","01110 10001 10001 01110 10001 10001 01110","01110 10001 10001 01111 00001 00001 01110"].map(s=>s.split(" "));
const PRESA=["M-4-1L-1-4 3-3 4 2 0 4-3 3Z","M-3-3L2-4 4 0 2 4-3 3-4 0Z","M-4 2L-2-3 2-4 4 1 1 4Z"];
const dibujo=n=>{let o="";for(let y=0;y<9;y++)for(let x=0;x<7;x++){const on=NUM[n-1][y-1]?.[x-1]==="1",k=(x*7+y*5+n*3)%11;
 o+=`<path class="${on?"on":"off"}" d="${PRESA[k%3]}" transform="translate(${x*12+8} ${y*12+8}) rotate(${k*33}) scale(${on?1.2:.45+k%4*.1})"/>`}
 return `<svg viewBox="0 0 88 112" aria-hidden="true">${o}</svg>`};

// Dibujos de luces de la portada: una vía que sube y un signo más.
const luces = filas => `<svg viewBox="0 0 136 112" aria-hidden="true">${filas.map((f, y) => [...f].map((c, x) => { const on = c === "1", k = (x * 7 + y * 5) % 11; return `<path class="${on ? "on" : "off"}" d="${PRESA[k % 3]}" transform="translate(${x * 12 + 8} ${y * 12 + 8}) rotate(${k * 33}) scale(${on ? 1.2 : .45 + k % 4 * .1})"/>`; }).join("")).join("")}</svg>`;
const SUBE = ["00000000000", "00000001000", "00000100000", "00000001000", "00001000000", "00000010000", "00010000000", "00000100000", "00000000000"];
const MAS = ["00000000000", "00000100000", "00000100000", "00000100000", "00111111100", "00000100000", "00000100000", "00000100000", "00000000000"];

const N = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ESTILOS = ["Dinámicos", "Coordinación", "Fuerza/Bloqueos", "Resistencia"]; // si cambian, cambiar también la regla de "estilo" en la base de datos
const FILTROS = [["estilo"], ["angulo"]];
let D, vias = [], admin = false, ruta = "", sel = {}, sinAbrir = null;
// La página se pinta sin esperar a las vías. Hasta que llegan, "espera" ocupa su sitio: vacío, o el aviso si falla la carga.
let cargado = false, espera = "", listo;

const cuantas = n => n === 1 ? "1 vía" : n + " vías";
const viaDe = id => vias.find(v => v.id === id);
// Kilter comparte "Check out this climb! https://…": se queda solo el enlace.
const soloEnlace = t => (/https:\/\/([a-z0-9-]+\.)*(kiltergrips|kilterboardapp)\.com\/[^\s"'<>]*/i.exec(t)?.[0] ?? t.trim()).replaceAll("&amp;", "&");
const recordado = () => { try { return localStorage.getItem("autor") ?? ""; } catch { return ""; } };
// Vías subidas desde este navegador, con la clave secreta de cada una: { id: clave }.
let mias = {};
try { mias = JSON.parse(localStorage.getItem("mias")) ?? {}; } catch {}
const guardarMias = () => { try { localStorage.setItem("mias", JSON.stringify(mias)); } catch {} };
const puede = id => admin || Object.hasOwn(mias, id);
const claveDe = id => admin ? undefined : mias[id];
async function cargar() { admin = await D.soyAdmin(); vias = await D.leer(); }

// Ficha: panel negro con el nivel en luces, el nombre en grande y la inclinación del muro.
const inclinacion = a => { const r = a * Math.PI / 180; return `<svg viewBox="0 0 70 62" aria-hidden="true"><path d="M4 58H66" stroke="var(--suave)" stroke-width="3" stroke-linecap="round"/><path d="M8 56L${8 + 50 * Math.sin(r)} ${56 - 50 * Math.cos(r)}" stroke="var(--luz)" stroke-width="6" stroke-linecap="round"/></svg>`; };
const ficha = (v, conNivel) => `<li${conNivel ? "" : ' class="sin"'}>${conNivel ? `<div class="num">${dibujo(v.nivel)}<span class="oculto">Nivel ${esc(v.nivel)}</span></div>` : ""}<div class="quien"><h3>${esc(v.nombre)}</h3><p>${esc(v.autor)}</p>${v.estilo ? `<small>${esc(v.estilo)}</small>` : ""}</div>
  <div class="grados">${inclinacion(+v.angulo)}<b>${esc(v.angulo)}°</b></div>
  <a class="ir" data-id="${esc(v.id)}" href="${/^https:\/\//.test(v.enlace) ? esc(v.enlace) : "#"}" target="_blank" rel="noopener" aria-label="Abrir ${esc(v.nombre)} en Kilter">Abrir en Kilter</a>
  ${puede(v.id) ? `<div class="corregir"><a class="txt" href="#editar-${esc(v.id)}">Editar</a><button class="txt" data-a="borrar" data-id="${esc(v.id)}">Borrar</button></div>` : ""}</li>`;
const lista = (x, conNivel) => `<ul class="vias">${x.map(v => ficha(v, conNivel)).join("")}</ul>`;

// Buscador por nombre de vía o de quien la subió, sin distinguir tildes ni mayúsculas. En "Vías" se combina con el desplegable de estilo.
// Mientras hay texto o estilo elegido, los resultados sustituyen a lo que haya en #sinbuscar.
const llano = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const TOPE = 60;
const buscador = () => `<label class="busca">Buscador de vías<input id="busca" type="search" autocomplete="off" enterkeyhint="search" placeholder="Nombre/Creador"></label>`;
const porEstilo = () => `<label class="busca">Estilo<select id="porestilo"><option value="">Todos</option>${ESTILOS.map(x => `<option>${x}</option>`).join("")}</select></label>`;
function buscar() {
  if (!cargado || !$("busca")) return;
  const texto = $("busca").value, estilo = $("porestilo")?.value;
  const p = llano(texto).split(/\s+/).filter(Boolean), activo = p.length > 0 || !!estilo;
  $("sinbuscar").hidden = activo; $("hallado").hidden = !activo;
  $("hallado").closest("section")?.classList.toggle("buscando", activo);
  if (!activo) return $("hallado").innerHTML = "";
  const conFiltros = !!$("filtros")?.offsetParent; // si están a la vista, también cuentan al buscar
  const r = vias.filter(v => { const t = llano(v.nombre + " " + v.autor); return (!estilo || v.estilo === estilo) && (!conFiltros || cumple(v)) && p.every(x => t.includes(x)); });
  $("hallado").innerHTML = `<p role="status">${r.length > TOPE ? `${cuantas(r.length)}. Salen las ${TOPE} más nuevas: escribe algo más para afinar.` : r.length ? cuantas(r.length) : conFiltros && FILTROS.some(([k]) => sel[k]?.size) ? "Ninguna vía con ese nombre y esos filtros." : !estilo ? "Ninguna vía con ese nombre. Prueba con menos letras." : p.length ? "Ninguna vía con ese nombre y ese estilo." : "Todavía no hay vías de este estilo."}</p>${r.length ? lista(r.slice(0, TOPE), true) : ""}`;
}
// "semana": clics de los últimos 7 días.
const masUsadas = () => vias.filter(v => v.semana > 0).sort((a, b) => b.semana - a.semana).slice(0, 6);
const cab = (t, extra = "", antes = "") => `<div id="cab"><div class="ancho">${antes}<h2 id="titulo" tabindex="-1">${esc(t)}</h2>${extra}</div></div>`;
const vacio = (t, p) => `<div id="vacio"><h3>${t}</h3>${p ? `<p>${p}</p>` : ""}</div>`;

// Pared que se inclina. Con "todos", el primer tope de la línea (-5) significa sin filtro.
const rotulo = v => v < 0 ? "Todos" : v + "°";
const pared = (v, todos, hay = []) => {
  const min = todos ? -5 : 0, topes = Array.from({ length: (70 - min) / 5 + 1 }, (_, i) => min + i * 5);
  return `<div class="pared${v < 0 ? " libre" : ""}"><svg viewBox="0 0 170 122" aria-hidden="true"><path d="M14 113H156" stroke="var(--tinta)" stroke-width="4" stroke-linecap="round"/><g style="transform:rotate(${Math.max(v, 0)}deg)"><path d="M30 108V12" stroke="var(--muro)" stroke-width="9" stroke-linecap="round"/></g></svg><output for="angulo">${rotulo(v)}</output>
  <div class="linea"><input id="angulo" name="angulo" type="range" min="${min}" max="70" step="5" value="${v}" aria-label="Ángulo" aria-valuetext="${rotulo(v)}">${topes.map((t, i) => `<i${hay.includes(t) ? ' class="hay"' : ""} style="left:calc(15px + (100% - 30px)*${i / (topes.length - 1)})"></i>`).join("")}</div><div class="pies"><span>${todos ? "Todos" : "0°"}</span><span>70°</span></div></div>`;
};
const inclinar = e => { const v = +e.value, p = e.closest(".pared"); p.querySelector("g").style.transform = `rotate(${Math.max(v, 0)}deg)`; p.querySelector("output").textContent = rotulo(v); e.setAttribute("aria-valuetext", rotulo(v)); p.classList.toggle("libre", v < 0); return v; };
const angulos = x => [...new Set(x.map(v => +v.angulo))].sort((a, b) => a - b);
const pista = x => { const g = angulos(x).map(a => a + "°"); return "Hay vías a " + (g.length > 1 ? g.slice(0, -1).join(", ") + " y " + g.at(-1) : g[0]) + "."; };

let rehacer;
// En el móvil los filtros son dos desplegables bajo el buscador; en pantallas anchas van abiertos encima de la lista.
const movil = matchMedia("(max-width:760px)");
const cumple = v => FILTROS.every(([k]) => !sel[k]?.size || sel[k].has(String(v[k])));
function colocar() {
  const f = $("filtros");
  if (!f) return;
  if (movil.matches) document.querySelector("#cab .busca").after(f); else $("sinbuscar").prepend(f);
  abrirAngulo(false); buscar();
}
function abrirAngulo(si) { const b = document.querySelector(".desp"); if (!b) return; b.setAttribute("aria-expanded", si); $("filtros").classList.toggle("abierto", si); }
function ponEstilo(v) {
  sel.estilo = new Set(v ? [v] : []); $("estilofil").value = v;
  for (const b of document.querySelectorAll(".ops button")) b.setAttribute("aria-pressed", b.dataset.v === v);
  refiltrar();
}
function refiltrar() { $("res").innerHTML = rehacer(); buscar(); }
function filtrada(x, conNivel, siVacio, soloLista) {
  if (!x.length) return siVacio;
  const r = x.filter(cumple), f = FILTROS.some(([k]) => sel[k]?.size);
  const estado = `<div id="estado"><span role="status">${f ? `${r.length} de ${cuantas(x.length)}` : cuantas(x.length)}</span>${f ? '<button class="txt" data-a="limpiar">Quitar filtros</button>' : ""}</div>
  ${r.length ? lista(r, conNivel) : vacio("Ninguna vía con esos filtros", pista(x))}`;
  rehacer = () => filtrada(x, conNivel, siVacio, true);
  if (soloLista) return estado;
  return `<div id="filtros"><fieldset><legend>Estilo</legend><div class="ops">${ESTILOS.map(v => `<button data-a="filtro" data-v="${v}" aria-pressed="false">${v}</button>`).join("")}</div><select id="estilofil" aria-label="Estilo"><option value="">Todos</option>${ESTILOS.map(v => `<option>${v}</option>`).join("")}</select></fieldset><fieldset><legend>Ángulo</legend><button class="desp" data-a="angulo" aria-expanded="false">Todos</button>${pared(-5, true, angulos(x))}</fieldset></div><div id="res">${estado}</div>`;
}

const V = {
  inicio() {
    return `<section id="puerta" class="ancho"><div><h1><img src="logo.png" alt="Palpa Roca" width="1000" height="310"></h1><p>Sube las vías que creas en la Kilter,<br>ponles nivel y compártelas con el roco</p></div>
    <nav id="puertas" aria-label="Qué quieres hacer"><a class="panel" href="#niveles">${luces(SUBE)}<b>Ver vías</b></a><a class="panel" href="#crear">${luces(MAS)}<b>Crear una vía</b></a></nav></section>
    <section class="crema"><div class="ancho"><div id="sinbuscar">${!cargado ? espera : `
    <h2>Vías más populares</h2>${masUsadas().length ? lista(masUsadas(), true) : '<p class="nada">Ninguna vía abierta en los últimos 7 días</p>'}
    <h2>Últimas vías creadas</h2>${vias.length ? lista(vias.slice(0, 6), true) : vacio("Aún no hay vías", "Sé la primera persona en subir una.")}`}</div></div></section>`;
  },
  niveles() {
    return `<section id="inicio" class="ancho"><div><h1 id="titulo" tabindex="-1">Elige tu nivel</h1>${buscador()}${porEstilo()}</div>
    <div id="hallado" hidden></div><div id="sinbuscar">${espera}<nav id="muro" aria-label="Niveles">${N.map(n => `<a class="panel${marcado === "nivel-" + n ? " marcado" : ""}" href="#nivel-${n}">${dibujo(n)}<b>Nivel ${n}</b></a>`).join("")}</nav></div></section>`;
  },
  nivel(n) {
    n = +n; const x = vias.filter(v => v.nivel === n);
    return cab("Nivel " + n, `<nav id="otros" aria-label="Cambiar de nivel">${N.map(i => `<a href="#nivel-${i}" aria-label="Nivel ${i}"${i === n ? ' aria-current="page"' : ""}>${i}</a>`).join("")}</nav><div class="fila"><a class="abrir" style="padding-inline:14px" href="#crear-${n}">Añadir una vía de nivel ${n}</a></div>`, buscador()) +
    `<div class="ancho"><div id="hallado" hidden></div><div id="sinbuscar">${cargado ? filtrada(x, false, vacio("Todavía no hay vías en este nivel")) : espera}</div></div>`;
  },
  form(v, nivel) {
    const ops = (k, o) => `<select id="${k}" name="${k}" required><option value="">Elige</option>${o.map(x => `<option value="${x}"${(v ?? { nivel })[k] === x ? " selected" : ""}>${x}</option>`).join("")}</select>`;
    return `<form data-f="via"><label>Enlace de la app Kilter<input id="enlace" name="enlace" type="text" inputmode="url" autocapitalize="off" autocomplete="off" required maxlength="1000" placeholder="Pega aquí el enlace de tu vía" value="${esc(v?.enlace ?? "")}"><small>Entra en la app de la Kilter, abre tu vía, pulsa compartir y pega aquí el enlace</small></label>
    <label>Nombre de la vía<input id="nombre" name="nombre" required minlength="2" maxlength="60" value="${esc(v?.nombre ?? "")}"></label>
    <div class="par"><label>Nivel de dificultad${ops("nivel", N)}</label><label>Creador<input id="autor" name="autor" required minlength="2" maxlength="30" autocomplete="nickname" value="${esc(v?.autor ?? recordado())}"></label></div>
    <fieldset><legend>Ángulo</legend>${pared(v?.angulo ?? 20, false)}</fieldset>
    <label>Estilo<select id="estilo" name="estilo"><option value="">Ninguno</option>${ESTILOS.map(x => `<option${v?.estilo === x ? " selected" : ""}>${x}</option>`).join("")}</select></label>
    <button>${v ? "Guardar cambios" : "Subir vía"}</button></form>`;
  },
  crear(n) { return cab("Crear una vía") + `<div class="ancho">${V.form(null, +n.replace("-", ""))}</div>`; },
  editar(id) { if (!cargado) return `<div class="ancho">${espera}</div>`; const v = viaDe(id); return v && puede(id) ? cab("Editar vía") + `<div class="ancho">${V.form(v)}</div>` : V.marcos(); },
  marcos() {
    if (!cargado) return `<div class="ancho">${espera}</div>`;
    if (!admin) return cab("Acceso de Marcos") + '<div class="ancho"><p>Solo hace falta para corregir o borrar vías. Para subir la tuya no necesitas cuenta.</p><form data-f="entrar"><label>Correo<input id="email" name="email" type="email" required autocomplete="email"></label><label>Contraseña<input id="clave" name="clave" type="password" required autocomplete="current-password"></label><button>Entrar</button></form></div>';
    return cab("Todas las vías") + `<div class="ancho"><p>Aquí y en cada nivel puedes corregir o borrar cualquier vía.</p>${vias.length ? lista(vias, true) : vacio("Aún no hay vías", "Cuando alguien suba una, la verás aquí.")}<div class="fila" style="margin-top:32px"><button class="sec" data-a="salir">Cerrar sesión</button></div></div>`;
  },
};

function trozos() {
  const [, vista, arg] = /^(inicio|niveles|crear(?=$|-[1-9]$)|marcos|nivel-(?=[1-9]$)|editar-)(.*)$/.exec(ruta) ?? [0, "inicio", ""];
  return { vista: vista.replace("-", ""), arg };
}
function pintar() {
  const { vista: v, arg } = trozos();
  $("v").innerHTML = V[v](arg);
  colocar();
  document.body.classList.toggle("portada", v === "inicio" || v === "niveles");
  barra(v);
}
function barra(v) {
  $("barra").firstElementChild.innerHTML = [["inicio", "Inicio"], ["niveles", "Vías"], ...(admin ? [["marcos", "Corregir"]] : []), ["crear", "Crear vías"]].map(([h, t]) => `<a href="#${h}"${v === h ? ' aria-current="page"' : ""}>${t}</a>`).join("");
}
// Al terminar la carga se rellena solo el hueco de las vías, sin tocar lo que ya se esté escribiendo.
function rellenar() {
  if (ruta.startsWith("crear")) return barra("crear");
  const hueco = $("sinbuscar");
  if (!hueco) return pintar();
  const nuevo = document.createElement("template"), { vista, arg } = trozos();
  nuevo.innerHTML = V[vista](arg);
  hueco.replaceChildren(...nuevo.content.getElementById("sinbuscar").childNodes);
  barra(vista);
  colocar(); buscar();
}
let marcado = ""; // último nivel abierto: en pantallas táctiles se queda encendido al volver a "Vías"
function ir() {
  const antes = ruta; ruta = decodeURIComponent(location.hash.slice(1));
  if (antes.startsWith("nivel-")) marcado = antes; else if (antes === "" || antes === "inicio") marcado = "";
  sel = {}; pintar(); scrollTo(0, 0); $("titulo")?.focus({ preventScroll: true });
}
const a = h => { if (location.hash === "#" + h) return ir(); location.hash = h; };

// Color de la franja bajo la página en iPhone (ver "Pie" en estilo.css). Si la página no se desplaza, el fondo no cambia: arriba manda el crema.
function franja() {
  const h = document.documentElement, visto = $("pie").getBoundingClientRect().top < innerHeight - 1;
  h.classList.toggle("con-pie", visto);
  h.classList.toggle("al-final", visto && h.scrollHeight > innerHeight + 80);
}
addEventListener("scroll", franja, { passive: true }); addEventListener("resize", franja);
new ResizeObserver(franja).observe($("v"));

let reloj;
function aviso(t) { $("aviso").textContent = t; $("aviso").hidden = false; clearTimeout(reloj); reloj = setTimeout(() => $("aviso").hidden = true, 5000); }
function error(e) { console.error(e); aviso(/Invalid login/i.test(e?.message) ? "El correo o la contraseña no son correctos." : e?.code === "P0002" ? "No se puede cambiar: puede que la vía ya no exista." : e?.code === "42501" ? "Se han subido muchas vías seguidas. Prueba dentro de una hora." : "No se ha podido hacer. Comprueba la conexión e inténtalo otra vez."); }
const seguro = b => { if (b === sinAbrir) { sinAbrir = null; return true; } sinAbrir = b; b.textContent = "¿Seguro? Pulsa otra vez"; return false; };

const ACC = {
  filtro(b) { ponEstilo(b.getAttribute("aria-pressed") === "true" ? "" : b.dataset.v); },
  angulo(b) { abrirAngulo(b.getAttribute("aria-expanded") !== "true"); },
  limpiar() { sel = {}; pintar(); },
  async borrar(b) { if (!seguro(b)) return; const id = b.dataset.id; await D.borrar(id, claveDe(id)); delete mias[id]; guardarMias(); await cargar(); pintar(); aviso("Vía borrada."); },
  async salir() { await D.salir(); await cargar(); a("inicio"); },
};
const FORM = {
  async via(d) {
    d.enlace = soloEnlace(d.enlace);
    if (!/^https:\/\/([a-z0-9-]+\.)*(kiltergrips|kilterboardapp)\.com\//.test(d.enlace.trim())) return aviso("No encuentro un enlace de Kilter. Pega el que copias al compartir la vía.");
    const f = { autor: d.autor.trim(), nombre: d.nombre.trim(), enlace: d.enlace.trim(), nivel: +d.nivel, estilo: d.estilo || null, angulo: +d.angulo };
    if (f.autor.length < 2 || f.nombre.length < 2) return aviso("El nombre de la vía y el creador necesitan al menos 2 letras.");
    if (ruta.startsWith("editar-")) { const id = ruta.slice(7); await D.cambiar(id, f, claveDe(id)); await cargar(); a("nivel-" + f.nivel); return aviso("Cambios guardados."); }
    const clave = crypto.randomUUID(), id = await D.crear(f, clave);
    mias[id] = clave; guardarMias();
    try { localStorage.setItem("autor", f.autor); } catch {}
    await cargar(); a("nivel-" + f.nivel); aviso("Vía añadida al nivel " + f.nivel + (D.publica ? ", pero es una prueba: se borrará al cerrar la página." : "."));
  },
  async entrar(d) { await D.entrar(d.email, d.clave); await cargar(); if (!admin) { await D.salir(); return aviso("Esa cuenta no puede corregir vías."); } pintar(); },
};
document.addEventListener("click", async e => { const b = e.target.closest("[data-a]"); if (!b || b.disabled) return; b.disabled = true; try { await ACC[b.dataset.a](b); } catch (x) { error(x); } finally { b.disabled = false; } });
// Cada pulsación de "Abrir en Kilter" cuenta para "Vías más populares" (también con el botón central del ratón).
function contar(e) {
  const l = e.target.closest("a.ir"), v = l && viaDe(l.dataset.id);
  if (!v || e.button > 1) return;
  v.semana++; D.contar(v.id).catch(console.error);
}
document.addEventListener("click", contar); document.addEventListener("auxclick", contar);
document.addEventListener("submit", async e => { const f = e.target; e.preventDefault(); const b = f.querySelector("button"); if (b.disabled) return; b.disabled = true; try { await listo; await FORM[f.dataset.f](Object.fromEntries(new FormData(f))); } catch (x) { error(x); } finally { b.disabled = false; } });
document.addEventListener("input", e => {
  if (e.target.id === "estilofil") return ponEstilo(e.target.value);
  if (e.target.id === "busca" || e.target.id === "porestilo") return buscar();
  // El enlace de Kilter lleva el ángulo (…?angle=20…): se pone solo al pegarlo.
  if (e.target.id === "enlace") { const u = soloEnlace(e.target.value); if (/^https:/.test(u) && u !== e.target.value) e.target.value = u; const g = /[?&]angle=(\d+)/.exec(e.target.value); if (g && g[1] <= 70 && g[1] % 5 === 0) { $("angulo").value = g[1]; inclinar($("angulo")); } return; }
  if (e.target.id !== "angulo") return; const v = inclinar(e.target); if (e.target.form) return; sel.angulo = new Set(v < 0 ? [] : [String(v)]); document.querySelector(".desp").textContent = rotulo(v); refiltrar(); });
// El desplegable del ángulo se cierra al tocar fuera o con Escape.
document.addEventListener("pointerdown", e => { if (!e.target.closest(".desp,.pared")) abrirAngulo(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape") abrirAngulo(false); });
movil.addEventListener("change", colocar);
document.addEventListener("touchstart", () => {}, { passive: true }); // sin esto, Safari en iPhone no aplica :active
addEventListener("hashchange", ir);

listo = (async () => {
  D = await abrirDatos();
  if (D.prueba) { $("demo").hidden = false; if (D.publica) { $("demo").firstElementChild.textContent = "Web en pruebas: las vías son de ejemplo y las que subas todavía no se guardan."; } else { $("quien").value = ""; $("quien").onchange = async e => { D.ver(e.target.value); await cargar(); pintar(); }; } }
  await cargar(); cargado = true;
})();
listo.catch(e => { console.error(e); espera = "<h2>No se han podido cargar las vías</h2><p>Vuelve a cargar la página dentro de un momento.</p>"; }).then(rellenar);
ir();
}
