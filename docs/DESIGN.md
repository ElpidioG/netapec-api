# Design notes

## Traceability to the thesis

| Thesis item | Where it lives |
| --- | --- |
| RF-01 log in with previously enabled credentials | `POST /api/auth/login`, only `activo = true` accounts |
| RF-02 admin enables accounts by institutional email | `POST /api/admin/users`, domain check in `src/routes/admin.js` |
| RF-03 create and edit professional profile | `GET/PATCH /api/profiles/me` |
| RF-06 search contacts | `GET /api/profiles?q=&role=&careerId=` |
| CUS-03 user management | `GET /api/admin/users`, `PATCH /api/admin/users/:id/role` |
| CUS-04 registration with institutional email | admin create + activation token |
| CUS-04 alternate flow: student to alumnus | `PATCH /api/admin/users/:id/role` |
| RNF-12 secure authentication | bcrypt (cost 12), JWT with expiry, login rate limit, uniform login errors |
| RNF-14 encryption and access control | hashed passwords and activation tokens, role middleware, private fields |
| TBL-01 Rol, TBL-02 Carrera, TBL-03 Usuario | `db/schema.sql` |

## Deviations from the thesis data dictionary

- **Added columns** on `usuario`: `password_hash`, `activation_hash`, `activation_expira`, `activo`. The
  dictionary describes personal data but not credentials or account state, which the auth service needs.
- **Nullable personal fields.** The dictionary marks sexo, fecha_nacimiento, cédula, teléfono and dirección as
  NOT NULL. In CUS-04 the administrator enters only the name and email, so these are optional at creation and
  the member completes them through `PATCH /api/profiles/me`.
- **Docente role.** TBL-01 lists Administrador, Estudiante and Egresado; the requirements and use cases also name
  teachers, so `Docente` is included.
- **Role assignment.** CUS-04 says the role is assigned from the institutional email, but the thesis does not
  define how. Here the administrator chooses it explicitly.

## Decisions

- **Activation token instead of a temporary password.** A random 256-bit token, stored as SHA-256, expires
  in 72 hours and works once. A leaked database row can't be used to activate an account.
- **Same 401 for unknown email and wrong password.** Prevents checking which students have accounts.
- **Column names from a fixed map.** The profile update builds `SET` clauses only from a whitelist, values go
  in as parameters, and `.strict()` validation rejects unknown fields such as `role`.
- **DATE as string.** `pg` would turn a DATE into a local-time JS Date, which can shift a birth date by a day.
- **Integration tests on real PostgreSQL** rather than mocks, so constraint errors (409 on duplicates, 400 on
  unknown career) are tested as they really happen.
