const jwt = require('jsonwebtoken');
const { app, db, request, reset, adminToken, login, ADMIN } = require('./helpers');

beforeEach(reset);
afterAll(() => db.pool.end());

describe('POST /api/auth/login', () => {
  test('returns a JWT for an active account', async () => {
    const res = await request(app).post('/api/auth/login').send(ADMIN);
    expect(res.status).toBe(200);
    expect(res.body.tokenType).toBe('Bearer');
    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(payload.role).toBe('Administrador');
    expect(payload.sub).toBe('1');
  });

  test('email is case-insensitive', async () => {
    const res = await request(app).post('/api/auth/login').send({ ...ADMIN, email: 'ADMIN@UNAPEC.EDU.DO' });
    expect(res.status).toBe(200);
  });

  test('wrong password and unknown email give the same 401', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ ...ADMIN, password: 'nope' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@unapec.edu.do', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  test('rejects a malformed body with field details', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
    expect(res.body.error.details.map(d => d.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  test('rejects invalid JSON', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('bad_json');
  });
});

describe('account activation', () => {
  test('a new account cannot log in until it is activated', async () => {
    const admin = await adminToken();
    const created = await request(app).post('/api/admin/users').set('Authorization', `Bearer ${admin}`)
      .send({ firstName: 'Ana', lastName: 'Perez', email: 'ana@unapec.edu.do', role: 'Estudiante' });
    expect(created.status).toBe(201);
    expect(created.body.user.active).toBe(false);
    expect(await login('ana@unapec.edu.do', 'Whatever123')).toBeUndefined();

    const act = await request(app).post('/api/auth/activate').send({ token: created.body.activationToken, password: 'Student12345' });
    expect(act.status).toBe(200);
    expect(await login('ana@unapec.edu.do', 'Student12345')).toEqual(expect.any(String));
  });

  test('a token works only once', async () => {
    const admin = await adminToken();
    const { body } = await request(app).post('/api/admin/users').set('Authorization', `Bearer ${admin}`)
      .send({ firstName: 'Ana', lastName: 'Perez', email: 'ana@unapec.edu.do', role: 'Estudiante' });
    await request(app).post('/api/auth/activate').send({ token: body.activationToken, password: 'Student12345' });
    const again = await request(app).post('/api/auth/activate').send({ token: body.activationToken, password: 'Other123456' });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('invalid_token');
  });

  test('an expired token is rejected', async () => {
    const admin = await adminToken();
    const { body } = await request(app).post('/api/admin/users').set('Authorization', `Bearer ${admin}`)
      .send({ firstName: 'Ana', lastName: 'Perez', email: 'ana@unapec.edu.do', role: 'Estudiante' });
    await db.query(`UPDATE usuario SET activation_expira = now() - interval '1 minute' WHERE correo = 'ana@unapec.edu.do'`);
    const res = await request(app).post('/api/auth/activate').send({ token: body.activationToken, password: 'Student12345' });
    expect(res.status).toBe(400);
  });

  test('weak passwords are rejected', async () => {
    const res = await request(app).post('/api/auth/activate').send({ token: 'x'.repeat(40), password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('password');
  });

  test('passwords are stored as bcrypt hashes, never in plain text', async () => {
    const { rows } = await db.query('SELECT password_hash FROM usuario WHERE correo = $1', [ADMIN.email]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
    expect(rows[0].password_hash).not.toContain(ADMIN.password);
  });
});

describe('GET /api/auth/me', () => {
  test('returns the logged-in user', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${await adminToken()}`);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(ADMIN.email);
    expect(res.body).not.toHaveProperty('password_hash');
  });

  test('401 without a token, with a bad token, and with an expired token', async () => {
    const expired = jwt.sign({ role: 'Administrador' }, process.env.JWT_SECRET, { subject: '1', expiresIn: -10 });
    const forged = jwt.sign({ role: 'Administrador' }, 'someone-elses-secret', { subject: '1' });
    for (const header of [undefined, 'Bearer garbage', `Bearer ${expired}`, `Bearer ${forged}`]) {
      const req = request(app).get('/api/auth/me');
      const res = await (header ? req.set('Authorization', header) : req);
      expect(res.status).toBe(401);
    }
  });
});
