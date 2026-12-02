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

Los datos son ficticios. El estado se comparte mediante `useState` durante la navegación y se reinicia al recargar. No hay backend, autenticación ni almacenamiento permanente. La disponibilidad corresponde a una agenda única de la clínica con citas de una hora y pausa de 12:00 a 14:00.

## Rutas de los módulos

- `/`: dashboard.
- `/patients`: listado y búsqueda de pacientes.
- `/patients/create`: registro de pacientes; al guardar vuelve a `/patients`.
- `/appointments`: listado de citas con filtros.
- `/appointments/create`: registro de citas; al guardar vuelve a `/appointments`.
- `/calendar`: agenda filtrada por día.

El menú y las acciones rápidas navegan a páginas Nuxt. Los enlaces antiguos `/?panel=patients`, `/?panel=patient` y `/?panel=appointment` redirigen a sus rutas actuales. La selección de fecha y horario desde el dashboard se comparte con el formulario de citas durante la navegación.

## Organización

- `app/layouts/default.vue`: estructura principal y comportamiento del menú móvil.
- `app/components/`: encabezado, navegación, indicadores y diálogo reutilizable.
- `app/pages/index.vue`: dashboard e interacciones de demostración.
- `app/composables/useDentalDashboard.ts`: datos compartidos y disponibilidad.
- `app/types/dashboard.ts`: interfaces de pacientes, citas y estados.
- `app/assets/theme/`: estilos y recursos locales adaptados del tema.
- `app/assets/css/dental.css`: ajustes para Nuxt y pantallas pequeñas.
- `public/theme/images/`: avatar y recursos gráficos del tema.

`theme-mininal` se conserva como referencia original. Sus estilos exportados tenían selectores `data-v-*` de Vue; las copias utilizadas por Nuxt eliminan esos identificadores para aplicarse a los nuevos componentes.
