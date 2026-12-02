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

Los datos son ficticios. El estado se comparte mediante `useState` durante la navegación y se reinicia al recargar. Los datos clínicos no tienen almacenamiento permanente. La disponibilidad corresponde a una agenda única de la clínica con citas de una hora y pausa de 12:00 a 14:00.

## Acceso

Abre `/login` e ingresa con el usuario `admin` y la contraseña `54123`. Al iniciar sesión se abre el dashboard. Todas las páginas del CRM requieren sesión; el menú del usuario permite cerrarla.

Las credenciales se validan en el servidor. La sesión usa una cookie cifrada HttpOnly de ocho horas. Puedes cambiar las credenciales con `NUXT_ADMIN_USERNAME` y `NUXT_ADMIN_PASSWORD`. Configura `NUXT_SESSION_PASSWORD` con un secreto aleatorio de al menos 32 caracteres para conservar las sesiones entre reinicios o compartirlas entre instancias; sin configurarlo se genera un secreto temporal al iniciar el servidor. Usa HTTPS en el despliegue para que la cookie sea Secure.

## Rutas de los módulos

- `/`: dashboard.
- `/login`: inicio de sesión.
- `/patients`: listado y búsqueda de pacientes.
- `/patients/create`: registro de pacientes; al guardar vuelve a `/patients`.
- `/patients/:id`: historia clínica estomatológica del paciente, accesible desde su nombre en el listado.
- `/appointments`: listado de citas con filtros.
- `/appointments/create`: registro de citas; al guardar vuelve a `/appointments`.
- `/calendar`: agenda filtrada por día.

El menú y las acciones rápidas navegan a páginas Nuxt. Los enlaces antiguos `/?panel=patients`, `/?panel=patient` y `/?panel=appointment` redirigen a sus rutas actuales. La selección de fecha y horario desde el dashboard se comparte con el formulario de citas durante la navegación.

## Organización

La historia clínica adapta la ficha física suministrada: afiliación, antecedentes personales y familiares, alergias a medicamentos, examen extraoral e intraoral, diagnóstico, plan de tratamiento, observaciones, odontograma de 52 piezas, presupuesto de servicios y evolución con profesional, abono y saldo en soles. Las firmas se identifican como pendientes de realizar en el formato físico; no se generan firmas electrónicas. El odontograma es esquemático, registra una condición por pieza con superficies y notas, y presenta su propia leyenda de colores.

Los cambios de la historia se confirman con **Guardar historia clínica**; los datos de afiliación tienen su propio botón de guardado. No hay base de datos clínica: al recargar se restablecen los datos de demostración, incluidos los pacientes nuevos. Los costos se ingresan manualmente. Los saldos se recalculan en orden cronológico sobre el presupuesto actual; no constituyen un libro contable histórico.

Ejecuta `npm run test:clinical` para verificar cálculos, edades y numeración del odontograma. Con Nuxt en ejecución, `node --test tests/auth.integration.test.mjs` verifica el acceso a rutas protegidas.

- `app/layouts/default.vue`: estructura principal y comportamiento del menú móvil.
- `app/components/`: encabezado, navegación, indicadores y diálogo reutilizable.
- `app/pages/index.vue`: dashboard e interacciones de demostración.
- `app/composables/useDentalDashboard.ts`: datos compartidos y disponibilidad.
- `app/types/dashboard.ts`: interfaces de pacientes, citas y estados.
- `app/assets/theme/`: estilos y recursos locales adaptados del tema.
- `app/assets/css/dental.css`: ajustes para Nuxt y pantallas pequeñas.
- `public/theme/images/`: avatar y recursos gráficos del tema.

`theme-mininal` se conserva como referencia original. Sus estilos exportados tenían selectores `data-v-*` de Vue; las copias utilizadas por Nuxt eliminan esos identificadores para aplicarse a los nuevos componentes.
