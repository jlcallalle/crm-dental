# TherapyFlex · Theme mininal

Versión independiente en HTML y CSS con solo seis páginas principales:

- [Home](index.html)
- [Listado de pacientes](patients/index.html)
- [Nuevo paciente](patients/create/index.html)
- [Listado de citas](appointments/index.html)
- [Nueva cita](appointments/create/index.html)
- [Calendario](calendar/index.html)

Abre `index.html` directamente en el navegador o sirve esta carpeta con un servidor estático. Los estilos, imágenes, fuentes y scripts necesarios están dentro de `assets`; no requiere Nuxt ni conexión a la base de datos.

Conserva el diseño del theme completo, el toggle del sidebar en escritorio y móvil, los submenús de Pacientes y Agenda y el desplegable del usuario. Los menús admiten teclado y cierre con Escape; el menú de usuario también se cierra al hacer clic fuera.

La navegación lateral y los accesos rápidos muestran únicamente destinos incluidos. Los enlaces a páginas de detalle o módulos excluidos se convierten en contenido sin enlace. Los datos son ficticios y los formularios, filtros y acciones de negocio mantienen el alcance de maqueta del theme original.

Para regenerar esta edición desde `theme`, ejecuta `node theme-mininal/build.mjs` desde la raíz del proyecto. Si cambiaste las vistas Vue, ejecuta antes `node theme/build.mjs`. La regeneración sobrescribe los seis HTML y copia solo los recursos que utilizan, incluidas las dependencias locales de las hojas de estilo. `pages.json` contiene las rutas incluidas y sus fuentes.
