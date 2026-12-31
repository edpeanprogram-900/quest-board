const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../auth.middleware');

const router = express.Router();

const CAMPOS_SELECT = `
  a.id, a.usuario_id, u.nombre_usuario AS autor_nombre,
  a.titulo, a.tipo_anuncio, a.sistema_juego,
  a.modalidad_o_tipo, a.rol_buscado, a.experiencia_req,
  a.plazas_disponibles, a.descripcion, a.contacto, a.creado_en
`;

const FROM_CON_AUTOR = `
  FROM anuncios a
  INNER JOIN usuarios u ON u.id = a.usuario_id
`;

// GET /api/anuncios (con filtros parametrizados del 7.3)
router.get('/', async (req, res) => {
  const { tipo_anuncio, sistema_juego, modalidad_o_tipo, q } = req.query;

  const condiciones = [];
  const params = [];

  if (typeof tipo_anuncio === 'string' && tipo_anuncio.trim() !== '') {
    condiciones.push('a.tipo_anuncio = ?');
    params.push(tipo_anuncio.trim());
  }
  if (typeof sistema_juego === 'string' && sistema_juego.trim() !== '') {
    condiciones.push('a.sistema_juego = ?');
    params.push(sistema_juego.trim());
  }
  if (typeof modalidad_o_tipo === 'string' && modalidad_o_tipo.trim() !== '') {
    condiciones.push('a.modalidad_o_tipo = ?');
    params.push(modalidad_o_tipo.trim());
  }
  if (typeof q === 'string' && q.trim() !== '') {
    const patron = `%${q.trim()}%`;
    condiciones.push('(a.titulo LIKE ? OR a.descripcion LIKE ?)');
    params.push(patron, patron);
  }

  const whereSql =
    condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

  try {
    const [rows] = await pool.query(
      `SELECT ${CAMPOS_SELECT}
       ${FROM_CON_AUTOR}
       ${whereSql}
       ORDER BY a.creado_en DESC, a.id DESC`,
      params
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error('Error GET /api/anuncios:', err.message);
    res.status(500).json({ error: 'Error al obtener anuncios' });
  }
});

// GET /api/anuncios/:id
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID no válido' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT ${CAMPOS_SELECT} ${FROM_CON_AUTOR} WHERE a.id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Anuncio no encontrado' });
    }
    res.status(200).json(rows[0]);
  } catch (err) {
    console.error('Error GET /api/anuncios/:id:', err.message);
    res.status(500).json({ error: 'Error al obtener el anuncio' });
  }
});

// POST /api/anuncios (requiere sesión)
router.post('/', requireAuth, async (req, res) => {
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
  } = req.body;

  if (!titulo || !tipo_anuncio || !sistema_juego || !contacto) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios (titulo, tipo_anuncio, sistema_juego, contacto)',
    });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO anuncios (
        usuario_id, titulo, tipo_anuncio, sistema_juego,
        modalidad_o_tipo, rol_buscado, experiencia_req,
        plazas_disponibles, descripcion, contacto
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        String(titulo).trim(),
        String(tipo_anuncio).trim(),
        String(sistema_juego).trim(),
        modalidad_o_tipo ?? null,
        rol_buscado ?? null,
        experiencia_req ?? null,
        plazas_disponibles ?? null,
        descripcion ?? null,
        String(contacto).trim(),
      ]
    );

    const [creado] = await pool.query(
      `SELECT ${CAMPOS_SELECT} ${FROM_CON_AUTOR} WHERE a.id = ?`,
      [result.insertId]
    );
    res.status(201).json(creado[0]);
  } catch (err) {
    console.error('Error POST /api/anuncios:', err.message);
    res.status(500).json({ error: 'Error al crear el anuncio' });
  }
});

// PUT /api/anuncios/:id (requiere sesión + autoría)
router.put('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID no válido' });
  }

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
  } = req.body;

  if (!titulo || !tipo_anuncio || !sistema_juego || !contacto) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios (titulo, tipo_anuncio, sistema_juego, contacto)',
    });
  }

  try {
    const [actuales] = await pool.query(
      'SELECT id, usuario_id FROM anuncios WHERE id = ? LIMIT 1',
      [id]
    );
    if (actuales.length === 0) {
      return res.status(404).json({ error: 'Anuncio no encontrado' });
    }
    if (actuales[0].usuario_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso para editar este anuncio' });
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
        String(titulo).trim(),
        String(tipo_anuncio).trim(),
        String(sistema_juego).trim(),
        modalidad_o_tipo ?? null,
        rol_buscado ?? null,
        experiencia_req ?? null,
        plazas_disponibles ?? null,
        descripcion ?? null,
        String(contacto).trim(),
        id,
      ]
    );

    const [actualizado] = await pool.query(
      `SELECT ${CAMPOS_SELECT} ${FROM_CON_AUTOR} WHERE a.id = ?`,
      [id]
    );
    res.status(200).json(actualizado[0]);
  } catch (err) {
    console.error('Error PUT /api/anuncios/:id:', err.message);
    res.status(500).json({ error: 'Error al actualizar el anuncio' });
  }
});

// DELETE /api/anuncios/:id (requiere sesión + autoría)
router.delete('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'ID no válido' });
  }

  try {
    const [actuales] = await pool.query(
      'SELECT id, usuario_id FROM anuncios WHERE id = ? LIMIT 1',
      [id]
    );
    if (actuales.length === 0) {
      return res.status(404).json({ error: 'Anuncio no encontrado' });
    }
    if (actuales[0].usuario_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso para eliminar este anuncio' });
    }

    await pool.query('DELETE FROM anuncios WHERE id = ?', [id]);
    res.status(200).json({ deleted: true, id });
  } catch (err) {
    console.error('Error DELETE /api/anuncios/:id:', err.message);
    res.status(500).json({ error: 'Error al eliminar el anuncio' });
  }
});

module.exports = router;