const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const {
  requireAuth,
  setSessionCookie,
  clearSessionCookie,
} = require('../auth.middleware');

const router = express.Router();

router.post('/register', async (req, res) => {
  const { nombre_usuario, email, password } = req.body;

  if (!nombre_usuario || !email || !password) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios (nombre_usuario, email, password)',
    });
  }

  if (String(password).length < 8) {
    return res.status(400).json({
      error: 'La contraseña debe tener al menos 8 caracteres',
    });
  }

  const cleanUser = String(nombre_usuario).trim();
  const cleanEmail = String(email).trim().toLowerCase();

  try {
    const [existing] = await pool.query(
      'SELECT id FROM usuarios WHERE email = ? OR nombre_usuario = ? LIMIT 1',
      [cleanEmail, cleanUser]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        error: 'Ya existe un usuario con ese email o nombre_usuario',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const [result] = await pool.query(
      `INSERT INTO usuarios (nombre_usuario, email, password_hash)
       VALUES (?, ?, ?)`,
      [cleanUser, cleanEmail, passwordHash]
    );

    setSessionCookie(res, result.insertId);
    res.status(201).json({
      id: result.insertId,
      nombre_usuario: cleanUser,
      email: cleanEmail,
    });
  } catch (err) {
    console.error('Error POST /api/auth/register:', err.message);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Faltan email y password' });
  }

  const cleanEmail = String(email).trim().toLowerCase();

  try {
    const [rows] = await pool.query(
      'SELECT id, nombre_usuario, email, password_hash FROM usuarios WHERE email = ? LIMIT 1',
      [cleanEmail]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const user = rows[0];
    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    setSessionCookie(res, user.id);
    res.status(200).json({
      id: user.id,
      nombre_usuario: user.nombre_usuario,
      email: user.email,
    });
  } catch (err) {
    console.error('Error POST /api/auth/login:', err.message);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.status(200).json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre_usuario, email FROM usuarios WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (rows.length === 0) {
      clearSessionCookie(res);
      return res.status(401).json({ error: 'Sesión inválida' });
    }
    res.status(200).json(rows[0]);
  } catch (err) {
    console.error('Error GET /api/auth/me:', err.message);
    res.status(500).json({ error: 'Error al consultar sesión' });
  }
});

module.exports = router;