-- Agenda persistente del CRM Dental. No inserta citas de prueba ni modifica pacientes.
begin;
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions, pg_catalog;
create table if not exists public.crm_dental_appointments (
  id bigint generated always as identity primary key check (id <= 9007199254740991),
  patient_id bigint not null references public.crm_dental_patients(id) on delete restrict,
  appointment_date date not null,
  start_time time without time zone not null,
  duration integer not null default 60 check (duration in (15,30,45,60,90,120)),
  dentist text not null check (length(btrim(dentist)) between 1 and 150),
  consulting_room text not null check (length(btrim(consulting_room)) between 1 and 150),
  treatment text not null check (length(btrim(treatment)) between 1 and 250),
  status text not null default 'programado' check (status in ('programado','confirmada','asistio','cancelada','no_asistio')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  dentist_key text generated always as (lower(btrim(dentist))) stored,
  scheduled_period tsrange generated always as (tsrange(appointment_date + start_time, appointment_date + start_time + duration * interval '1 minute', '[)')) stored,
  constraint crm_dental_appointments_hours check (
    extract(isodow from appointment_date) between 1 and 6
    and extract(second from start_time) = 0
    and extract(minute from start_time)::integer % 15 = 0
    and start_time >= time '09:00'
    and start_time < time '20:00'
    and start_time + duration * interval '1 minute' <= time '20:00'
    and (start_time >= time '14:00' or start_time + duration * interval '1 minute' <= time '12:00')
  ),
  constraint crm_dental_appointments_dentist_overlap exclude using gist
    (dentist_key with =, scheduled_period with &&)
    where (status not in ('cancelada','no_asistio'))
);
create index if not exists crm_dental_appointments_patient on public.crm_dental_appointments(patient_id);
create index if not exists crm_dental_appointments_date on public.crm_dental_appointments(appointment_date, start_time);
create or replace function public.crm_dental_appointment_updated()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := pg_catalog.clock_timestamp();
  new.created_at := old.created_at;
  return new;
end;
$$;
revoke all on function public.crm_dental_appointment_updated() from public, anon, authenticated;
do $$
begin
  if not exists (select 1 from pg_catalog.pg_trigger where tgname = 'crm_dental_appointment_updated' and tgrelid = 'public.crm_dental_appointments'::regclass) then
    create trigger crm_dental_appointment_updated before update on public.crm_dental_appointments for each row execute function public.crm_dental_appointment_updated();
  end if;
end;
$$;
alter table public.crm_dental_appointments enable row level security;
revoke all on table public.crm_dental_appointments from public, anon, authenticated;
grant select, insert, update on table public.crm_dental_appointments to service_role;
revoke all on sequence public.crm_dental_appointments_id_seq from public, anon, authenticated;
grant usage, select on sequence public.crm_dental_appointments_id_seq to service_role;
comment on table public.crm_dental_appointments is 'Citas CRM Dental: fecha y hora locales de America/Lima. Acceso solo desde el servidor autorizado.';
notify pgrst, 'reload schema';
commit;
