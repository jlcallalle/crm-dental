# CRM Dental

Dashboard en Nuxt 4 y Vue 3, adaptado del diseño HTML de `theme-mininal`.

## Historial de cambios

Consulta [CHANGELOG.md](CHANGELOG.md) para ver las mejoras por fecha y el registro de commits. Ejecuta `npm run changelog` después de crear commits para actualizar el registro automático; las notas funcionales se conservan. Los cambios pendientes se documentan en **Sin publicar**.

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

Los pacientes, las historias clínicas y las citas usan Supabase al aplicar sus migraciones y completar la configuración siguiente. No se insertan pacientes ni citas ficticias. Cuando faltan tablas, permisos o configuración, la aplicación muestra un aviso y no simula un guardado.

## Base de datos Supabase

Se utiliza el proyecto existente; no se crea otro proyecto ni se usa SQLite. La tabla dedicada es `public.crm_dental_patients`, separada de las tablas de otros módulos o aplicaciones del proyecto.

1. Aplica `supabase/migrations/20261203000100_create_crm_patients.sql` en el SQL Editor o con las herramientas de migración de Supabase. El script crea la tabla, índices, control de versión, RLS y permisos exclusivos para el servidor.
2. Conserva `NUXT_PUBLIC_SUPABASE_URL` en `.env` y añade `NUXT_SUPABASE_SECRET_KEY` con una clave privada `sb_secret_...` del mismo proyecto. También se admite una clave JWT `service_role` heredada. Una clave `sb_publishable_...` no permite el acceso privado del servidor con el login actual.
3. Reinicia `npm run dev`. En producción, configura además `NUXT_SUPABASE_URL` con la URL del proyecto.

El secreto solo está en la configuración privada de Nuxt: nunca debe estar en una variable `NUXT_PUBLIC_*`. La clave publicable es opcional para este flujo; los formularios llaman al servidor Nuxt, que comprueba la sesión y el rol antes de consultar Supabase. Los pacientes se consultan a través de las API privadas del CRM; no se concede acceso directo a `anon` ni a `authenticated`.

Las API son `GET/POST /api/patients` y `GET/PATCH /api/patients/:id`. Se validan los campos, los documentos duplicados y las versiones para no sobrescribir cambios de otra sesión. La historia completa, el odontograma, presupuesto y evolución se guardan en `data_json` (JSONB), junto con los campos indexados del paciente.

En `/patients`, el menú de tres puntos permite abrir la historia clínica, editar la afiliación y eliminar del listado. La eliminación requiere confirmación y rol administrador: `DELETE /api/patients/:id` guarda una marca `deletedAt` en `data_json`, conservando historia y citas. El aviso permite deshacer mediante `POST /api/patients/:id/restore`; ambas operaciones verifican la versión. El personal consulta y edita, pero no elimina. No se necesita una migración adicional para esta eliminación lógica.

`npm run test:supabase` prueba el adaptador con respuestas simuladas, sin usar claves reales ni escribir datos en el proyecto. `npm run test:clinical` comprueba los cálculos clínicos. Las pruebas locales no sustituyen la verificación del proyecto después de aplicar la migración y configurar la clave privada.

## Consulta de DNI

En `/patients/create`, al elegir DNI e ingresar sus ocho dígitos se habilita **Consultar DNI**. La consulta completa únicamente el nombre; el paciente se registra al pulsar Guardar paciente. El nombre sigue siendo editable y puede ingresarse manualmente si el servicio falla.

Configura `NUXT_DECOLECTA_API_KEY` con tu token de Decolecta en `.env` y en las variables de Production de Vercel; reinicia el servidor local o vuelve a desplegar en Vercel. El token es privado y nunca usa el prefijo `NUXT_PUBLIC_`. El navegador envía `POST /api/reniec/dni`; el servidor comprueba la sesión y consulta `GET https://api.decolecta.com/v1/reniec/dni?numero=...` con `Authorization: Bearer ...`. Solo devuelve el DNI y el nombre completo, sin almacenar resultados ni registrar automáticamente al paciente. La consulta se ejecuta automáticamente al completar los 8 dígitos del DNI en Nuevo paciente; el botón Buscar permite reintentar. Si cambian el documento, tipo o nombre mientras llega una respuesta, esta no reemplaza los datos nuevos.

`npm run test:dni` usa respuestas simuladas. Para revisar la UI sin consumir consultas ni transmitir documentos reales, `node tests/fixtures/odontogram-preview.mjs --dni` arranca la vista previa aislada con un proveedor ficticio.

## Acceso al CRM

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
- `/calendar`: calendario de citas con vistas de día, semana y mes.
- `/services`: catálogo de servicios odontológicos y costos en soles.

## Servicios

Aplica `supabase/migrations/20261210073345_create_crm_services.sql` en el SQL Editor del proyecto dental configurado en `.env`. Crea la tabla privada `crm_dental_services` y registra los 30 servicios de la ficha estomatológica con precio nulo (sin asignar). Es idempotente y no reemplaza tarifas existentes. Si falta esta tabla, el módulo muestra un error; no simula registros ni guardados.

En Servicios se pueden buscar tratamientos, filtrar activos/inactivos/sin precio y consultar costos. Los administradores pueden crear servicios y editar nombre, precio y estado; el personal solo consulta. Las API `GET/POST /api/services` y `PATCH /api/services/:id` validan sesión, permisos, duplicados e importes, y usan control de versión para evitar sobrescrituras. La tabla tiene RLS y acceso exclusivo por el servidor Nuxt con clave privada.

El presupuesto clínico usa los servicios activos y sugiere el costo del catálogo para partidas nuevas, conservando las tarifas y nombres de partidas ya guardadas. Si el catálogo no está disponible se informa y se mantiene el listado original de la ficha sin precios sugeridos. `npm run test:services` verifica importes, paginación, duplicados, concurrencia y configuración sin usar datos reales.

El menú y las acciones rápidas navegan a páginas Nuxt. Los enlaces antiguos `/?panel=patients`, `/?panel=patient` y `/?panel=appointment` redirigen a sus rutas actuales. La selección de fecha y horario desde el dashboard se comparte con el formulario de citas durante la navegación.

## Agenda / Calendario

La interfaz reutiliza la vista de `theme-mininal/calendar/index.html` y su CSS adaptado al módulo dental. La semana se presenta de lunes a domingo con tarjetas por estado, resaltado de hoy, navegación anterior/siguiente y botón Hoy. Incluye filtros por odontólogo y estado, selección de fecha y un resumen del período con citas, minutos, pacientes únicos, días con citas y estados. La vista diaria muestra citas con acceso a su detalle e historia clínica. La vista mensual combina un calendario compacto a la izquierda con el listado de citas del mes a la derecha; al seleccionar un día se abre su agenda.

Desde Nueva cita o el signo + de un día se abre el formulario. Al pulsar una cita se puede consultar su detalle, cambiar el estado, abrir la historia clínica o editar/reprogramar. La duración admite 15, 30, 45, 60, 90 y 120 minutos; se previenen solapamientos del mismo odontólogo. Se mantiene el horario de lunes a sábado de 9:00 a 20:00 con pausa de 12:00 a 14:00. El listado de citas, calendario y dashboard consultan la misma agenda persistente de Supabase. `npm run test:calendar` verifica rangos, navegación, disponibilidad, solapamientos y contadores sin datos reales.

Aplica `supabase/migrations/20261210075011_create_crm_appointments.sql` en el proyecto dental. Crea `crm_dental_appointments` con relación al paciente, consultorio, odontólogo, fecha y hora locales de Lima, duración, tratamiento, estado y control de versión. Habilita RLS con acceso exclusivo por el servidor del CRM y usa la extensión `btree_gist` para una restricción de exclusión que impide cruces del mismo odontólogo incluso ante escrituras concurrentes. Las citas canceladas y de no asistencia liberan el turno. El consultorio se registra como dato; la restricción de solapamiento sigue siendo por odontólogo.

Las API privadas son `GET/POST /api/appointments` y `PATCH /api/appointments/:id`, disponibles para personal y administradores del CRM. Validan paciente, horario, estado y versiones; solo se confirma el guardado tras la respuesta de Supabase. Ante un fallo se conserva el formulario. Se permiten cambios de estado en citas antiguas, pero no crear ni reprogramar citas hacia fechas pasadas. La migración no importa automáticamente citas temporales ni inserta registros de ejemplo. Si aún hay citas de la antigua agenda en memoria cuando se carga la tabla, se conservan en un aviso durante esa sesión para revisarlas y registrarlas con su consultorio. `npm run test:appointments` verifica validación, mapeo, paginación, conflictos y concurrencia sin acceder al proyecto real.

El formulario de citas incluye un selector obligatorio de consultorio, también disponible al crear o editar desde el calendario. Las opciones iniciales son Consultorio 1 y Consultorio 2 y se configuran en `app/config/consultingRooms.ts`. La selección se conserva en la cita y se muestra en el listado y calendario; las citas anteriores sin este dato aparecen como Sin asignar. La disponibilidad sigue validándose por odontólogo y duración.

## Organización

La historia clínica adapta la ficha física suministrada: afiliación, antecedentes personales y familiares, alergias a medicamentos, examen extraoral e intraoral, diagnóstico, plan de tratamiento, observaciones, odontograma de 52 piezas, presupuesto de servicios y evolución con profesional, abono y saldo en soles. Las firmas se identifican como pendientes de realizar en el formato físico; no se generan firmas electrónicas.

El odontograma adapta la referencia de clinikOS: vista clásica por caras y vista de arcadas con volumen dibujada en SVG, dentición permanente/temporal/mixta, selección de varias caras o pieza completa, panel lateral con previsualizaciones, navegación con flechas, registro y guardado para continuar a la pieza siguiente. Permite varios hallazgos coexistentes en una pieza y tratamientos con procedimiento, profesional e indicación. Los colores son una síntesis visual; consulta los registros de la pieza para conocer todas sus condiciones. Un área sin registro no equivale a una pieza sana.

La vista de arcadas y las previsualizaciones oclusal/vestibular comparten un mismo dibujo anatómico: caries marrón, fractura como grieta oscura, restauración con acabado metálico azulado (completa o localizada por caras), corona dorada, endodoncia con acceso oclusal y conductos rojos, implante con hexágono oclusal y tornillo roscado vestibular, ausencia con contorno punteado y cruz, y pieza no erupcionada translúcida bajo la encía. La morfología distingue incisivos, caninos, premolares y molares, incluidos los temporales. Los hallazgos resueltos/descartados dejan de pintarse, y los tratamientos pendientes conservan su indicador azul. Los hallazgos de pieza completa deshabilitan la selección de caras al registrarlos. Estas representaciones son esquemáticas, no imágenes diagnósticas.

**Registrar**, **Planificar**, **Guardar y seguir** y los cambios de estado guardan la historia actual a través de la API de pacientes. El servidor valida los datos y conserva los registros en `data_json.clinicalRecord.odontogram`, sin una migración de base de datos adicional. Cada pieza mantiene sus campos anteriores y una lista `records`; los registros antiguos se incorporan al editar esa pieza, sin perder sus notas ni inventar fechas.

Los hallazgos se pueden resolver o descartar; los tratamientos pueden iniciarse, completarse o cancelarse. Cada transición requiere motivo y profesional y se conserva en el historial. Completar un tratamiento no resuelve automáticamente un hallazgo. Estos tratamientos odontológicos no modifican por sí solos el presupuesto ni los abonos. El historial es parte del documento clínico JSONB y no sustituye una auditoría inmutable de base de datos. La impresión utiliza el diálogo de impresión del navegador y excluye controles y navegación.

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


## Adjuntos del paciente

Al final de la ficha `/patients/:id` se pueden cargar y descargar JPG, PNG, WebP y PDF de hasta 3 MB por archivo. Cada carga se guarda inmediatamente, de forma independiente al botón Guardar historia clínica.

Los archivos se almacenan en el bucket privado `crm-dental-attachments`, dentro de `patients/<id>/`. El servidor crea el bucket al primer archivo si aún no existe, con restricciones de tamaño y formato. No requiere una tabla nueva ni políticas de acceso público: el servidor usa la clave privada existente y comprueba la sesión, el rol del CRM y la existencia del paciente en cada operación. Un bucket público con ese nombre se rechaza. No se guardan enlaces públicos ni se exponen las claves en el navegador.

Pruebas: `npm run test:attachments` y, después de compilar, `npm run test:auth`. Se usan archivos ficticios y un almacenamiento simulado, sin consumir almacenamiento del proyecto real.

Cada adjunto nuevo incluye un tipo documental y una descripción opcional (máximo 1000 caracteres), persistidos como metadatos privados del objeto en Storage. El listado recupera estos datos con la API de información del objeto. Los archivos anteriores sin clasificación se muestran como Otro.

El listado de adjuntos permite eliminar un archivo tras confirmar su nombre en un diálogo. La eliminación es permanente en Storage y borra sus metadatos; la API valida la sesión, el origen de la solicitud y la carpeta del paciente antes de ejecutar la operación.

## Historial de sesiones

La ficha `/patients/:id` incluye la pestaña Historial de sesiones. Consulta las citas de la agenda del paciente, ordenadas por fecha y hora descendentes, con tratamiento, odontólogo, consultorio, duración y estado. Incluye citas futuras y canceladas, filtro por estado, resumen de completadas y pendientes y actualización desde la agenda. La asistencia solo se cuenta a partir del estado Completada; no se deduce por la fecha.

Verificación: `npm run test:patient-sessions`.

El historial presenta tarjetas por mes, cinco sesiones recientes con opción Ver todas y detalle de sesión. Imprimir / PDF abre el diálogo del navegador para imprimir o elegir Guardar como PDF e incluye todos los registros del estado seleccionado. La vista de prueba `node tests/fixtures/odontogram-preview.mjs --sessions` usa exclusivamente citas ficticias.

En `/appointments`, la columna Acciones permite cambiar el estado, abrir Ver / Editar y eliminar una cita tras confirmación. La eliminación es permanente y se refleja en la agenda y el historial de sesiones; el servidor verifica sesión, origen y versión antes de borrar. Las pruebas usan únicamente citas ficticias.

Si al eliminar una cita aparece un error de permisos (`42501`), aplica `supabase/migrations/20261211224002_grant_crm_appointments_delete.sql` en el SQL Editor del proyecto Dental. La migración concede únicamente DELETE a `service_role`, sin borrar registros ni abrir acceso público. Puede verificarse sin afectar datos con `SELECT has_table_privilege('service_role', 'public.crm_dental_appointments', 'DELETE');`; debe devolver `true`.


## Pagos

El módulo `/payments` permite registrar pagos vinculados a una o varias citas y registros manuales sin citas asociadas. No utiliza paquetes. Registro Manual permite indicar una cantidad de sesiones y un precio unitario sin asociar citas; el servidor calcula el total y conserva ambos valores. Incluye fecha de recepción, importe y notas. El formulario no solicita método de pago; los registros nuevos se guardan como no registrado, conservando los métodos de pagos anteriores. En pago por citas, muestra Sesiones y Precio por sesión en dos columnas, con precio inicial de S/ 50.00. El historial se filtra por mes y búsqueda de paciente o diagnóstico, muestra detalle por paciente y se exporta como CSV compatible con Excel.

Los nuevos registros se almacenan en `data_json.payments` de `crm_dental_patients`, mediante `/api/payments`, sin tablas ni permisos nuevos. Se guardan importes enteros en céntimos, la identidad del usuario que registra el pago y una copia del detalle de las citas. No se modifica su estado de asistencia. Las citas canceladas, inasistencias y citas ya pagadas no se pueden seleccionar para nuevos pagos. Los registros manuales no se asignan automáticamente a citas.

La operación comprueba sesión, origen, fechas, pertenencia de las citas y versión de la ficha. El identificador de solicitud evita duplicados al reintentar el mismo registro. Los pagos son de solo lectura en el formulario genérico del paciente y no se editan ni eliminan desde este módulo. Se conserva el registro de pacientes archivados para el historial financiero. Se admiten hasta 1000 nuevos pagos por paciente y un máximo de 2,5 millones de caracteres por ficha al agregar pagos.

Los abonos anteriores de `clinicalRecord.evolution` se muestran como **Abono de evolución clínica**, sin copiarlos ni modificarlos. La sección clínica conserva su comportamiento actual; el nuevo módulo registra ingresos y no calcula deudas ni saldos sobre servicios que no tengan un presupuesto definido.

Pruebas con datos ficticios: `npm run test:payments` y, después de `npm run build`, `npm run test:auth`. No se envían transferencias ni se procesan cobros bancarios: se registran los pagos recibidos por la clínica.
