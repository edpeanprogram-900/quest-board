const formFiltros = document.getElementById('form-filtros');
const filtroTipo = document.getElementById('filtro-tipo');
const filtroSistema = document.getElementById('filtro-sistema');
const filtroModalidad = document.getElementById('filtro-modalidad');
const filtroQ = document.getElementById('filtro-q');
const btnLimpiar = document.getElementById('btn-limpiar');

const formCrear = document.getElementById('form-crear');
const crearTitulo = document.getElementById('crear-titulo');
const crearTipo = document.getElementById('crear-tipo');
const crearSistema = document.getElementById('crear-sistema');
const crearModalidad = document.getElementById('crear-modalidad');
const crearRol = document.getElementById('crear-rol');
const crearExperiencia = document.getElementById('crear-experiencia');
const crearPlazas = document.getElementById('crear-plazas');
const crearContacto = document.getElementById('crear-contacto');
const crearDescripcion = document.getElementById('crear-descripcion');
const btnLimpiarCrear = document.getElementById('btn-limpiar-crear');
const mensajeCrear = document.getElementById('mensaje-crear');

const seccionEditar = document.getElementById('seccion-editar');
const formEditar = document.getElementById('form-editar');
const editarId = document.getElementById('editar-id');
const editarIdLabel = document.getElementById('editar-id-label');
const editarTitulo = document.getElementById('editar-titulo');
const editarTipo = document.getElementById('editar-tipo');
const editarSistema = document.getElementById('editar-sistema');
const editarModalidad = document.getElementById('editar-modalidad');
const editarRol = document.getElementById('editar-rol');
const editarExperiencia = document.getElementById('editar-experiencia');
const editarPlazas = document.getElementById('editar-plazas');
const editarContacto = document.getElementById('editar-contacto');
const editarDescripcion = document.getElementById('editar-descripcion');
const btnCancelarEdicion = document.getElementById('btn-cancelar-edicion');
const mensajeEditar = document.getElementById('mensaje-editar');

const estadoEl = document.getElementById('estado');
const listaEl = document.getElementById('lista-anuncios');

let anunciosCache = [];

async function cargarAnuncios() {
  estadoEl.textContent = 'Cargando anuncios...';
  listaEl.innerHTML = '';

  const params = new URLSearchParams();
  if (filtroTipo.value.trim() !== '') params.set('tipo_anuncio', filtroTipo.value.trim());
  if (filtroSistema.value.trim() !== '') params.set('sistema_juego', filtroSistema.value.trim());
  if (filtroModalidad.value.trim() !== '') params.set('modalidad_o_tipo', filtroModalidad.value.trim());
  if (filtroQ.value.trim() !== '') params.set('q', filtroQ.value.trim());

  const query = params.toString();
  const url = query ? `/api/anuncios?${query}` : '/api/anuncios';

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Error HTTP ${res.status}`);
    }
    const anuncios = await res.json();
    anunciosCache = anuncios;

    estadoEl.textContent = `Anuncios encontrados: ${anuncios.length}`;

    if (anuncios.length === 0) {
      listaEl.innerHTML = '<p>No hay anuncios que coincidan con esos filtros.</p>';
      return;
    }

    for (const a of anuncios) {
      const card = document.createElement('article');
      card.className = 'tarjeta';
      card.innerHTML = `
        <h3>${escaparHtml(a.titulo)}</h3>
        <p class="meta"><strong>ID:</strong> ${a.id} | <strong>Tipo:</strong> ${escaparHtml(a.tipo_anuncio)} | <strong>Sistema:</strong> ${escaparHtml(a.sistema_juego)} | <strong>Modalidad:</strong> ${escaparHtml(a.modalidad_o_tipo)}</p>
        <p class="meta"><strong>Rol buscado:</strong> ${escaparHtml(a.rol_buscado)} | <strong>Experiencia:</strong> ${escaparHtml(a.experiencia_req)} | <strong>Plazas:</strong> ${a.plazas_disponibles}</p>
        <p>${escaparHtml(a.descripcion)}</p>
        <p class="meta"><strong>Contacto:</strong> ${escaparHtml(a.contacto)}</p>
        <div class="acciones-tarjeta">
          <button type="button" class="btn-editar" data-id="${a.id}">Editar</button>
          <button type="button" class="btn-borrar" data-id="${a.id}">Borrar</button>
        </div>
      `;
      listaEl.appendChild(card);
    }
  } catch (err) {
    estadoEl.textContent = 'Error al cargar los anuncios.';
    console.error(err);
  }
}

function escaparHtml(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function abrirFormularioEdicion(anuncio) {
  editarId.value = String(anuncio.id);
  editarIdLabel.textContent = String(anuncio.id);
  editarTitulo.value = anuncio.titulo;
  editarTipo.value = anuncio.tipo_anuncio;
  editarSistema.value = anuncio.sistema_juego;
  editarModalidad.value = anuncio.modalidad_o_tipo;
  editarRol.value = anuncio.rol_buscado;
  editarExperiencia.value = anuncio.experiencia_req;
  editarPlazas.value = String(anuncio.plazas_disponibles);
  editarContacto.value = anuncio.contacto;
  editarDescripcion.value = anuncio.descripcion;
  mensajeEditar.textContent = '';

  seccionEditar.classList.remove('oculto');
  seccionEditar.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cerrarFormularioEdicion() {
  formEditar.reset();
  editarId.value = '';
  editarIdLabel.textContent = '';
  mensajeEditar.textContent = '';
  seccionEditar.classList.add('oculto');
}

formCrear.addEventListener('submit', async (e) => {
  e.preventDefault();
  mensajeCrear.textContent = 'Publicando anuncio...';

  const payload = {
    titulo: crearTitulo.value.trim(),
    tipo_anuncio: crearTipo.value.trim(),
    sistema_juego: crearSistema.value.trim(),
    modalidad_o_tipo: crearModalidad.value.trim(),
    rol_buscado: crearRol.value.trim(),
    experiencia_req: crearExperiencia.value.trim(),
    plazas_disponibles: Number(crearPlazas.value),
    descripcion: crearDescripcion.value.trim(),
    contacto: crearContacto.value.trim(),
  };

  try {
    const res = await fetch('/api/anuncios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      mensajeCrear.textContent = `Error: ${data.error || `HTTP ${res.status}`}`;
      return;
    }

    mensajeCrear.textContent = `Anuncio creado con ID ${data.id}.`;
    formCrear.reset();
    await cargarAnuncios();
  } catch (err) {
    mensajeCrear.textContent = 'Error de red al crear el anuncio.';
    console.error(err);
  }
});

formEditar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = Number(editarId.value);
  if (!Number.isInteger(id) || id <= 0) return;

  mensajeEditar.textContent = 'Guardando cambios...';

  const payload = {
    titulo: editarTitulo.value.trim(),
    tipo_anuncio: editarTipo.value.trim(),
    sistema_juego: editarSistema.value.trim(),
    modalidad_o_tipo: editarModalidad.value.trim(),
    rol_buscado: editarRol.value.trim(),
    experiencia_req: editarExperiencia.value.trim(),
    plazas_disponibles: Number(editarPlazas.value),
    descripcion: editarDescripcion.value.trim(),
    contacto: editarContacto.value.trim(),
  };

  try {
    const res = await fetch(`/api/anuncios/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      mensajeEditar.textContent = `Error: ${data.error || `HTTP ${res.status}`}`;
      return;
    }

    cerrarFormularioEdicion();
    mensajeCrear.textContent = `Anuncio #${id} actualizado.`;
    await cargarAnuncios();
  } catch (err) {
    mensajeEditar.textContent = 'Error de red al actualizar el anuncio.';
    console.error(err);
  }
});

listaEl.addEventListener('click', async (e) => {
  const btnEditar = e.target.closest('.btn-editar');
  if (btnEditar) {
    const id = Number(btnEditar.dataset.id);
    const anuncio = anunciosCache.find((item) => Number(item.id) === id);
    if (anuncio) {
      abrirFormularioEdicion(anuncio);
    }
    return;
  }

  const btnBorrar = e.target.closest('.btn-borrar');
  if (btnBorrar) {
    const id = Number(btnBorrar.dataset.id);
    if (!Number.isInteger(id) || id <= 0) return;

    const confirmado = window.confirm(`¿Borrar el anuncio #${id}?`);
    if (!confirmado) return;

    try {
      const res = await fetch(`/api/anuncios/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        estadoEl.textContent = `Error al borrar #${id}: ${data.error || `HTTP ${res.status}`}`;
        return;
      }

      if (Number(editarId.value) === id) {
        cerrarFormularioEdicion();
      }
      mensajeCrear.textContent = `Anuncio #${id} eliminado.`;
      await cargarAnuncios();
    } catch (err) {
      estadoEl.textContent = 'Error de red al borrar el anuncio.';
      console.error(err);
    }
  }
});

btnCancelarEdicion.addEventListener('click', cerrarFormularioEdicion);

btnLimpiarCrear.addEventListener('click', () => {
  formCrear.reset();
  mensajeCrear.textContent = '';
});

formFiltros.addEventListener('submit', (e) => {
  e.preventDefault();
  cargarAnuncios();
});

btnLimpiar.addEventListener('click', () => {
  formFiltros.reset();
  cargarAnuncios();
});

cargarAnuncios();