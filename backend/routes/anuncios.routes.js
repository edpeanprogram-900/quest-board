const express = require('express');
const pool = require('../db');

const router = express.Router();

const CAMPOS_SELECT = `
  id, usuario_id, titulo, tipo_anuncio, sistema_juego,
  modalidad_o_tipo, rol_buscado, experiencia_req,
  plazas_disponibles, descripcion, contacto, creado_en
`;

function validarYNormalizarAnuncio(body) {
  const {
    titulo,
    tipo_anuncio,
    sistema_juego,
    modalidad_o_tipo,
    rol_buscado,
    experiencia_req,
    plazas_disponibles,
    descripcion,
    contacto,
  } = body;

  const obligatoriosTexto = {
    titulo,
    tipo_anuncio,
    sistema_juego,
    modalidad_o_tipo,
    rol_buscado,
    experiencia_req,
    descripcion,
    contacto,
  };

  for (const [campo, valor] of Object.entries(obligatoriosTexto)) {
    if (typeof valor !== 'string' || valor.trim() === '') {
      return { error: `El campo ${campo} es obligatorio` };
    }
  }

  const plazas = Number(plazas_disponibles);
  if (
    plazas_disponibles === null ||
    plazas_disponibles === undefined ||
    plazas_disponibles === '' ||
    !Number.isInteger(plazas) ||
    plazas < 0
  ) {
    return { error: 'plazas_disponibles debe ser un entero mayor o igual que 0' };
  }

  return {
    data: {
      titulo: titulo.trim(),
      tipo_anuncio: tipo_anuncio.trim(),
      sistema_juego: sistema_juego.trim(),
      modalidad_o_tipo: modalidad_o_tipo.trim(),
      rol_buscado: rol_buscado.trim(),
      experiencia_req: experiencia_req.trim(),
      plazas_disponibles: plazas,
      descripcion: descripcion.trim(),
      contacto: contacto.trim(),
    },
  };
}

// GET /api/anuncios?tipo_anuncio=...&sistema_juego=...&modalidad_o_tipo=...&q=...
router.get('/', async (req, res) => {
  const { tipo_anuncio, sistema_juego, modalidad_o_tipo, q } = req.query;

  const condiciones = [];
  const params = [];

  if (typeof tipo_anuncio === 'string' && tipo_anuncio.trim() !== '') {
    condiciones.push('tipo_anuncio = ?');
    params.push(tipo_anuncio.trim());
  }
  if (typeof sistema_juego === 'string' && sistema_juego.trim() !== '') {
    condiciones.push('sistema_juego = ?');
    params.push(sistema_juego.trim());
  }
  if (typeof modalidad_o_tipo === 'string' && modalidad_o_tipo.trim() !== '') {
    condiciones.push('modalidad_o_tipo = ?');
    params.push(modalidad_o_tipo.trim());
  }
  if (typeof q === 'string' && q.trim() !== '') {
    const patron = `%${q.trim()}%`;
    condiciones.push('(titulo LIKE ? OR descripcion LIKE ?)');
    params.push(patron, patron);
  }

  const whereSql =
    condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

  try {
    const [rows] = await pool.query(
      `SELECT ${CAMPOS_SELECT}
       FROM anuncios
       ${whereSql}
       ORDER BY creado_en DESC, id DESC`,
      params
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error('Error GET /api/anuncios:', err.message);
    res.status(500).json({ error: 'Error al obtener anuncios' });
  }
});

// POST /api/anuncios (temporal 7.1: usuario_id = 1 hasta llegar al 7.6)
router.post('/', async (req, res) => {
  const validacion = validarYNormalizarAnuncio(req.body);
  if (validacion.error) {
    return res.status(400).json({ error: validacion.error });
  }
  const d = validacion.data;

  try {
    const [result] = await pool.query(
      `INSERT INTO anuncios (
        usuario_id, titulo, tipo_anuncio, sistema_juego,
        modalidad_o_tipo, rol_buscado, experiencia_req,
        plazas_disponibles, descripcion, contacto
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        1,
        d.titulo,
        d.tipo_anuncio,
        d.sistema_juego,
        d.modalidad_o_tipo,
        d.rol_buscado,
        d.experiencia_req,
        d.plazas_disponibles,
        d.descripcion,
        d.contacto,
      ]
    );

    const [creado] = await pool.query(
      `SELECT ${CAMPOS_SELECT} FROM anuncios WHERE id = ?`,
      [result.insertId]
    );
    res.status(201).json(creado[0]);
  } catch (err) {
    console.error('Error POST /api/anuncios:', err.message);
    res.status(500).json({ error: 'Error al crear el anuncio' });
  }
});

// PUT /api/anuncios/:id (temporal 7.2: sin auth)
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID no válido' });
  }

  const validacion = validarYNormalizarAnuncio(req.body);
  if (validacion.error) {
    return res.status(400).json({ error: validacion.error });
  }
  const d = validacion.data;

  try {
    const [actuales] = await pool.query(
      'SELECT id FROM anuncios WHERE id = ? LIMIT 1',
      [id]
    );
    if (actuales.length === 0) {
      return res.status(404).json({ error: 'Anuncio no encontrado' });
    }

    await pool.query(
      `UPDATE anuncios
       SET titulo = ?,
           tipo_anuncio = ?,
           sistema_juego = ?,
           modalidad_o_tipo = ?,
           rol_buscado = ?,
           experiencia_req = ?,
           plazas_disponibles = ?,
           descripcion = ?,
           contacto = ?
       WHERE id = ?`,
      [
        d.titulo,
        d.tipo_anuncio,
        d.sistema_juego,
        d.modalidad_o_tipo,
        d.rol_buscado,
        d.experiencia_req,
        d.plazas_disponibles,
        d.descripcion,
        d.contacto,
        id,
      ]
    );

    const [actualizado] = await pool.query(
      `SELECT ${CAMPOS_SELECT} FROM anuncios WHERE id = ?`,
      [id]
    );
    res.status(200).json(actualizado[0]);
  } catch (err) {
    console.error('Error PUT /api/anuncios/:id:', err.message);
    res.status(500).json({ error: 'Error al actualizar el anuncio' });
  }
});


router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID no válido' });
  }

  try {
    const [result] = await pool.query(
      'DELETE FROM anuncios WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Anuncio no encontrado' });
    }

    res.status(200).json({ deleted: true, id });
  } catch (err) {
    console.error('Error DELETE /api/anuncios/:id:', err.message);
    res.status(500).json({ error: 'Error al eliminar el anuncio' });
  }
});

module.exports = router;
