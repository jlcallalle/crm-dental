# CRM Dental

Dashboard en Nuxt 4 y Vue 3, adaptado del diseño HTML de `theme-mininal`.

## Ejecutar

```bash
npm ci
npm run dev
```

Abre http://localhost:3000. Para producción, ejecuta `npm run build` y `npm run preview`.

## Dashboard

- Indicadores del día seleccionado, agenda y detalle de citas.
- Creación de pacientes y citas mediante formularios con validación.
- Cambios de estado, filtros de paciente y estado, orden y navegación mensual.
- Cumpleaños próximos y horarios disponibles de lunes a sábado.
- Menú lateral adaptable a escritorio y móvil; diálogos accesibles con cierre mediante Escape.

Los pacientes y las historias clínicas usan Supabase al completar la configuración siguiente. La agenda de citas sigue en memoria y se reinicia al recargar. No se insertan pacientes ficticios. Cuando faltan permisos o configuración, la aplicación muestra un aviso y no simula un guardado.

## Base de datos Supabase

Se utiliza el proyecto existente; no se crea otro proyecto ni se usa SQLite. La tabla dedicada es `public.crm_dental_patients`, separada de las tablas de otros módulos o aplicaciones del proyecto.

1. Aplica `supabase/migrations/20261203000100_create_crm_patients.sql` en el SQL Editor o con las herramientas de migración de Supabase. El script crea la tabla, índices, control de versión, RLS y permisos exclusivos para el servidor.
2. Conserva `NUXT_PUBLIC_SUPABASE_URL` en `.env` y añade `NUXT_SUPABASE_SECRET_KEY` con una clave privada `sb_secret_...` del mismo proyecto. También se admite una clave JWT `service_role` heredada. Una clave `sb_publishable_...` no permite el acceso privado del servidor con el login actual.
3. Reinicia `npm run dev`. En producción, configura además `NUXT_SUPABASE_URL` con la URL del proyecto.

El secreto solo está en la configuración privada de Nuxt: nunca debe estar en una variable `NUXT_PUBLIC_*`. La clave publicable es opcional para este flujo; los formularios llaman al servidor Nuxt, que comprueba la sesión y el rol antes de consultar Supabase. Los pacientes se consultan a través de las API privadas del CRM; no se concede acceso directo a `anon` ni a `authenticated`.

Las API son `GET/POST /api/patients` y `GET/PATCH /api/patients/:id`. Se validan los campos, los documentos duplicados y las versiones para no sobrescribir cambios de otra sesión. La historia completa, el odontograma, presupuesto y evolución se guardan en `data_json` (JSONB), junto con los campos indexados del paciente.

`npm run test:supabase` prueba el adaptador con respuestas simuladas, sin usar claves reales ni escribir datos en el proyecto. `npm run test:clinical` comprueba los cálculos clínicos. Las pruebas locales no sustituyen la verificación del proyecto después de aplicar la migración y configurar la clave privada.

## Acceso

Abre `/login` e ingresa con el correo y contraseña de una cuenta de Supabase Auth autorizada para el CRM. El usuario fijo `admin` se ha reemplazado por cuentas individuales. Al iniciar sesión se abre el dashboard. Todas las páginas del CRM requieren sesión; el menú del usuario permite cerrarla.

Supabase Auth valida las credenciales y almacena las contraseñas. Nuxt conserva únicamente el identificador del usuario en una cookie cifrada HttpOnly de ocho horas. En cada solicitud protegida se comprueban el rol y bloqueo actuales contra Auth. Configura `NUXT_SESSION_PASSWORD` con un secreto aleatorio de al menos 32 caracteres para conservar las sesiones entre reinicios o compartirlas entre instancias; sin configurarlo se genera un secreto temporal al iniciar el servidor. Usa HTTPS en el despliegue para que la cookie sea Secure.

## Usuarios

`/users` lista cuentas del CRM y `/users/create` permite crearlas. Solo el administrador puede acceder a estas rutas y a `GET/POST /api/users`. El rol se guarda en `app_metadata.crm_dental_role`, editable únicamente por el servidor: `admin` gestiona cuentas y pacientes, `staff` accede a pacientes, dashboard y agenda. Las cuentas sin este atributo no acceden al CRM, aunque pertenezcan al mismo proyecto Supabase. Nunca se usan roles enviados desde el navegador para autorizar solicitudes.

Los usuarios se guardan en **Supabase → Authentication → Users**, no en una tabla pública. No hace falta una migración nueva. El formulario requiere nombre, correo, contraseña de al menos ocho caracteres y rol; activa la cuenta sin enviar correos. El administrador comparte las credenciales con la persona autorizada. El listado no expone contraseñas, tokens ni metadatos internos. La administración de roles y bloqueos de cuentas existentes puede realizarse desde Supabase Auth; el módulo actual incluye listado y creación.

El administrador `santoyomalca12@gmail.com` se creó desde **Authentication → Users** y tiene `app_metadata.crm_dental_role = "admin"`. Se conserva la contraseña configurada allí. Las cuentas creadas directamente en Supabase necesitan ese atributo (`admin` o `staff`) para acceder al CRM; crear la cuenta por sí solo no concede permisos. Las pruebas de acceso usan un servidor Auth simulado aislado y nunca crean usuarios de prueba en Supabase.

## Rutas de los módulos

- `/`: dashboard.
- `/login`: inicio de sesión.
- `/users`: listado de usuarios, solo administradores.
- `/users/create`: creación de usuarios, solo administradores.
- `/patients`: listado y búsqueda de pacientes.
- `/patients/create`: registro de pacientes; al guardar vuelve a `/patients`.
- `/patients/:id`: historia clínica estomatológica del paciente, accesible desde su nombre en el listado.
- `/appointments`: listado de citas con filtros.
- `/appointments/create`: registro de citas; al guardar vuelve a `/appointments`.
- `/calendar`: agenda filtrada por día.

El menú y las acciones rápidas navegan a páginas Nuxt. Los enlaces antiguos `/?panel=patients`, `/?panel=patient` y `/?panel=appointment` redirigen a sus rutas actuales. La selección de fecha y horario desde el dashboard se comparte con el formulario de citas durante la navegación.

## Organización

La historia clínica adapta la ficha física suministrada: afiliación, antecedentes personales y familiares, alergias a medicamentos, examen extraoral e intraoral, diagnóstico, plan de tratamiento, observaciones, odontograma de 52 piezas, presupuesto de servicios y evolución con profesional, abono y saldo en soles. Las firmas se identifican como pendientes de realizar en el formato físico; no se generan firmas electrónicas. El odontograma es esquemático, registra una condición por pieza con superficies y notas, y presenta su propia leyenda de colores.

Los cambios de la historia se confirman con **Guardar historia clínica**; los datos de afiliación tienen su propio botón de guardado. Una vez configurado Supabase, ambos se conservan en la nube. Los costos se ingresan manualmente. Los saldos se recalculan en orden cronológico sobre el presupuesto actual; no constituyen un libro contable histórico.

Ejecuta `npm run test:clinical` para verificar cálculos, edades y numeración del odontograma; `npm run test:users` verifica el adaptador de usuarios. Después de `npm run build`, `npm run test:auth` inicia servidores locales aislados para verificar sesiones, permisos y rutas protegidas.

- `app/layouts/default.vue`: estructura principal y comportamiento del menú móvil.
- `app/components/`: encabezado, navegación, indicadores y diálogo reutilizable.
- `app/pages/index.vue`: dashboard e interacciones de demostración.
- `app/composables/useDentalDashboard.ts`: datos compartidos y disponibilidad.
- `app/types/dashboard.ts`: interfaces de pacientes, citas y estados.
- `app/assets/theme/`: estilos y recursos locales adaptados del tema.
- `app/assets/css/dental.css`: ajustes para Nuxt y pantallas pequeñas.
- `public/theme/images/`: avatar y recursos gráficos del tema.

`theme-mininal` se conserva como referencia original. Sus estilos exportados tenían selectores `data-v-*` de Vue; las copias utilizadas por Nuxt eliminan esos identificadores para aplicarse a los nuevos componentes.
