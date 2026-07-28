class Tarea {
  constructor(id, descripcion, fechaLimite = null, estado = "pendiente") {
    this.id = id;
    this.descripcion = descripcion;
    this.estado = estado; // "pendiente" | "completada"
    this.fechaCreacion = new Date();
    this.fechaLimite = fechaLimite ? new Date(fechaLimite) : null;
  }

  // Cambia el estado de la tarea (alterna entre pendiente/completada)
  cambiarEstado() {
    this.estado = this.estado === "pendiente" ? "completada" : "pendiente";
    return this.estado;
  }

  // Representación serializable (útil para localStorage y para la API)
  toJSON() {
    // Uso de spread para clonar las propiedades propias del objeto
    return { ...this };
  }
}

/**
 * Administra la colección de tareas: alta, baja, cambio de
 * estado, filtrado, persistencia local y sincronización con
 * una API externa.
 */
class GestorTareas {
  constructor() {
    this.tareas = [];
    this.siguienteId = 1;
  }

  agregarTarea(descripcion, fechaLimite = null) {
    const nuevaTarea = new Tarea(this.siguienteId++, descripcion, fechaLimite);
    // Uso de spread para no mutar el array original al reasignarlo
    this.tareas = [...this.tareas, nuevaTarea];
    this.guardarEnLocalStorage();
    return nuevaTarea;
  }

  eliminarTarea(id) {
    this.tareas = this.tareas.filter((tarea) => tarea.id !== id);
    this.guardarEnLocalStorage();
  }

  cambiarEstadoTarea(id) {
    const tarea = this.tareas.find((t) => t.id === id);
    if (tarea) {
      tarea.cambiarEstado();
      this.guardarEnLocalStorage();
    }
    return tarea;
  }

  obtenerTareas({ texto = "", estado = "todas" } = {}) {
    // Destructuring en los parámetros + valores por defecto
    return this.tareas.filter((tarea) => {
      const coincideTexto = tarea.descripcion
        .toLowerCase()
        .includes(texto.toLowerCase());
      const coincideEstado = estado === "todas" || tarea.estado === estado;
      return coincideTexto && coincideEstado;
    });
  }

  /* ---------------- Persistencia local (localStorage) ---------------- */

  guardarEnLocalStorage() {
    localStorage.setItem("taskflow_tareas", JSON.stringify(this.tareas));
    localStorage.setItem("taskflow_siguienteId", String(this.siguienteId));
  }

  cargarDesdeLocalStorage() {
    try {
      const datosGuardados = localStorage.getItem("taskflow_tareas");
      const idGuardado = localStorage.getItem("taskflow_siguienteId");

      if (datosGuardados) {
        const tareasPlanas = JSON.parse(datosGuardados);
        this.tareas = tareasPlanas.map(
          ({ id, descripcion, fechaLimite, estado }) =>
            Object.assign(new Tarea(id, descripcion, fechaLimite, estado), {
              // Restauramos también la fecha de creación original
            })
        );
      }
      if (idGuardado) this.siguienteId = Number(idGuardado);
    } catch (error) {
      console.error("No se pudo leer localStorage:", error);
    }
  }

  /* ---------------- Consumo de API externa ---------------- */

 // Trae tareas de ejemplo desde una API de tareas
 async cargarTareasDesdeAPI(cantidad = 5) {
  try {

    const respuesta = await fetch(
      `https://jsonplaceholder.typicode.com/todos?_limit=${cantidad}`
    );

    if (!respuesta.ok) throw new Error(`Error HTTP ${respuesta.status}`);

    const datos = await respuesta.json();

    datos.forEach(({ title }) => this.agregarTarea(title));

    return datos;


  } catch (error) {

    console.error("Error al cargar tareas:", error);

    throw error;

  }
}

  // Simula guardar/sincronizar una tarea contra una API externa
  async sincronizarTareaConAPI(tarea) {
    try {
      const respuesta = await fetch(
        "https://jsonplaceholder.typicode.com/todos",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: tarea.descripcion,
            completed: tarea.estado === "completada",
          }),
        }
      );
      if (!respuesta.ok) throw new Error(`Error HTTP ${respuesta.status}`);
      return await respuesta.json();
    } catch (error) {
      console.error("Error al sincronizar con la API:", error);
      throw error;
    }
  }
}


/* =========================================================
   Instancia principal + referencias al DOM
   ========================================================= */

const gestor = new GestorTareas();
gestor.cargarDesdeLocalStorage();

// Destructuring de varios elementos del DOM a la vez
const {
  "form-tarea": formTarea,
  "input-descripcion": inputDescripcion,
  "input-fecha-limite": inputFechaLimite,
  "input-buscar": inputBuscar,
  "select-filtro-estado": selectFiltroEstado,
  "lista-tareas": listaTareas,
  "btn-cargar-api": btnCargarAPI,
  "btn-sincronizar": btnSincronizar,
  "estado-api": estadoAPI,
  "notificaciones": contenedorNotificaciones,
  "resumen-tareas": resumenTareas,
} = Object.fromEntries(
  [
    "form-tarea",
    "input-descripcion",
    "input-fecha-limite",
    "input-buscar",
    "select-filtro-estado",
    "lista-tareas",
    "btn-cargar-api",
    "btn-sincronizar",
    "estado-api",
    "notificaciones",
    "resumen-tareas",
  ].map((id) => [id, document.getElementById(id)])
);

// Guarda los intervalos activos por id de tarea (para los contadores regresivos)
const intervalosActivos = new Map();


/* =========================================================
   4. JAVASCRIPT ASÍNCRONO (setTimeout / setInterval)
   ========================================================= */

// Muestra una notificación en pantalla y la retira sola a los pocos segundos
function mostrarNotificacion(mensaje, tipo = "info") {
  const div = document.createElement("div");
  div.className = `notificacion notificacion--${tipo}`;
  div.textContent = mensaje;
  contenedorNotificaciones.appendChild(div);

  setTimeout(() => div.remove(), 4000);
}

// Simula un retardo de red al agregar una tarea y luego notifica (setTimeout)
function agregarTareaConRetardo(descripcion, fechaLimite) {
  mostrarNotificacion("Guardando tarea...", "info");

  setTimeout(() => {
    const tarea = gestor.agregarTarea(descripcion, fechaLimite);
    renderizarTareas();

    // Notificación de confirmación 2 segundos después de agregarla
    setTimeout(() => {
      mostrarNotificacion(`Tarea creada: "${tarea.descripcion}"`, "exito");
    }, 2000);

    if (tarea.fechaLimite) iniciarContadorRegresivo(tarea);
  }, 600);
}

// Contador regresivo en vivo para tareas con fecha límite (setInterval)
function iniciarContadorRegresivo(tarea) {
  // Si ya había un intervalo para esta tarea, lo limpiamos antes de crear otro
  if (intervalosActivos.has(tarea.id)) {
    clearInterval(intervalosActivos.get(tarea.id));
  }

  const idIntervalo = setInterval(() => {
    const elementoContador = document.querySelector(
      `[data-contador-id="${tarea.id}"]`
    );
    if (!elementoContador) {
      clearInterval(idIntervalo);
      intervalosActivos.delete(tarea.id);
      return;
    }

    const msRestantes = new Date(tarea.fechaLimite) - new Date();

    if (msRestantes <= 0) {
      elementoContador.textContent = "¡Tiempo agotado!";
      clearInterval(idIntervalo);
      intervalosActivos.delete(tarea.id);
      return;
    }

    const segundos = Math.floor(msRestantes / 1000) % 60;
    const minutos = Math.floor(msRestantes / (1000 * 60)) % 60;
    const horas = Math.floor(msRestantes / (1000 * 60 * 60));

    elementoContador.textContent =
      `Vence en: ${horas}h ${minutos}m ${segundos}s`;
  }, 1000);

  intervalosActivos.set(tarea.id, idIntervalo);
}


/* =========================================================
   3. EVENTOS Y MANIPULACIÓN DEL DOM
   ========================================================= */

// Renderiza la lista de tareas según el texto buscado y el filtro de estado
function renderizarTareas() {
  const texto = inputBuscar.value;
  const estado = selectFiltroEstado.value;
  const tareasFiltradas = gestor.obtenerTareas({ texto, estado });

  listaTareas.innerHTML = "";

  tareasFiltradas.forEach((tarea) => {
    const li = document.createElement("li");
    li.className = `tarea ${
      tarea.estado === "completada" ? "tarea--completada" : ""
    }`;
    li.dataset.id = tarea.id;

    // Template literals para armar el marcado de cada tarea
    li.innerHTML = `
      <div class="tarea__info">
        <span class="tarea__descripcion">${tarea.descripcion}</span>
        <span class="tarea__meta">
          Creada: ${tarea.fechaCreacion.toLocaleString()}
        </span>
        ${
          tarea.fechaLimite
            ? `<span class="tarea__contador" data-contador-id="${tarea.id}"></span>`
            : ""
        }
      </div>
      <div class="tarea__acciones">
        <button class="btn-completar" data-accion="completar">
          ${tarea.estado === "completada" ? "Reabrir" : "Marcar hecha"}
        </button>
        <button class="btn-eliminar" data-accion="eliminar">Quitar</button>
      </div>
    `;

    listaTareas.appendChild(li);

    // Si la tarea tiene fecha límite y sigue pendiente, reanudamos su contador
    if (tarea.fechaLimite && tarea.estado === "pendiente") {
      iniciarContadorRegresivo(tarea);
    }
  });

  actualizarResumen();
}

function actualizarResumen() {
  const total = gestor.tareas.length;
  const completadas = gestor.tareas.filter(
    (t) => t.estado === "completada"
  ).length;
  resumenTareas.textContent = `${completadas} de ${total} tareas completadas`;
}

// Evento submit: crear una nueva tarea desde el formulario
formTarea.addEventListener("submit", (evento) => {
  evento.preventDefault();

  const descripcion = inputDescripcion.value.trim();
  const fechaLimite = inputFechaLimite.value;

  if (!descripcion) return;

  agregarTareaConRetardo(descripcion, fechaLimite || null);

  inputDescripcion.value = "";
  inputFechaLimite.value = "";
});

// Evento click (delegado): completar/reabrir o eliminar una tarea
listaTareas.addEventListener("click", (evento) => {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton) return;

  const li = boton.closest(".tarea");
  const id = Number(li.dataset.id);
  const { accion } = boton.dataset; // destructuring

  if (accion === "completar") {
    gestor.cambiarEstadoTarea(id);
    mostrarNotificacion("Estado de la tarea actualizado", "exito");
  } else if (accion === "eliminar") {
    const intervalo = intervalosActivos.get(id);
    if (intervalo) clearInterval(intervalo);
    gestor.eliminarTarea(id);
    mostrarNotificacion("Tarea eliminada", "info");
  }

  renderizarTareas();
});

// Evento mouseover (delegado): resaltar visualmente la tarea bajo el cursor
listaTareas.addEventListener("mouseover", (evento) => {
  const li = evento.target.closest(".tarea");
  if (li) li.classList.add("tarea--resaltada");
});

listaTareas.addEventListener("mouseout", (evento) => {
  const li = evento.target.closest(".tarea");
  if (li) li.classList.remove("tarea--resaltada");
});

// Evento keyup: filtra la lista en vivo mientras se escribe en el buscador
inputBuscar.addEventListener("keyup", () => renderizarTareas());

// Evento change: filtra la lista al cambiar el select de estado
selectFiltroEstado.addEventListener("change", () => renderizarTareas());


/* =========================================================
   5. CONSUMO DE APIS
   ========================================================= */

// Botón: trae tareas de ejemplo desde JSONPlaceholder
btnCargarAPI.addEventListener("click", async () => {
  estadoAPI.textContent = "Cargando tareas de ejemplo...";
  try {
    const datos = await gestor.cargarTareasDesdeAPI(5);
    renderizarTareas();
    estadoAPI.textContent = `Se cargaron ${datos.length} tareas de ejemplo.`;
    mostrarNotificacion("Tareas de ejemplo cargadas desde la API", "exito");
  } catch (error) {
    estadoAPI.textContent = "No se pudieron cargar tareas de la API.";
    mostrarNotificacion("Error al conectar con la API", "error");
  }
});

// Botón: sincroniza todas las tareas pendientes con la API (POST simulado)
btnSincronizar.addEventListener("click", async () => {
  estadoAPI.textContent = "Sincronizando con la API...";
  try {
    // Uso de Promise.all + spread/rest conceptual (map genera un array de promesas)
    const resultados = await Promise.all(
      gestor.tareas.map((tarea) => gestor.sincronizarTareaConAPI(tarea))
    );
    estadoAPI.textContent = `Sincronización completa (${resultados.length} tareas).`;
    mostrarNotificacion("Sincronización con la API exitosa", "exito");
  } catch (error) {
    estadoAPI.textContent = "Error durante la sincronización.";
    mostrarNotificacion("Error al sincronizar con la API", "error");
  }
});


/* =========================================================
   Render inicial
   ========================================================= */
renderizarTareas();