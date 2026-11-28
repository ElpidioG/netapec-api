const { app, db, request, reset, adminToken, member } = require('./helpers');

beforeEach(reset);
afterAll(() => db.pool.end());

const create = async (body) => request(app).post('/api/admin/users')
  .set('Authorization', `Bearer ${await adminToken()}`).send(body);

describe('POST /api/admin/users (CUS-04)', () => {
  test('creates an account and returns a one-time activation token', async () => {
    const res = await create({ firstName: 'Felix', lastName: 'Guzman', email: 'Felix@UNAPEC.edu.do', role: 'Estudiante', careerId: 1 });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'felix@unapec.edu.do', role: 'Estudiante', active: false, career: { id: 1 } });
    expect(res.body.activationToken.length).toBeGreaterThanOrEqual(40);
    const { rows } = await db.query('SELECT activation_hash FROM usuario WHERE correo = $1', ['felix@unapec.edu.do']);
    expect(rows[0].activation_hash).not.toBe(res.body.activationToken); // only the hash is stored
  });

  test('only institutional emails are accepted', async () => {
    const res = await create({ firstName: 'A', lastName: 'B', email: 'someone@gmail.com', role: 'Estudiante' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('email');
  });

  test('an email can only be used once', async () => {
    const body = { firstName: 'A', lastName: 'B', email: 'dup@unapec.edu.do', role: 'Estudiante' };
    expect((await create(body)).status).toBe(201);
    const again = await create(body);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('conflict');
  });

  test('rejects an unknown role or career', async () => {
    expect((await create({ firstName: 'A', lastName: 'B', email: 'x@unapec.edu.do', role: 'Hacker' })).status).toBe(400);
    const badCareer = await create({ firstName: 'A', lastName: 'B', email: 'y@unapec.edu.do', role: 'Estudiante', careerId: 999 });
    expect(badCareer.status).toBe(400);
  });

  test('non-administrators get 403', async () => {
    const student = await member();
    const res = await request(app).post('/api/admin/users').set('Authorization', `Bearer ${student.token}`)
      .send({ firstName: 'A', lastName: 'B', email: 'z@unapec.edu.do', role: 'Administrador' });
    expect(res.status).toBe(403);
  });
});

describe('managing users', () => {
  test('lists users with role and active filters', async () => {
    await member();
    const token = await adminToken();
    const all = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`);
    expect(all.body.items).toHaveLength(2);
    const students = await request(app).get('/api/admin/users?role=Estudiante&active=true').set('Authorization', `Bearer ${token}`);
    expect(students.body.items.map(u => u.email)).toEqual(['a00111731@unapec.edu.do']);
  });

  test('a student who graduates becomes an alumnus (CUS-04 alternate flow)', async () => {
    const student = await member();
    const res = await request(app).patch(`/api/admin/users/${student.id}/role`)
      .set('Authorization', `Bearer ${await adminToken()}`).send({ role: 'Egresado' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('Egresado');
  });

  test('changing the role of a missing user is a 404', async () => {
    const res = await request(app).patch('/api/admin/users/999/role')
      .set('Authorization', `Bearer ${await adminToken()}`).send({ role: 'Egresado' });
    expect(res.status).toBe(404);
  });
});
