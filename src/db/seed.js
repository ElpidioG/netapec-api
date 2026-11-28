// Creates the first administrator and a few careers so the API can be tried locally.
// Usage: ADMIN_EMAIL=admin@unapec.edu.do ADMIN_PASSWORD=... npm run seed
const bcrypt = require('bcryptjs');
const { pool } = require('./pool');

async function seed() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD');
  await pool.query(`
    INSERT INTO carrera (nombre_carrera, facultad) VALUES
      ('Ingeniería de Software', 'Ingeniería e Informática'),
      ('Ingeniería de Sistemas de Computación', 'Ingeniería e Informática'),
      ('Ingeniería Electrónica', 'Ingeniería e Informática')
    ON CONFLICT DO NOTHING`);
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO usuario (nombre, apellido, correo, id_rol, password_hash, activo)
     VALUES ('Admin', 'NetAPEC', $1, (SELECT id_rol FROM rol WHERE nombre_rol = 'Administrador'), $2, true)
     ON CONFLICT (correo) DO NOTHING`,
    [email.toLowerCase(), hash],
  );
}

seed()
  .then(() => { console.log('Seed complete.'); return pool.end(); })
  .catch(err => { console.error(err); process.exit(1); });
