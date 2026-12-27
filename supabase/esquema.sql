-- Base de datos de la web "Palpa Roca por Marcos Ruiz" (abierta, sin registro).
-- Ya aplicado en el proyecto palparoca-kilter. Para repetirlo en otro nuevo: SQL Editor > Run, una sola vez.

create table public.vias (
  id uuid primary key default gen_random_uuid(),
  autor text not null check (char_length(btrim(autor)) between 2 and 30),
  nombre text not null check (char_length(btrim(nombre)) between 2 and 60),
  nivel int not null check (nivel between 1 and 9),
  estilo text check (estilo in ('Dinámicos','Coordinación','Fuerza/Bloqueos','Resistencia')),
  angulo int not null check (angulo between 0 and 70 and angulo % 5 = 0),
  enlace text not null check (char_length(enlace) < 400 and enlace ~ '^https://([a-z0-9-]+\.)*(kiltergrips|kilterboardapp)\.com/'),
  creado timestamptz not null default now(),
  clics int not null default 0 -- veces que se ha pulsado "Abrir en Kilter" desde siempre
);

-- Quién puede corregir y borrar vías. Se rellena a mano (ver el final).
create table public.admins (id uuid primary key references auth.users on delete cascade);

create function public.soy_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where id = auth.uid())
$$;

-- Tope contra el spam: como mucho 40 vías nuevas por hora entre todos.
create function public.cabe_otra() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 40 from public.vias where creado > now() - interval '1 hour'
$$;

-- Clics de cada vía por día, para "Vías más populares" de los últimos 7 días. No guarda quién pulsa.
create table public.clics_dia (
  via uuid references public.vias on delete cascade,
  dia date not null default (now() at time zone 'Europe/Madrid')::date,
  n int not null default 1,
  primary key (via, dia)
);
alter table public.clics_dia enable row level security;
revoke all on public.clics_dia from anon, authenticated;

-- Suma un clic a una vía, al total y al día de hoy. Es la única forma de cambiar los clics desde la web.
create function public.contar_clic(via uuid) returns void
language sql security definer set search_path = '' as $$
  update public.vias set clics = clics + 1 where id = contar_clic.via;
  insert into public.clics_dia as c (via) select v.id from public.vias v where v.id = contar_clic.via
    on conflict (via, dia) do update set n = c.n + 1;
$$;

-- Clics de los últimos 7 días, contando hoy.
create function public.clics_semana() returns table (via uuid, n bigint)
language sql stable security definer set search_path = '' as $$
  select c.via, sum(c.n) from public.clics_dia c where c.dia > (now() at time zone 'Europe/Madrid')::date - 7 group by c.via
$$;
revoke execute on function public.clics_semana() from public, anon, authenticated;
grant execute on function public.clics_semana() to anon, authenticated;

revoke all on public.vias, public.admins from anon, authenticated;
revoke execute on function public.soy_admin(), public.cabe_otra(), public.contar_clic(uuid) from public, anon, authenticated;
grant execute on function public.soy_admin() to authenticated;
grant execute on function public.cabe_otra(), public.contar_clic(uuid) to anon, authenticated;
grant select on public.vias to anon, authenticated;
grant insert (autor, nombre, nivel, estilo, angulo, enlace) on public.vias to anon, authenticated;
grant update (autor, nombre, nivel, estilo, angulo, enlace) on public.vias to authenticated;
grant delete on public.vias to authenticated;

alter table public.vias enable row level security;
alter table public.admins enable row level security;

create policy "ver" on public.vias for select using (true);
create policy "subir" on public.vias for insert to anon, authenticated with check ((select public.cabe_otra()));
create policy "corregir" on public.vias for update to authenticated using ((select public.soy_admin()));
create policy "borrar" on public.vias for delete to authenticated using ((select public.soy_admin()));

-- Clave secreta de cada vía: la guarda el navegador que la subió y permite corregirla o borrarla sin cuenta.
-- Nadie puede leer esta tabla desde la web; solo la usan las tres funciones siguientes.
create table public.claves (
  via uuid primary key references public.vias on delete cascade,
  clave uuid not null
);
alter table public.claves enable row level security;
revoke all on public.claves from anon, authenticated;

create function public.crear_via(datos jsonb, clave uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nueva uuid;
begin
  if not public.cabe_otra() then raise exception 'Demasiadas vías seguidas' using errcode = '42501'; end if;
  insert into public.vias (autor, nombre, nivel, estilo, angulo, enlace)
    select d.autor, d.nombre, d.nivel, d.estilo, d.angulo, d.enlace
    from jsonb_to_record(datos) as d(autor text, nombre text, nivel int, estilo text, angulo int, enlace text)
    returning id into nueva;
  insert into public.claves values (nueva, crear_via.clave);
  return nueva;
end $$;

create function public.cambiar_mia(id uuid, clave uuid, datos jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.vias v set autor = d.autor, nombre = d.nombre, nivel = d.nivel, estilo = d.estilo, angulo = d.angulo, enlace = d.enlace
    from public.claves c, jsonb_to_record(datos) as d(autor text, nombre text, nivel int, estilo text, angulo int, enlace text)
    where v.id = cambiar_mia.id and c.via = v.id and c.clave = cambiar_mia.clave;
  if not found then raise exception 'Clave incorrecta' using errcode = 'P0002'; end if;
end $$;

create function public.borrar_mia(id uuid, clave uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.vias v using public.claves c
    where v.id = borrar_mia.id and c.via = v.id and c.clave = borrar_mia.clave;
  if not found then raise exception 'Clave incorrecta' using errcode = 'P0002'; end if;
end $$;

revoke execute on function public.crear_via(jsonb, uuid), public.cambiar_mia(uuid, uuid, jsonb), public.borrar_mia(uuid, uuid) from public, anon, authenticated;
grant execute on function public.crear_via(jsonb, uuid), public.cambiar_mia(uuid, uuid, jsonb), public.borrar_mia(uuid, uuid) to anon, authenticated;

-- Para hacerte administrador: crea tu usuario en Authentication > Users y luego ejecuta esto con tu correo:
-- insert into public.admins select id from auth.users where email = 'TU_CORREO';
