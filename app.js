"use strict";
// ---------- REGLAS DEL MUNDIAL ----------
const GRUPO_PARTIDOS = 3, GRUPO_PUNTOS = 4;
const ETAPAS = ["Grupos", "Octavos", "Cuartos", "Semifinal", "Final", "Campeón"];
const MINIMO = 3; // partidos mínimos para los destacados

// ---------- DATOS (IndexedDB, quedan en este aparato) ----------
let D = { jugadores: [], partidos: [] };
const abrir = () => new Promise((ok, mal) => {
  const r = indexedDB.open("futbol5", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("d");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => mal(r.error);
});
let base;
const leer = () => new Promise((ok, mal) => {
  const r = base.transaction("d").objectStore("d").get("todo");
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
});
const grabar = () => new Promise((ok, mal) => {
  const t = base.transaction("d", "readwrite");
  t.objectStore("d").put(D, "todo");
  t.oncomplete = ok;
  t.onerror = t.onabort = () => { alert("No se pudo guardar. Revisá el espacio libre."); mal(t.error); };
});

// ---------- CÁLCULOS ----------
function resultado(p, id) {
  const e = p.eq[id];
  if (!e) return null;
  const [f, c] = e === "A" ? [p.ga, p.gb] : [p.gb, p.ga];
  return f > c ? "G" : f < c ? "P" : "E";
}
const cuenta = (r, x) => r.filter(v => v === x).length;
function resumen(r) {
  const n = r.length, g = cuenta(r, "G"), e = cuenta(r, "E"), p = cuenta(r, "P");
  const pct = x => n ? Math.round(100 * x / n) : 0;
  return { n, g, e, p, pg: pct(g), pp: pct(p), ef: n ? Math.round(100 * (3 * g + e) / (3 * n)) : 0 };
}
function mundial(partidos, id) {
  const nueva = num => ({ num, etapa: 0, pts: 0, jg: 0, estado: "juego", partidos: [] });
  const eds = [];
  let a = nueva(1);
  for (const p of partidos) {
    const r = resultado(p, id);
    if (!r) continue;
    a.partidos.push({ etapa: a.etapa, p, r });
    if (a.etapa === 0) {
      a.jg++; a.pts += { G: 3, E: 1, P: 0 }[r];
      if (a.pts >= GRUPO_PUNTOS) a.etapa++;
      else if (a.pts + 3 * (GRUPO_PARTIDOS - a.jg) < GRUPO_PUNTOS) a.estado = "out";
    } else if (r === "G") {
      a.etapa++;
      if (a.etapa === ETAPAS.length - 1) a.estado = "campeon";
    } else if (r === "P") a.estado = "out";
    if (a.estado !== "juego") { eds.push(a); a = nueva(a.num + 1); }
  }
  eds.push(a);
  return eds;
}
const ordenados = () => [...D.partidos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
const yo = () => D.jugadores.find(j => j.yo);
const jug = id => D.jugadores.find(j => j.id === +id);
const porNombre = () => [...D.jugadores].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

// ---------- VISTAS ----------
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cara = j => j.foto ? `<img class="cara" src="${esc(j.foto)}" alt="">`
  : `<span class="cara">${esc(j.nombre.split(" ").slice(0, 2).map(x => x[0]).join("").toUpperCase())}</span>`;
const conCopa = p => esc(p.cancha) + (p.copa ? ` · ${esc(p.copa)}` : "");
const fecha = f => f.split("-").reverse().join("/");
const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const opciones = (sel, vacio) => (vacio ? `<option value="">${vacio}</option>` : "") +
  porNombre().map(j => `<option value="${j.id}" ${j.id === +sel ? "selected" : ""}>${esc(j.nombre)}</option>`).join("");
const texto = s => `PJ ${s.n} · G ${s.g} · E ${s.e} · P ${s.p}<br><small>victorias ${s.pg}% · derrotas ${s.pp}% · efectividad ${s.ef}%</small>`;

let tab = 0, form, ficha, selA, selB = "", selM;
const nuevoForm = () => ({ id: null, fecha: hoy(), cancha: "", copa: ordenados().at(-1)?.copa || "", ga: 0, gb: 0, mis: 0, eq: {} });
const nuevaFicha = () => ({ id: null, nombre: "", foto: "", yo: !yo() });

function partidosVista() {
  const canchas = [...new Set(D.partidos.map(p => p.cancha))].sort();
  const n = l => Object.values(form.eq).filter(e => e === l).length;
  const nombres = (p, l) => Object.keys(p.eq).filter(i => p.eq[i] === l).map(i => esc(jug(i).nombre)).join(", ");
  return `<div class="card"><h2>${form.id ? "Editar partido" : "Nuevo partido"}</h2>
  <label for="fecha">Fecha</label><input type="date" id="fecha" value="${form.fecha}">
  <label for="cancha">Cancha</label><input id="cancha" list="canchas" value="${esc(form.cancha)}" autocomplete="off">
  <datalist id="canchas">${canchas.map(c => `<option value="${esc(c)}">`).join("")}</datalist>
  <label for="copa">Copa</label><input id="copa" list="copas" value="${esc(form.copa || "")}" autocomplete="off">
  <datalist id="copas">${[...new Set(D.partidos.map(p => p.copa).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join("")}</datalist>
  <div class="tres">${[["ga", "Equipo A"], ["gb", "Equipo B"], ["mis", "Mis goles"]].map(([k, t]) =>
    `<div><label for="${k}">${t}</label><input type="number" inputmode="numeric" min="0" id="${k}" value="${form[k]}"></div>`).join("")}</div>
  <label>Formación: A ${n("A")} · B ${n("B")}</label>
  ${porNombre().map(j => `<div class="fila">${cara(j)}<span class="n">${esc(j.nombre)}</span>
    <button class="${form.eq[j.id] === "A" ? "on" : ""}" aria-pressed="${form.eq[j.id] === "A"}" data-ac="eq" data-id="${j.id}" data-e="A">A</button>
    <button class="${form.eq[j.id] === "B" ? "on b" : ""}" aria-pressed="${form.eq[j.id] === "B"}" data-ac="eq" data-id="${j.id}" data-e="B">B</button></div>`).join("")
    || "<p>Primero cargá los jugadores en la pestaña Jugadores.</p>"}
  <button class="p" data-ac="guardarP">Guardar partido</button>
  ${form.id ? `<button class="s" data-ac="cancelarP">Cancelar</button><button class="s" data-ac="borrarP">Borrar partido</button>` : ""}</div>
  <div class="card"><h2>Historial</h2>${ordenados().reverse().map(p => `<div class="fila"><span class="n">
    <b>${p.ga} - ${p.gb}</b> · ${conCopa(p)} · ${fecha(p.fecha)}<br><small>A: ${nombres(p, "A")}<br>B: ${nombres(p, "B")}</small></span>
    <button data-ac="editarP" data-id="${p.id}" aria-label="Editar">✎</button></div>`).join("") || "<p class='mu'>Sin partidos todavía.</p>"}</div>`;
}

function jugadoresVista() {
  return `<div class="card"><h2>${ficha.id ? "Editar jugador" : "Nuevo jugador"}</h2>
  ${cara({ nombre: ficha.nombre || "?", foto: ficha.foto })}
  <label for="nombre">Nombre y apellido</label><input id="nombre" value="${esc(ficha.nombre)}" autocomplete="off">
  <label for="foto">Foto</label><input type="file" id="foto" accept="image/*">
  <label><input type="checkbox" id="soyyo" ${ficha.yo ? "checked" : ""}>Este soy yo</label>
  <button class="p" data-ac="guardarJ">Guardar jugador</button>
  ${ficha.id ? `<button class="s" data-ac="cancelarJ">Cancelar</button><button class="s" data-ac="borrarJ">Borrar jugador</button>` : ""}</div>
  <div class="card"><h2>Plantel (${D.jugadores.length})</h2>${porNombre().map(j => `<div class="fila">${cara(j)}
    <span class="n">${esc(j.nombre)}${j.yo ? " ★" : ""}</span><button data-ac="editarJ" data-id="${j.id}" aria-label="Editar">✎</button></div>`).join("")}</div>
  <div class="card"><h2>Backup</h2><p class="mu">Los datos están solo en este aparato. Exportá una copia cada tanto.</p>
  <button class="s" data-ac="exportar">Exportar backup</button>
  <label for="importar">Restaurar desde un archivo</label><input type="file" id="importar" accept=".json,application/json"></div>`;
}

function informeJugador(id) {
  const ps = ordenados(), j = jug(id), mios = ps.filter(p => p.eq[id]), res = mios.map(p => resultado(p, id));
  if (!res.length) return `<div class="card">Todavía no tiene partidos.</div>`;
  let racha = 0, mg = 0, mp = 0, ant;
  for (const r of res) {
    racha = r === ant ? racha + 1 : 1; ant = r;
    if (r === "G") mg = Math.max(mg, racha);
    if (r === "P") mp = Math.max(mp, racha);
  }
  const goles = mios.map(p => p.mis);
  let h = `<div class="card"><h2>General</h2>${texto(resumen(res))}
    <p>Racha actual: ${racha} ${{ G: "ganados", E: "empatados", P: "perdidos" }[ant]}<br>
    Mejor racha ganando: ${mg} · Peor perdiendo: ${mp}<br>Últimos 5: ${res.slice(-5).join(" ")}
    ${j.yo ? `<br>Goles: ${goles.reduce((a, b) => a + b, 0)} (${(goles.reduce((a, b) => a + b, 0) / goles.length).toFixed(2)} por partido, récord ${Math.max(...goles)})` : ""}</p></div>`;
  h += `<div class="card"><h2>Por cancha</h2>${[...new Set(mios.map(p => p.cancha))].map(c => {
    const l = mios.filter(p => p.cancha === c);
    return { c, s: resumen(l.map(p => resultado(p, id))), g: l.reduce((a, p) => a + p.mis, 0) };
  }).sort((a, b) => b.s.ef - a.s.ef).map(x => `<div class="fila"><span class="n"><b>${esc(x.c)}</b>${j.yo ? ` · goles ${x.g}` : ""}<br>${texto(x.s)}</span></div>`).join("")}</div>`;
  for (const [titulo, juntos] of [["Como compañero de", true], ["Enfrentando a", false]]) {
    const filas = porNombre().filter(o => o.id !== +id).map(o => ({
      o, s: resumen(mios.filter(p => p.eq[o.id] && (p.eq[o.id] === p.eq[id]) === juntos).map(p => resultado(p, id)))
    })).filter(f => f.s.n).sort((a, b) => b.s.pg - a.s.pg || b.s.n - a.s.n);
    const val = filas.filter(f => f.s.n >= MINIMO);
    const mejor = [...val].sort((a, b) => b.s.pg - a.s.pg || b.s.n - a.s.n)[0];
    const peor = [...val].sort((a, b) => b.s.pp - a.s.pp || b.s.n - a.s.n)[0];
    const et = juntos ? ["Mejor socio", "Peor socio"] : j.yo ? ["Tu hijo", "Tu bestia negra"] : ["Su hijo", "Su bestia negra"];
    h += `<div class="card"><h2>${titulo}</h2>
      ${mejor && mejor.s.g ? `<p>🏆 ${et[0]}: <b>${esc(mejor.o.nombre)}</b> (${mejor.s.pg}% de victorias)</p>` : ""}
      ${peor && peor.s.p ? `<p>⚠️ ${et[1]}: <b>${esc(peor.o.nombre)}</b> (${peor.s.pp}% de derrotas)</p>` : ""}
      ${filas.map(f => `<div class="fila">${cara(f.o)}<span class="n">${esc(f.o.nombre)}<br>${texto(f.s)}</span></div>`).join("") || "<p class='mu'>Sin datos.</p>"}
      <small>Los destacados piden al menos ${MINIMO} partidos.</small></div>`;
  }
  return h;
}

function informeDuelo(a, b) {
  const na = esc(jug(a).nombre), nb = esc(jug(b).nombre);
  const comp = ordenados().filter(p => p.eq[a] && p.eq[b]);
  const juntos = comp.filter(p => p.eq[a] === p.eq[b]), contra = comp.filter(p => p.eq[a] !== p.eq[b]);
  const res = l => l.map(p => resultado(p, a));
  const det = l => [...l].reverse().map(p => {
    const [f, c] = p.eq[a] === "A" ? [p.ga, p.gb] : [p.gb, p.ga];
    return `<div class="fila"><span class="n">${fecha(p.fecha)} · ${conCopa(p)}</span><b>${f}-${c}</b> ${resultado(p, a)}</div>`;
  }).join("");
  const rc = res(contra);
  const gf = contra.reduce((s, p) => s + (p.eq[a] === "A" ? p.ga : p.gb), 0);
  const gc = contra.reduce((s, p) => s + (p.eq[a] === "A" ? p.gb : p.ga), 0);
  const canchas = [...new Set(comp.map(p => p.cancha))].sort();
  return `<div class="card"><b>${na}</b> y <b>${nb}</b><br>Compartieron ${comp.length} partidos: ${juntos.length} juntos, ${contra.length} enfrentados.<br>
    <small>Marcadores y G/E/P vistos desde ${na}.</small></div>
    <div class="card"><h2>Juntos</h2>${juntos.length ? texto(resumen(res(juntos))) + det(juntos) : "Nunca jugaron en el mismo equipo."}</div>
    <div class="card"><h2>Enfrentados</h2>${contra.length ? `${na}: ${cuenta(rc, "G")} ganados<br>${nb}: ${cuenta(rc, "P")} ganados<br>Empates: ${cuenta(rc, "E")}<br>Goles de equipo: ${gf} - ${gc}` + det(contra) : "Nunca se enfrentaron."}</div>
    ${canchas.length ? `<div class="card"><h2>Por cancha</h2>${canchas.map(c => {
      const j = res(juntos.filter(p => p.cancha === c)), v = res(contra.filter(p => p.cancha === c));
      return `<div class="fila"><span class="n"><b>${esc(c)}</b>
        ${j.length ? `<br>Juntos: ${cuenta(j, "G")}G ${cuenta(j, "E")}E ${cuenta(j, "P")}P` : ""}
        ${v.length ? `<br>Enfrentados: ${na} ${cuenta(v, "G")} - ${cuenta(v, "P")} ${nb}, empates ${cuenta(v, "E")}` : ""}</span></div>`;
    }).join("")}</div>` : ""}`;
}

const sinJugadores = `<div class="card">Primero cargá jugadores.</div>`;
function informesVista() {
  if (!D.jugadores.length) return sinJugadores;
  if (!jug(selA)) selA = (yo() || porNombre()[0]).id;
  if (!jug(selB) || +selB === +selA) selB = "";
  return `<div class="card"><label for="selA">Jugador</label><select id="selA">${opciones(selA)}</select>
    <label for="selB">Comparar con (opcional)</label><select id="selB">${opciones(selB, "(nadie)")}</select></div>` +
    (selB ? informeDuelo(+selA, +selB) : informeJugador(+selA));
}

function tablaVista() {
  if (!D.jugadores.length) return sinJugadores;
  const ps = ordenados();
  const filas = porNombre().map(j => ({
    j, s: resumen(ps.map(p => resultado(p, j.id)).filter(Boolean)),
    t: mundial(ps, j.id).filter(e => e.estado === "campeon").length
  })).sort((a, b) => b.s.ef - a.s.ef || b.s.n - a.s.n);
  return `<div class="card"><table><tr><th>Jugador</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>Ef.%</th><th>★</th></tr>
    ${filas.map(f => `<tr data-ac="ver" data-id="${f.j.id}" tabindex="0"><td>${esc(f.j.nombre)}</td><td>${f.s.n}</td><td>${f.s.g}</td><td>${f.s.e}</td><td>${f.s.p}</td><td>${f.s.ef}</td><td>${f.t}</td></tr>`).join("")}
    </table><small>Ef.: puntos ganados sobre los posibles. ★: Mundiales ganados. Tocá un nombre para ver su informe.</small></div>`;
}

function mundialVista() {
  if (!D.jugadores.length) return sinJugadores;
  if (!jug(selM)) selM = (yo() || porNombre()[0]).id;
  const j = jug(selM), eds = mundial(ordenados(), j.id);
  let a = eds.at(-1);
  if (!a.partidos.length && eds.length > 1) a = eds.at(-2);
  const titulos = eds.filter(e => e.estado === "campeon").length;
  const estado = a.estado === "campeon" ? "¡Campeón del mundo!"
    : a.estado === "out" ? `Eliminado en ${ETAPAS[a.etapa]}. El próximo partido arranca otro Mundial.`
    : a.etapa === 0 ? `Fase de grupos: ${a.pts} pts en ${a.jg} de ${GRUPO_PARTIDOS} (se clasifica con ${GRUPO_PUNTOS}).`
    : `Próximo partido: ${ETAPAS[a.etapa]}. Si ganás, avanzás.`;
  return `<div class="card"><label for="selM">Mundial de</label><select id="selM">${opciones(selM)}</select></div>
  <div class="llave"><b>${a.partidos.at(-1)?.p.copa ? esc(a.partidos.at(-1).p.copa) : `Mundial N° ${a.num}`}</b> · Títulos: ${titulos} ★<p>${estado}</p>
  ${ETAPAS.map((e, i) => {
    const marc = a.partidos.filter(x => x.etapa === i).map(({ p, r }) =>
      `${r} ${p.eq[j.id] === "A" ? `${p.ga}-${p.gb}` : `${p.gb}-${p.ga}`} · ${conCopa(p)}`);
    const cls = i > a.etapa ? "" : a.estado === "out" && i === a.etapa ? "si out" : i < a.etapa ? "si pasada" : "si";
    return `<div class="paso ${cls}"><div class="aro">${i <= a.etapa ? cara(j) : ""}</div><div><b>${e}</b>${marc.map(m => `<small>${m}</small>`).join("")}</div></div>`;
  }).join("")}</div>`;
}

const VISTAS = [["⚽", "Partidos", partidosVista], ["👤", "Jugadores", jugadoresVista], ["📊", "Informes", informesVista], ["📋", "Tabla", tablaVista], ["🏆", "Mundial", mundialVista]];
function pintar() {
  $("#vista").innerHTML = VISTAS[tab][2]();
  $("#titulo").textContent = "Fulbito · " + VISTAS[tab][1];
  $("#nav").innerHTML = VISTAS.map(([i, t], n) => `<button class="${n === tab ? "on" : ""}" data-ac="tab" data-id="${n}" title="Tecla ${n + 1}">${i}<br>${t}</button>`).join("");
}
// Redibuja sin perder el foco (para manejarlo con teclado)
function repintar(sel) { const y = scrollY; pintar(); scrollTo(0, y); if (sel) $(sel)?.focus({ preventScroll: true }); }
const ir = n => { tab = n; pintar(); scrollTo(0, 0); };

async function guardarPartido() {
  const cancha = form.cancha.trim().replace(/\s+/g, " ");
  const [ga, gb, mis] = [form.ga, form.gb, form.mis].map(Number);
  const copa = (form.copa || "").trim().replace(/\s+/g, " ");
  if (!form.fecha) return alert("Falta la fecha.");
  if (!cancha) return alert("Falta la cancha.");
  if (![ga, gb, mis].every(v => Number.isInteger(v) && v >= 0)) return alert("Revisá los goles.");
  const l = Object.values(form.eq), na = cuenta(l, "A"), nb = cuenta(l, "B");
  if (!na || !nb) return alert("Cargá los dos equipos.");
  const e = yo() && form.eq[yo().id];
  if (e && mis > (e === "A" ? ga : gb)) return alert("Tenés más goles que tu equipo.");
  if (!e && mis) return alert("Cargaste goles tuyos pero no estás en ningún equipo.");
  if ((na !== 5 || nb !== 5) && !confirm(`Quedaron ${na} contra ${nb}. ¿Guardo igual?`)) return;
  const misma = D.partidos.find(p => p.cancha.toLowerCase() === cancha.toLowerCase());
  const p = { ...form, id: form.id || Date.now(), cancha: misma && misma.id !== form.id ? misma.cancha : cancha, copa: D.partidos.find(p => p.copa?.toLowerCase() === copa.toLowerCase() && p.id !== form.id)?.copa || copa, ga, gb, mis };
  D.partidos = D.partidos.filter(x => x.id !== p.id).concat(p);
  await grabar(); form = nuevoForm(); ir(0);
}
async function guardarJugador() {
  const nombre = ficha.nombre.trim().replace(/\s+/g, " ");
  if (!nombre) return alert("Falta el nombre.");
  if (D.jugadores.some(j => j.id !== ficha.id && j.nombre.toLowerCase() === nombre.toLowerCase())) return alert("Ya hay un jugador con ese nombre.");
  if (ficha.yo) D.jugadores.forEach(j => j.yo = false);
  const j = { ...ficha, nombre, id: ficha.id || Date.now() };
  D.jugadores = D.jugadores.filter(x => x.id !== j.id).concat(j);
  await grabar(); ficha = nuevaFicha(); repintar("#nombre");
}
// Recorta la foto al centro y la achica para que ocupe poco
async function achicar(archivo) {
  const img = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const l = Math.min(img.width, img.height), c = document.createElement("canvas");
  c.width = c.height = 256;
  c.getContext("2d").drawImage(img, (img.width - l) / 2, (img.height - l) / 2, l, l, 0, 0, 256, 256);
  return c.toDataURL("image/jpeg", .85);
}
function exportar() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(D)], { type: "application/json" }));
  a.download = `fulbito-backup-${hoy()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function valido(d) {
  if (!Array.isArray(d?.jugadores) || !Array.isArray(d?.partidos)) return false;
  const ids = new Set(d.jugadores.map(j => j.id));
  return d.jugadores.every(j => Number.isInteger(j.id) && typeof j.nombre === "string" && (!j.foto || /^data:image\//.test(j.foto)))
    && d.partidos.every(p => Number.isInteger(p.id) && /^\d{4}-\d\d-\d\d$/.test(p.fecha) && typeof p.cancha === "string" && (p.copa === undefined || typeof p.copa === "string")
      && [p.ga, p.gb, p.mis].every(Number.isInteger) && p.eq && Object.entries(p.eq).every(([i, e]) => ids.has(+i) && (e === "A" || e === "B")));
}

document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-ac]");
  if (!b) return;
  const { ac, id, e } = b.dataset;
  if (ac === "tab") ir(+id);
  else if (ac === "eq") { if (form.eq[id] === e) delete form.eq[id]; else form.eq[id] = e; repintar(`[data-ac=eq][data-id="${id}"][data-e="${e}"]`); }
  else if (ac === "guardarP") await guardarPartido();
  else if (ac === "cancelarP") { form = nuevoForm(); ir(0); }
  else if (ac === "editarP") { form = structuredClone(D.partidos.find(p => p.id === +id)); ir(0); }
  else if (ac === "borrarP" && confirm("¿Borro este partido?")) { D.partidos = D.partidos.filter(p => p.id !== form.id); await grabar(); form = nuevoForm(); ir(0); }
  else if (ac === "guardarJ") await guardarJugador();
  else if (ac === "cancelarJ") { ficha = nuevaFicha(); repintar(); }
  else if (ac === "editarJ") { ficha = { ...jug(id) }; ir(1); }
  else if (ac === "borrarJ") {
    if (D.partidos.some(p => p.eq[ficha.id])) return alert("Tiene partidos cargados. Podés renombrarlo.");
    if (!confirm(`¿Borro a ${jug(ficha.id).nombre}?`)) return;
    D.jugadores = D.jugadores.filter(j => j.id !== ficha.id); delete form.eq[ficha.id];
    await grabar(); ficha = nuevaFicha(); repintar();
  }
  else if (ac === "ver") { selA = +id; selB = ""; ir(2); }
  else if (ac === "exportar") exportar();
});
document.addEventListener("input", ev => {
  const { id, value, checked } = ev.target;
  if (["fecha", "cancha", "copa", "ga", "gb", "mis"].includes(id)) form[id] = value;
  else if (id === "nombre") ficha.nombre = value;
  else if (id === "soyyo") ficha.yo = checked;
});
document.addEventListener("change", async ev => {
  const t = ev.target;
  if (t.id === "selA") { selA = +t.value; repintar("#selA"); }
  else if (t.id === "selB") { selB = t.value; repintar("#selB"); }
  else if (t.id === "selM") { selM = +t.value; repintar("#selM"); }
  else if (t.id === "foto" && t.files[0]) {
    try { ficha.foto = await achicar(t.files[0]); repintar(); }
    catch { alert("No pude abrir esa imagen."); }
  } else if (t.id === "importar" && t.files[0]) {
    try {
      const d = JSON.parse(await t.files[0].text());
      if (!valido(d)) throw 0;
      if (!confirm("Esto reemplaza todos los datos actuales. ¿Seguimos?")) return;
      D = d; await grabar(); form = nuevoForm(); ficha = nuevaFicha(); ir(0);
    } catch { alert("Ese archivo no es un backup válido."); }
  }
});
document.addEventListener("keydown", ev => {
  if (ev.ctrlKey && ev.key.toLowerCase() === "s") { ev.preventDefault(); if (tab === 0) guardarPartido(); if (tab === 1) guardarJugador(); return; }
  if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
  if (ev.key === "Enter" && ev.target.matches("tr[data-ac]")) return ev.target.click();
  if (ev.key === "Enter" && ev.target.id === "nombre") return guardarJugador();
  if (ev.target.matches("input,select")) return;
  if (ev.key >= "1" && ev.key <= "5") ir(ev.key - 1);
});

(async () => {
  try { base = await abrir(); D = (await leer()) || D; }
  catch { $("#vista").textContent = "No se puede guardar en este navegador (¿modo incógnito?)."; return; }
  form = nuevoForm(); ficha = nuevaFicha(); pintar();
  navigator.storage?.persist?.();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
})();
