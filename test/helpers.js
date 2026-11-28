const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db/pool');

const ADMIN = { email: 'admin@unapec.edu.do', password: 'AdminPass123' };

// Empty the user tables and add one active administrator and one career.
async function reset() {
  await db.query('TRUNCATE usuario, carrera RESTART IDENTITY CASCADE');
  await db.query(`INSERT INTO carrera (nombre_carrera, facultad) VALUES ('Ingeniería de Software', 'Ingeniería e Informática')`);
  const hash = await bcrypt.hash(ADMIN.password, 4); // low cost keeps tests fast
  await db.query(
    `INSERT INTO usuario (nombre, apellido, correo, id_rol, password_hash, activo)
     VALUES ('Ada', 'Admin', $1, (SELECT id_rol FROM rol WHERE nombre_rol = 'Administrador'), $2, true)`,
    [ADMIN.email, hash],
  );
}

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

const adminToken = () => login(ADMIN.email, ADMIN.password);

// Admin creates an account, the person activates it, returns { id, token }.
async function member({ firstName = 'Elpidio', lastName = 'Marquez', email = 'a00111731@unapec.edu.do', role = 'Estudiante', password = 'Student12345' } = {}) {
  const admin = await adminToken();
  const created = await request(app).post('/api/admin/users').set('Authorization', `Bearer ${admin}`)
    .send({ firstName, lastName, email, role, careerId: 1 });
  await request(app).post('/api/auth/activate').send({ token: created.body.activationToken, password });
  return { id: created.body.user.id, token: await login(email, password) };
}

module.exports = { app, db, request, reset, login, adminToken, member, ADMIN };
