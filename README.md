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
- `/calendar`: calendario de citas con vistas de día, semana y mes.

El menú y las acciones rápidas navegan a páginas Nuxt. Los enlaces antiguos `/?panel=patients`, `/?panel=patient` y `/?panel=appointment` redirigen a sus rutas actuales. La selección de fecha y horario desde el dashboard se comparte con el formulario de citas durante la navegación.

## Agenda / Calendario

La interfaz reutiliza la vista de `theme-mininal/calendar/index.html` y su CSS adaptado al módulo dental. La semana se presenta de lunes a domingo con tarjetas por estado, resaltado de hoy, navegación anterior/siguiente y botón Hoy. Incluye filtros por odontólogo y estado, selección de fecha y un resumen del período con citas, minutos, pacientes únicos, días con citas y estados. La vista diaria muestra citas con acceso a su detalle e historia clínica. La vista mensual combina un calendario compacto a la izquierda con el listado de citas del mes a la derecha; al seleccionar un día se abre su agenda.

Desde Nueva cita o el signo + de un día se abre el formulario. Al pulsar una cita se puede consultar su detalle, cambiar el estado, abrir la historia clínica o editar/reprogramar. La duración admite 15, 30, 45, 60, 90 y 120 minutos; se previenen solapamientos del mismo odontólogo. Se mantiene el horario de lunes a sábado de 9:00 a 20:00 con pausa de 12:00 a 14:00. El listado de citas y el dashboard comparten esta agenda temporal; todavía no se guarda en Supabase ni se comparte entre sesiones. `npm run test:calendar` verifica rangos, navegación, disponibilidad, solapamientos y contadores sin datos reales.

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
