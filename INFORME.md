# Informe — TaskFlow (Módulo 4: Programación avanzada en JavaScript)

## Descripción general

TaskFlow es una aplicación web de gestión de tareas construida con
JavaScript puro (sin frameworks), HTML y CSS. Permite crear, completar,
reabrir y eliminar tareas, buscarlas en tiempo real, cargar tareas de
ejemplo desde una API pública y sincronizar los datos con esa misma API.
El estado de la aplicación se conserva entre sesiones usando `localStorage`.

Archivos del proyecto:

- `index.html` — estructura de la página (formulario, buscador, lista de tareas).
- `styles.css` — estilos visuales.
- `app.js` — toda la lógica de la aplicación.

## 1. Orientación a objetos

Se definieron dos clases:

- **`Tarea`**: representa una tarea individual (`id`, `descripcion`,
  `estado`, `fechaCreacion`, `fechaLimite`) y expone el método
  `cambiarEstado()` para alternar entre "pendiente" y "completada".
- **`GestorTareas`**: administra la colección de tareas. Contiene los
  métodos `agregarTarea()`, `eliminarTarea()`, `cambiarEstadoTarea()`,
  `obtenerTareas()` (con filtrado), y los métodos de persistencia y de
  consumo de API descritos más abajo.

Esta separación aplica encapsulamiento: cada tarea sabe cómo cambiar su
propio estado, y el gestor es el único responsable de manipular la
colección completa.

## 2. Características ES6+

En todo el código se usan:

- `let`/`const` en lugar de `var`.
- **Template literals** para armar el HTML de cada tarea y los mensajes
  de notificación.
- **Arrow functions** en callbacks de eventos, `map`, `filter` y `forEach`.
- **Destructuring**, por ejemplo al leer `{ texto, estado }` en
  `obtenerTareas`, al extraer `{ title }` de las tareas que llegan de la
  API, o al obtener `{ accion }` del botón clickeado.
- **Spread/rest**, por ejemplo `this.tareas = [...this.tareas, nuevaTarea]`
  al agregar una tarea sin mutar el arreglo original, y `{ ...this }` en
  `toJSON()` para clonar las propiedades de una tarea.

## 3. Eventos y manipulación del DOM

- `submit` en el formulario para crear una tarea nueva.
- `click` (delegado en la lista) para completar/reabrir o eliminar una
  tarea, identificando la acción mediante `data-accion`.
- `mouseover` / `mouseout` para resaltar visualmente la tarea sobre la
  que pasa el cursor.
- `keyup` en el buscador para filtrar la lista de tareas en tiempo real
  mientras el usuario escribe.

El DOM se actualiza dinámicamente regenerando el `innerHTML` de la lista
cada vez que cambian los datos o los filtros (función `renderizarTareas`).

## 4. JavaScript asíncrono

- **`setTimeout`**: simula el retardo de red al guardar una tarea nueva
  y dispara una notificación de confirmación 2 segundos después de
  crearla.
- **`setInterval`**: implementa un contador regresivo en vivo para las
  tareas que tienen fecha límite, actualizando el tiempo restante cada
  segundo y deteniéndose automáticamente al llegar a cero o al eliminar
  la tarea.

## 5. Consumo de APIs

- **`fetch` + `async/await`**: `cargarTareasDesdeAPI()` obtiene tareas
  de ejemplo desde JSONPlaceholder (`GET /todos`) para poblar la
  aplicación, y `sincronizarTareaConAPI()` envía cada tarea mediante
  `POST` (simulado, ya que JSONPlaceholder no persiste datos reales).
- **`try/catch`**: ambas funciones capturan y registran errores de red
  o de la API, y la interfaz muestra una notificación de error si algo
  falla.
- **`localStorage`**: `guardarEnLocalStorage()` y
  `cargarDesdeLocalStorage()` persisten y recuperan las tareas del
  usuario para que no se pierdan al recargar la página.

## Cómo probarla

1. Abrir `index.html` en el navegador.
2. Crear una tarea con el formulario (opcionalmente con fecha límite)
   y observar la notificación y el contador regresivo.
3. Usar el buscador y el filtro de estado para ver el filtrado en vivo.
4. Presionar "Cargar tareas de ejemplo (API)" para traer datos desde
   JSONPlaceholder.
5. Presionar "Sincronizar con API" para simular el envío de las tareas
   a un servidor externo.
6. Recargar la página y confirmar que las tareas siguen ahí gracias a
   `localStorage`.
