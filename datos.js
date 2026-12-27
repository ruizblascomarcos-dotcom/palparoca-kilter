// Acceso a los datos. Dos versiones con las mismas funciones:
// Supabase (la real) y una de prueba en memoria, que se usa si config.js está vacío.
function datosSupabase(sb, url, clave) {
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  return {
    async soyAdmin() { const { data } = await sb.auth.getSession(); return !!data.session && !!ok(await sb.rpc("soy_admin")); },
    // Supabase devuelve como mucho 1000 filas por petición: se piden por páginas.
    async leer() {
      const semana = sb.rpc("clics_semana").then(({ data }) => new Map(data?.map(c => [c.via, c.n])));
      const todo = [];
      for (;;) {
        const filas = ok(await sb.from("vias").select("*").order("creado", { ascending: false }).order("id").range(todo.length, todo.length + 999));
        todo.push(...filas);
        if (filas.length < 1000) { const s = await semana; return todo.map(v => ({ ...v, semana: s.get(v.id) ?? 0 })); }
      }
    },
    async crear(datos, clave) { return ok(await sb.rpc("crear_via", { datos, clave })); },
    // Con la clave de la vía cambia o borra quien la subió; sin ella, solo el administrador.
    async cambiar(id, datos, clave) { ok(await (clave ? sb.rpc("cambiar_mia", { id, clave, datos }) : sb.from("vias").update(datos).eq("id", id))); },
    async borrar(id, clave) { ok(await (clave ? sb.rpc("borrar_mia", { id, clave }) : sb.from("vias").delete().eq("id", id))); },
    // keepalive: el aviso llega aunque el móvil salte a la app de Kilter al momento.
    async contar(id) { await fetch(url + "/rest/v1/rpc/contar_clic", { method: "POST", keepalive: true, headers: { apikey: clave, "Content-Type": "application/json" }, body: JSON.stringify({ via: id }) }); },
    async entrar(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async salir() { await sb.auth.signOut(); },
  };
}

function datosPrueba() {
  const K = "https://portal.kiltergrips.com/search/climbs?angle=20&climbUuid=f8ec6c6e-4247-4191-b9bf-0c59df72d297";
  let admin = false, n = 0;
  const via = (autor, nombre, nivel, estilo, angulo) => ({ id: "v" + n++, autor, nombre, nivel, estilo, angulo, enlace: K, semana: 0 });
  let t = [
    via("Leo de prueba", "Otra prueba de Leo", 6, "Dinámicos", 45),
    via("Ana de prueba", "Otra prueba de Ana", 7, "Dinámicos", 45), via("Noa de prueba", "Prueba de Noa", 3, "Resistencia", 15),
    via("Leo de prueba", "Prueba de Leo", 5, "Dinámicos", 40), via("Ana de prueba", "Prueba de Ana", 5, "Resistencia", 25),
    via("Marcos Ruiz", "Vía de prueba 1", 5, "Resistencia", 20), via("Marcos Ruiz", "Vía de prueba 2", 5, "Dinámicos", 40),
    via("Marcos Ruiz", "Vía de prueba 3", 5, "Dinámicos", 30), via("Marcos Ruiz", "Vía de prueba 4", 5, "Resistencia", 20),
  ];
  // En el enlace público, mientras no haya base de datos: solo las vías de ejemplo de Marcos y sin acceso de administrador.
  const publica = !!window.CONFIG?.publica;
  if (publica) t = t.filter(v => v.autor === "Marcos Ruiz");
  return {
    prueba: true, publica, ver(quien) { admin = !!quien; },
    async soyAdmin() { return admin; },
    async leer() { return t.map(v => ({ ...v })); },
    async crear(v) { const id = crypto.randomUUID(); t.unshift({ id, semana: 0, ...v }); return id; },
    async cambiar(id, v) { Object.assign(t.find(x => x.id === id), v); },
    async borrar(id) { t = t.filter(v => v.id !== id); },
    async contar(id) { t.find(v => v.id === id).semana++; },
    async entrar() { if (publica) throw new Error("Invalid login"); admin = true; },
    async salir() { admin = false; },
  };
}

async function abrirDatos() {
  const { url, clave } = window.CONFIG ?? {};
  if (!url || !clave) return datosPrueba();
  await new Promise((bien, mal) => {
    const s = document.createElement("script");
    s.src = "supabase.js";
    s.onload = bien; s.onerror = () => mal(new Error("No se pudo cargar Supabase"));
    document.head.append(s);
  });
  return datosSupabase(window.supabase.createClient(url, clave), url, clave);
}
