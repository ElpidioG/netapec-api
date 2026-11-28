const { app, db, request, reset, adminToken, member } = require('./helpers');

beforeEach(reset);
afterAll(() => db.pool.end());

const auth = token => ({ Authorization: `Bearer ${token}` });

describe('my profile (RF-03)', () => {
  test('GET /me returns my full profile', async () => {
    const me = await member();
    const res = await request(app).get('/api/profiles/me').set(auth(me.token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ firstName: 'Elpidio', role: 'Estudiante', career: { name: 'Ingeniería de Software' }, phone: null });
  });

  test('PATCH /me updates only the fields sent', async () => {
    const me = await member();
    const res = await request(app).patch('/api/profiles/me').set(auth(me.token))
      .send({ phone: '809-555-0100', employmentStatus: 'Buscando empleo', birthDate: '2004-04-17' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ phone: '809-555-0100', employmentStatus: 'Buscando empleo', birthDate: '2004-04-17', firstName: 'Elpidio' });
  });

  test('cannot change name, email or role through the profile', async () => {
    const me = await member();
    const res = await request(app).patch('/api/profiles/me').set(auth(me.token)).send({ role: 'Administrador', email: 'x@unapec.edu.do' });
    expect(res.status).toBe(400);
    const after = await request(app).get('/api/profiles/me').set(auth(me.token));
    expect(after.body.role).toBe('Estudiante');
  });

  test('an empty update and a bad date are rejected', async () => {
    const me = await member();
    expect((await request(app).patch('/api/profiles/me').set(auth(me.token)).send({})).status).toBe(400);
    expect((await request(app).patch('/api/profiles/me').set(auth(me.token)).send({ birthDate: '17/04/2004' })).status).toBe(400);
  });

  test('a phone number already used by someone else is a 409', async () => {
    const a = await member();
    const b = await member({ firstName: 'Christina', lastName: 'Santana', email: 'christina@unapec.edu.do' });
    await request(app).patch('/api/profiles/me').set(auth(a.token)).send({ phone: '809-555-0100' });
    const res = await request(app).patch('/api/profiles/me').set(auth(b.token)).send({ phone: '809-555-0100' });
    expect(res.status).toBe(409);
  });
});

describe('other members (RF-06)', () => {
  test('search by name returns public fields only', async () => {
    const a = await member();
    await request(app).patch('/api/profiles/me').set(auth(a.token)).send({ phone: '809-555-0100', nationalId: '001-0000000-1' });
    const b = await member({ firstName: 'Christina', lastName: 'Santana', email: 'christina@unapec.edu.do' });
    const res = await request(app).get('/api/profiles?q=elpi').set(auth(b.token));
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].firstName).toBe('Elpidio');
    expect(res.body.items[0]).not.toHaveProperty('phone');
    expect(res.body.items[0]).not.toHaveProperty('nationalId');
  });

  test('search filters by role and hides administrators and inactive accounts', async () => {
    const a = await member();
    await member({ firstName: 'Felix', lastName: 'Guzman', email: 'felix@unapec.edu.do', role: 'Egresado' });
    const admin = await adminToken();
    await request(app).post('/api/admin/users').set(auth(admin))
      .send({ firstName: 'Not', lastName: 'Activated', email: 'pending@unapec.edu.do', role: 'Estudiante' });
    const all = await request(app).get('/api/profiles').set(auth(a.token));
    expect(all.body.items.map(p => p.firstName).sort()).toEqual(['Elpidio', 'Felix']);
    const alumni = await request(app).get('/api/profiles?role=Egresado').set(auth(a.token));
    expect(alumni.body.items.map(p => p.firstName)).toEqual(['Felix']);
  });

  test('search text is a parameter, not SQL', async () => {
    const a = await member();
    const res = await request(app).get(`/api/profiles?q=${encodeURIComponent("' OR 1=1 --")}`).set(auth(a.token));
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(0);
  });

  test('GET /:id shows private fields only to the owner and administrators', async () => {
    const a = await member();
    await request(app).patch('/api/profiles/me').set(auth(a.token)).send({ phone: '809-555-0100' });
    const b = await member({ firstName: 'Christina', lastName: 'Santana', email: 'christina@unapec.edu.do' });
    const asOther = await request(app).get(`/api/profiles/${a.id}`).set(auth(b.token));
    expect(asOther.body).not.toHaveProperty('phone');
    const asAdmin = await request(app).get(`/api/profiles/${a.id}`).set(auth(await adminToken()));
    expect(asAdmin.body.phone).toBe('809-555-0100');
  });

  test('profiles require a token and unknown ids are 404', async () => {
    expect((await request(app).get('/api/profiles')).status).toBe(401);
    const a = await member();
    expect((await request(app).get('/api/profiles/999').set(auth(a.token))).status).toBe(404);
  });
});

describe('service', () => {
  test('health check reports the database', async () => {
    const res = await request(app).get('/health');
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  test('careers are public', async () => {
    const res = await request(app).get('/api/careers');
    expect(res.body).toEqual([{ id: 1, name: 'Ingeniería de Software', faculty: 'Ingeniería e Informática' }]);
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
