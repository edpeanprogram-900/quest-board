require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.status(200).json({
      status: 'ok',
      db: rows[0]?.ok === 1 ? 'connected' : 'unknown',
    });
  } catch (err) {
    console.error('Error comprobando MySQL en /api/health:', err.message);
    res.status(500).json({
      status: 'error',
      db: 'disconnected',
    });
  }
});

const path = require('path');

// Servir frontend estático desde el mismo origen
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Vertical slice: listar anuncios desde MySQL
app.get('/api/anuncios', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, usuario_id, titulo, tipo_anuncio, sistema_juego,
              modalidad_o_tipo, rol_buscado, experiencia_req,
              plazas_disponibles, descripcion, contacto, creado_en
       FROM anuncios
       ORDER BY creado_en DESC, id DESC`
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error('Error al consultar anuncios:', err.message);
    res.status(500).json({ error: 'Error al obtener anuncios' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor Express escuchando en http://127.0.0.1:${PORT}`);
});