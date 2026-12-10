-- Run once in the SQL Editor of the existing Supabase project.
-- No patient data is inserted and no existing tables are dropped.
begin;

create table if not exists public.crm_dental_patients (
  id bigint generated always as identity primary key check (id <= 9007199254740991),
  name text not null check (length(trim(name)) between 2 and 100),
  birthday date not null,
  document_type text not null default 'DNI' check (document_type in ('DNI', 'CE', 'Pasaporte', 'Otro')),
  document_number text not null default '',
  status text not null default 'consulta' check (status in ('activo', 'alta', 'consulta', 'en proceso', 'evaluacion', 'inactivo')),
  data_json jsonb not null check (jsonb_typeof(data_json) = 'object'),
  created_on date not null default ((now() at time zone 'America/Lima')::date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0)
);

create unique index if not exists crm_dental_patients_document_unique
  on public.crm_dental_patients(document_type, document_number)
  where document_number <> '';
create index if not exists crm_dental_patients_name on public.crm_dental_patients(name);

create or replace function public.crm_dental_patient_updated()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := pg_catalog.clock_timestamp();
  new.created_at := old.created_at;
  new.created_on := old.created_on;
  return new;
end;
$$;

create trigger crm_dental_patient_updated
  before update on public.crm_dental_patients
  for each row execute function public.crm_dental_patient_updated();

-- The current admin login belongs to Nuxt, not Supabase Auth.
-- Only the authenticated Nuxt server may access these clinical records.
alter table public.crm_dental_patients enable row level security;
revoke all on table public.crm_dental_patients from public, anon, authenticated;
grant select, insert, update on table public.crm_dental_patients to service_role;
grant usage, select on sequence public.crm_dental_patients_id_seq to service_role;

notify pgrst, 'reload schema';
commit;
