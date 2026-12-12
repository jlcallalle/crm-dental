# Historial de cambios — CRM Dental

Cambios funcionales del proyecto, del más reciente al más antiguo. Las fechas de las entradas iniciales corresponden a los commits de Git; no representan necesariamente fechas de despliegue en Vercel.

## Sin publicar

- Pagos inicia con la opción **Pagar citas** seleccionada.

### Pagos

- Registro Manual incluye Sesiones editables (desde 1) y Precio por sesión; total calculado y validado en servidor, conservando cantidad y precio en el historial, detalle y CSV. Los pagos anteriores mantienen su importe original.

- Formulario de pago por citas con Sesiones y Precio por sesión en dos columnas, precio inicial S/ 50.00 y Notas debajo. Se retira el selector Método de pago; los registros nuevos sin método se guardan como no registrado.

- Nombre **Registro Manual** aplicado a selección, monto, resumen, mensajes, detalle y exportación de Pagos. Se mantienen los registros existentes.

- Botón de registro de adelanto renombrado a **Registro Manual**.

- Filtro mensual de Pagos con mes y año centrados, flechas laterales sin fondo y sin icono de calendario, según la referencia visual.

- Nuevo módulo `/payments` en el sidebar: pagos de citas y adelantos sin paquetes, métodos de pago, notas, historial mensual por paciente, detalle y exportación CSV.
- Persistencia en `data_json.payments` de la ficha de Supabase, con importes en céntimos, comprobación de versión, idempotencia y protección frente a modificación por el formulario de pacientes.
- Inclusión de abonos anteriores de evolución clínica y conservación de pagos de pacientes archivados.

### Eliminado

- Pestaña Servicios y costos en el detalle del paciente. El catálogo continúa disponible en el módulo Servicios del sidebar.

### Corregido

- Eliminación de citas: migración `grant_crm_appointments_delete` para conceder DELETE únicamente a `service_role` y mensaje específico ante permisos faltantes (`42501`). La migración debe aplicarse al proyecto de Supabase antes de usar el borrado.

### Agregado

- Acciones en `/appointments`: selector de estado, formulario Ver / Editar y eliminación permanente con confirmación y control de versión.

- Este historial de cambios y el comando `npm run changelog` para actualizar el registro de commits.

## 2026-12-11

### Cambiado

- Opción **Vecino Alamo** en **¿Cómo nos conoció?**, disponible en registro, edición y consulta de la ficha.
- Campo **Ocupación** situado encima de **Lugar de procedencia**.
- Etiqueta **Teléfono fijo** reemplazada por **Telefono**.
- Orden de pestañas del detalle: **Historia clínica → Datos del paciente → Historial de sesiones → Odontograma → Servicios y costos → Evolución y pagos**.

## 2026-12-10

### Agregado

- Persistencia de pacientes e historias clínicas en Supabase, con validación de datos y control de versión.
- Inicio de sesión mediante Supabase Authentication y gestión de usuarios con roles del CRM.
- Módulo de servicios odontológicos y costos.
- Agenda con vistas de día, semana y mes, registro de citas, estados y selección de consultorio.
- Filtro por consultorio en el calendario, combinado con odontólogo y estado.
- Consulta automática del nombre al completar ocho dígitos de DNI mediante Decolecta, usando una clave privada del servidor.
- Menú de acciones del paciente: historia clínica, edición y eliminación lógica con opción de restaurar.
- Adjuntos privados por paciente en Supabase Storage: JPG, PNG, WebP y PDF de hasta 3 MB.
- Clasificación de adjuntos por tipo documental y descripción opcional de hasta 1000 caracteres.
- Descarga y eliminación de adjuntos con confirmación antes del borrado permanente.
- Historial de sesiones por paciente, con filtros, fechas, tratamientos, odontólogo, consultorio, duración y estado.
- Vista de sesiones mediante tarjetas agrupadas por mes, contadores, detalle, sesiones recientes, historial completo e impresión para guardar como PDF.

### Cambiado

- Odontograma con selección de piezas y superficies, dentición permanente, temporal y mixta, vistas clásica y 3D, hallazgos y tratamientos.
- Representación visual de caries, fracturas, restauraciones y otras condiciones dentales; opción de restablecer la pieza.
- Listado de pacientes con apertura del detalle al hacer clic en la fila y nombre con el color del resto del texto.
- Formulario con nombre completo arriba, DNI y celular en dos columnas, botón **Buscar** y nombres antes de los apellidos en el autocompletado.
- Adjuntos visibles exclusivamente en la pestaña **Historia clínica**.

### Eliminado

- Secciones de firma del odontólogo y firma del paciente en la historia clínica.
- Campo EVA del formulario clínico.

## 2026-12-02

### Agregado

- Estructura inicial del CRM con Nuxt y Vue.
- Estilos y componentes adaptados de `theme-mininal` para dashboard, pacientes y acceso.
- Rutas dedicadas para los módulos, incluyendo `/patients` y `/patients/create`.
- Pantalla de login e historia clínica basada en el formato odontológico proporcionado.

## Mantenimiento

- Anota los cambios funcionales nuevos en **Sin publicar**, con categorías como **Agregado**, **Cambiado**, **Corregido** o **Eliminado**.
- Al publicar una entrega, mueve esas notas a una entrada con su fecha y versión, si existe.
- Ejecuta `npm run changelog` después de crear commits para actualizar el registro inferior. El comando conserva las notas anteriores y solo reemplaza el bloque generado.
- Los cambios sin commit deben describirse en las notas; Git todavía no puede incluirlos en el registro automático.
- No registres contraseñas, claves API ni datos identificables de pacientes.

## Registro de commits

Este bloque se genera a partir del historial de la rama actual.

<!-- changelog:commits:start -->

### 2026-12-11

- `944720a` — actualiza layout

### 2026-12-10

- `89085e4` — agrega historial de sesiones
- `3d40b7c` — agrega funcionadad carga pdf
- `2e9541f` — add consulta reniec
- `665d152` — agrega seccion registro citas
- `2fa666d` — agrega ui calendario
- `75cf9b2` — actualiza diseño eventos odontograma
- `fecc57d` — agrega ui patologia odontograma
- `50cef15` — integro authentication con usuario correo
- `893c0d7` — genera historia clinica por usuario

### 2026-12-02

- `842c448` — agrega formato historia clinica
- `91d57ab` — agrega modulo login
- `68ffd19` — se agrego enrutamiento
- `36ca3af` — agrega UI Estilos en componente
- `f6212d6` — install theme base nuxt
- `0f6ef1f` — base proyecto

<!-- changelog:commits:end -->
