-- Base de datos de la web "Palpa Roca por Marcos Ruiz" (abierta, sin registro).
-- Ya aplicado en el proyecto palparoca-kilter. Para repetirlo en otro nuevo: SQL Editor > Run, una sola vez.

create table public.vias (
  id uuid primary key default gen_random_uuid(),
  autor text not null check (char_length(btrim(autor)) between 2 and 30),
  nombre text not null check (char_length(btrim(nombre)) between 2 and 60),
  nivel int not null check (nivel between 1 and 9),
  estilo text check (estilo in ('Estática','Dinámica')),
  angulo int not null check (angulo between 0 and 70 and angulo % 5 = 0),
  enlace text not null check (char_length(enlace) < 400 and enlace ~ '^https://([a-z0-9-]+\.)*(kiltergrips|kilterboardapp)\.com/'),
  creado timestamptz not null default now(),
  clics int not null default 0 -- veces que se ha pulsado "Abrir en Kilter"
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

-- Suma un clic a una vía. Es la única forma de cambiar "clics" desde la web.
create function public.contar_clic(via uuid) returns void
language sql security definer set search_path = '' as $$
  update public.vias set clics = clics + 1 where id = via
$$;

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

-- Para hacerte administrador: crea tu usuario en Authentication > Users y luego ejecuta esto con tu correo:
-- insert into public.admins select id from auth.users where email = 'TU_CORREO';
