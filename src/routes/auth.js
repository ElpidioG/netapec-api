// Authentication service: activate an account, log in, who am I.
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const db = require('../db/pool');
const { jwtSecret, jwtExpiresIn, isTest } = require('../config');
const { HttpError } = require('../errors');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { findById, privateProfile } = require('../users');

const router = express.Router();

const password = z.string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Use at most 72 characters')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/[0-9]/, 'Include a number');

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

// Slow down password guessing. Skipped in tests so suites can log in freely.
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, skip: () => isTest });

// The administrator creates the account (thesis CUS-04) and the person
// receives a one-time activation token to choose their password.
router.post('/activate',
  validate(z.object({ token: z.string().min(20), password })),
  async (req, res, next) => {
    try {
      const { token, password: pw } = req.valid.body;
      const { rows } = await db.query(
        `SELECT id_usuario FROM usuario
         WHERE activation_hash = $1 AND activation_expira > now()`,
        [sha256(token)],
      );
      if (!rows[0]) throw new HttpError(400, 'invalid_token', 'Activation link is invalid or has expired');
      const hash = await bcrypt.hash(pw, 12);
      await db.query(
        `UPDATE usuario SET password_hash = $1, activo = true, activation_hash = NULL, activation_expira = NULL
         WHERE id_usuario = $2`,
        [hash, rows[0].id_usuario],
      );
      res.json({ activated: true });
    } catch (err) { next(err); }
  });

// RF-01: log in with credentials previously enabled by an administrator.
router.post('/login', loginLimiter,
  validate(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) })),
  async (req, res, next) => {
    try {
      const { email, password: pw } = req.valid.body;
      const { rows } = await db.query(
        `SELECT u.id_usuario, u.password_hash, u.activo, r.nombre_rol
         FROM usuario u JOIN rol r ON r.id_rol = u.id_rol WHERE u.correo = $1`,
        [email],
      );
      const user = rows[0];
      // Same answer for "no such user" and "wrong password", so the endpoint
      // does not reveal which institutional emails have accounts.
      const ok = user && user.activo && user.password_hash && await bcrypt.compare(pw, user.password_hash);
      if (!ok) throw new HttpError(401, 'invalid_credentials', 'Email or password is incorrect');
      const token = jwt.sign({ role: user.nombre_rol }, jwtSecret, { subject: String(user.id_usuario), expiresIn: jwtExpiresIn });
      res.json({ token, tokenType: 'Bearer', expiresIn: jwtExpiresIn });
    } catch (err) { next(err); }
  });

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const row = await findById(req.user.id);
    if (!row || !row.activo) throw new HttpError(401, 'unauthorized', 'Account is not active');
    res.json(privateProfile(row));
  } catch (err) { next(err); }
});

module.exports = { router, sha256 };
