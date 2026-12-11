-- Permite eliminar citas solo desde el servidor privado del CRM.
-- No elimina filas ni concede acceso a anon o authenticated.
begin;
grant delete on table public.crm_dental_appointments to service_role;
notify pgrst, 'reload schema';
commit;
