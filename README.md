# Palpa Roca por Marcos Ruiz

Web no oficial con las vías de la Kilter Board del rocódromo Palpa Roca, ordenadas por nivel (1 a 9).
Cualquiera puede añadir la suya sin registrarse.

Es una web estática, sin paso de compilación: Vercel publica los archivos tal cual (preset "Other").

- `index.html`, `app.js`, `estilo.css`: la web.
- `datos.js`: lectura y guardado de vías (Supabase, o vías de ejemplo si `config.js` está vacío).
- `supabase.js`: librería supabase-js 2.120.0, copiada de npm.
- Quien sube una vía puede corregirla o borrarla desde el mismo navegador: guarda una clave en `localStorage` y la base de datos la comprueba (tabla `claves`).
- Corregir o borrar cualquier vía: `/#marcos` (no está enlazado en la web), solo para cuentas de la tabla `admins`.
- `config.js`: URL y clave publishable de Supabase.
- `supabase/esquema.sql`: tablas y permisos; se ejecuta una vez en el SQL Editor de Supabase.
