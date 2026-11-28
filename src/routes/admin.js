// User management for administrators (thesis CUS-03 and CUS-04).
const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const db = require('../db/pool');
const { emailDomain, activationHours } = require('../config');
const { HttpError, notFound } = require('../errors');
const { validate } = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { SELECT, findById, privateProfile } = require('../users');
const { sha256 } = require('./auth');

const router = express.Router();
router.use(requireAuth, requireRole('Administrador'));

const ROLES = ['Administrador', 'Estudiante', 'Egresado', 'Docente'];

const institutionalEmail = z.string().trim().toLowerCase().email()
  .refine(e => e.endsWith(`@${emailDomain}`), `Must be an institutional @${emailDomain} address`);

const newToken = async (id) => {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.query(
    `UPDATE usuario SET activation_hash = $1, activation_expira = now() + make_interval(hours => $2) WHERE id_usuario = $3`,
    [sha256(token), activationHours, id],
  );
  return token;
};

// CUS-04: the administrator enables an account with the institutional email.
router.post('/users',
  validate(z.object({
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    email: institutionalEmail,
    role: z.enum(ROLES),
    careerId: z.number().int().positive().optional(),
    studentId: z.string().trim().min(1).max(20).optional(),
  })),
  async (req, res, next) => {
    try {
      const b = req.valid.body;
      const { rows } = await db.query(
        `INSERT INTO usuario (nombre, apellido, correo, id_rol, id_carrera, matricula)
         VALUES ($1, $2, $3, (SELECT id_rol FROM rol WHERE nombre_rol = $4), $5, $6)
         RETURNING id_usuario`,
        [b.firstName, b.lastName, b.email, b.role, b.careerId ?? null, b.studentId ?? null],
      );
      const id = rows[0].id_usuario;
      const activationToken = await newToken(id);
      // No email service in this slice: the token is returned once so the
      // administrator (or a future mailer) can deliver the activation link.
      res.status(201).json({ user: privateProfile(await findById(id)), activationToken, expiresInHours: activationHours });
    } catch (err) {
      if (err.code === '23503') return next(new HttpError(400, 'validation_error', 'Career does not exist'));
      next(err);
    }
  });

// CUS-03: list and filter users.
router.get('/users',
  validate(z.object({
    role: z.enum(ROLES).optional(),
    active: z.enum(['true', 'false']).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }), 'query'),
  async (req, res, next) => {
    try {
      const q = req.valid.query;
      const where = [];
      const params = [];
      if (q.role) { params.push(q.role); where.push(`r.nombre_rol = $${params.length}`); }
      if (q.active) { params.push(q.active === 'true'); where.push(`u.activo = $${params.length}`); }
      params.push(q.limit, q.offset);
      const { rows } = await db.query(
        `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
         ORDER BY u.id_usuario LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      res.json({ items: rows.map(privateProfile), limit: q.limit, offset: q.offset });
    } catch (err) { next(err); }
  });

// CUS-04 alternate flow: a student graduates and becomes an alumnus.
router.patch('/users/:id/role',
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  validate(z.object({ role: z.enum(ROLES) })),
  async (req, res, next) => {
    try {
      const { rowCount } = await db.query(
        `UPDATE usuario SET id_rol = (SELECT id_rol FROM rol WHERE nombre_rol = $1) WHERE id_usuario = $2`,
        [req.valid.body.role, req.valid.params.id],
      );
      if (!rowCount) throw notFound('User');
      res.json(privateProfile(await findById(req.valid.params.id)));
    } catch (err) { next(err); }
  });

// Issue a fresh activation token (expired link, forgotten password).
router.post('/users/:id/activation',
  validate(z.object({ id: z.coerce.number().int().positive() }), 'params'),
  async (req, res, next) => {
    try {
      if (!await findById(req.valid.params.id)) throw notFound('User');
      res.json({ activationToken: await newToken(req.valid.params.id), expiresInHours: activationHours });
    } catch (err) { next(err); }
  });

module.exports = { router };
