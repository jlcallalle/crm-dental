-- Catálogo exclusivo del CRM Dental. Los costos de la ficha están vacíos.
-- Migración idempotente: conserva precios y registros existentes.
begin;
create table if not exists public.crm_dental_services (
  id bigint generated always as identity primary key check (id <= 9007199254740991),
  name text not null check (length(btrim(name)) between 2 and 200),
  price numeric(12,2) check (price between 0 and 1000000),
  active boolean not null default true,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists crm_dental_services_name_unique on public.crm_dental_services (lower(btrim(name)));
create or replace function public.crm_dental_service_updated()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := pg_catalog.clock_timestamp();
  new.created_at := old.created_at;
  return new;
end;
$$;
revoke all on function public.crm_dental_service_updated() from public, anon, authenticated;
do $$
begin
  if not exists (select 1 from pg_catalog.pg_trigger where tgname = 'crm_dental_service_updated' and tgrelid = 'public.crm_dental_services'::regclass) then
    create trigger crm_dental_service_updated before update on public.crm_dental_services for each row execute function public.crm_dental_service_updated();
  end if;
end;
$$;
alter table public.crm_dental_services enable row level security;
revoke all on table public.crm_dental_services from public, anon, authenticated;
grant select, insert, update on table public.crm_dental_services to service_role;
revoke all on sequence public.crm_dental_services_id_seq from public, anon, authenticated;
grant usage, select on sequence public.crm_dental_services_id_seq to service_role;
insert into public.crm_dental_services (name) values
  ('Cirugía bucal'),
  ('Exodoncia simple'),
  ('Exodoncia compleja'),
  ('Exodoncia de tercera molar'),
  ('Apicectomía'),
  ('Implantes'),
  ('Resina simple'),
  ('Resina compuesta'),
  ('Reconstrucción'),
  ('Endodoncia de incisivo o canino'),
  ('Endodoncia de premolar'),
  ('Endodoncia de molar'),
  ('Retratamiento de endodoncia'),
  ('Puente'),
  ('Corona'),
  ('Perno colado'),
  ('Perno prefabricado'),
  ('Incrustación'),
  ('Carillas de porcelana'),
  ('Prótesis removible acrílica'),
  ('Prótesis removible metálica'),
  ('Ortodoncia fija'),
  ('Profilaxis / destartraje'),
  ('Fluorización'),
  ('Blanqueamiento láser'),
  ('Blanqueamiento con férula'),
  ('Radiografías'),
  ('Sellantes'),
  ('Pulpotomía / pulpectomía'),
  ('Otros')
on conflict do nothing;
notify pgrst, 'reload schema';
commit;
