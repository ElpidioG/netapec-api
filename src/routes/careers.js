const express = require('express');
const db = require('../db/pool');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await db.query('SELECT id_carrera, nombre_carrera, facultad FROM carrera ORDER BY facultad, nombre_carrera');
    res.json(rows.map(r => ({ id: r.id_carrera, name: r.nombre_carrera, faculty: r.facultad })));
  } catch (err) { next(err); }
});

module.exports = { router };
