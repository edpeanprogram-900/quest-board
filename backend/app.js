require('dotenv').config();
const path = require('path');
const express = require('express');
const pool = require('./db');
const anunciosRoutes = require('./routes/anuncios.routes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const { attachUser } = require('./auth.middleware');
const authRoutes = require('./routes/auth.routes');

app.use(express.json());
app.use(attachUser);
app.use('/api/auth', authRoutes);
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.status(200).json({
      status: 'ok',
      db: rows[0]?.ok === 1 ? 'connected' : 'unknown',
    });
  } catch (err) {
    console.error('Error comprobando MySQL en /api/health:', err.message);
    res.status(500).json({ status: 'error', db: 'disconnected' });
  }
});

app.use('/api/anuncios', anunciosRoutes);

app.listen(PORT, () => {
  console.log(`Servidor Express escuchando en http://127.0.0.1:${PORT}`);
});