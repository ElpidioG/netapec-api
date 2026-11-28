// Queries and shapes for the usuario table, shared by the route modules.
const db = require('./db/pool');

const SELECT = `
  SELECT u.id_usuario, u.nombre, u.apellido, u.sexo, u.fecha_nacimiento, u.cedula, u.matricula,
         u.telefono, u.correo, u.direccion, u.fecha_registro, u.estatus_empleo, u.activo,
         r.nombre_rol, c.id_carrera, c.nombre_carrera, c.facultad
  FROM usuario u
  JOIN rol r ON r.id_rol = u.id_rol
  LEFT JOIN carrera c ON c.id_carrera = u.id_carrera`;

const career = row => (row.id_carrera ? { id: row.id_carrera, name: row.nombre_carrera, faculty: row.facultad } : null);

// What other members can see. Personal data (cédula, birth date, phone,
// address) stays private: thesis RNF-13 / RNF-14 and Ley 172-13.
const publicProfile = row => ({
  id: row.id_usuario,
  firstName: row.nombre,
  lastName: row.apellido,
  role: row.nombre_rol,
  career: career(row),
  employmentStatus: row.estatus_empleo,
  email: row.correo,
});

// What the owner (or an administrator) sees.
const privateProfile = row => ({
  ...publicProfile(row),
  sex: row.sexo,
  birthDate: row.fecha_nacimiento,
  nationalId: row.cedula,
  studentId: row.matricula,
  phone: row.telefono,
  address: row.direccion,
  registeredAt: row.fecha_registro,
  active: row.activo,
});

async function findById(id) {
  const { rows } = await db.query(`${SELECT} WHERE u.id_usuario = $1`, [id]);
  return rows[0] || null;
}

module.exports = { SELECT, publicProfile, privateProfile, findById };
