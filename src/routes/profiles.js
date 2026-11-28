// Profiles service: view and update your profile (RF-03), view and
// search other members (RF-06).
const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { HttpError, notFound } = require('../errors');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { SELECT, findById, publicProfile, privateProfile } = require('../users');

const router = express.Router();
router.use(requireAuth);

router.get('/me', async (req, res, next) => {
  try {
    const row = await findById(req.user.id);
    if (!row) throw notFound('Profile');
    res.json(privateProfile(row));
  } catch (err) { next(err); }
});

// Fields a member may edit. Name, email and role are managed by administrators.
const editable = z.object({
  sex: z.string().trim().max(10).nullable(),
  birthDate: z.iso.date().nullable(),
  nationalId: z.string().trim().max(15).nullable(),
  studentId: z.string().trim().max(20).nullable(),
  phone: z.string().trim().max(20).nullable(),
  address: z.string().trim().max(200).nullable(),
  employmentStatus: z.string().trim().max(50).nullable(),
  careerId: z.number().int().positive().nullable(),
}).partial().strict()
  .refine(o => Object.keys(o).length > 0, 'Send at least one field to update');

const COLUMNS = {
  sex: 'sexo', birthDate: 'fecha_nacimiento', nationalId: 'cedula', studentId: 'matricula',
  phone: 'telefono', address: 'direccion', employmentStatus: 'estatus_empleo', careerId: 'id_carrera',
};

router.patch('/me', validate(editable), async (req, res, next) => {
  try {
    const entries = Object.entries(req.valid.body);
    // Column names come from the fixed map above, never from the request.
    const sets = entries.map(([k], i) => `${COLUMNS[k]} = $${i + 1}`);
    await db.query(
      `UPDATE usuario SET ${sets.join(', ')} WHERE id_usuario = $${entries.length + 1}`,
      [...entries.map(([, v]) => v), req.user.id],
    );
    res.json(privateProfile(await findById(req.user.id)));
  } catch (err) {
    if (err.code === '23503') return next(new HttpError(400, 'validation_error', 'Career does not exist'));
    next(err);
  }
});

// RF-06: search members by name, role or career. Only active accounts.
router.get('/',
  validate(z.object({
    q: z.string().trim().max(100).optional(),
    role: z.enum(['Estudiante', 'Egresado', 'Docente']).optional(),
    careerId: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }), 'query'),
  async (req, res, next) => {
    try {
      const q = req.valid.query;
      const where = ['u.activo = true', `r.nombre_rol <> 'Administrador'`];
      const params = [];
      if (q.q) { params.push(`%${q.q.toLowerCase()}%`); where.push(`lower(u.nombre || ' ' || u.apellido) LIKE $${params.length}`); }
      if (q.role) { params.push(q.role); where.push(`r.nombre_rol = $${params.length}`); }
      if (q.careerId) { params.push(q.careerId); where.push(`u.id_carrera = $${params.length}`); }
      params.push(q.limit, q.offset);
      const { rows } = await db.query(
        `${SELECT} WHERE ${where.join(' AND ')}
         ORDER BY u.apellido, u.nombre LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      res.json({ items: rows.map(publicProfile), limit: q.limit, offset: q.offset });
    } catch (err) { next(err); }
  });

router.get('/:id', validate(z.object({ id: z.coerce.number().int().positive() }), 'params'), async (req, res, next) => {
  try {
    const row = await findById(req.valid.params.id);
    if (!row || !row.activo) throw notFound('Profile');
    res.json(req.user.role === 'Administrador' || row.id_usuario === req.user.id ? privateProfile(row) : publicProfile(row));
  } catch (err) { next(err); }
});

module.exports = { router };
