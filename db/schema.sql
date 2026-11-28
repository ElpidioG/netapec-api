-- NetAPEC: schema for the authentication and profiles services.
-- Tables and columns follow the thesis data dictionary (TBL-01 Rol,
-- TBL-02 Carrera, TBL-03 Usuario). Additions made for the build are
-- marked "added" and explained in docs/DESIGN.md.

CREATE TABLE IF NOT EXISTS rol (
  id_rol      SERIAL PRIMARY KEY,
  nombre_rol  VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS carrera (
  id_carrera      SERIAL PRIMARY KEY,
  nombre_carrera  VARCHAR(100) NOT NULL,
  facultad        VARCHAR(100) NOT NULL,
  UNIQUE (nombre_carrera, facultad)
);

CREATE TABLE IF NOT EXISTS usuario (
  id_usuario        SERIAL PRIMARY KEY,
  nombre            VARCHAR(100) NOT NULL,
  apellido          VARCHAR(100) NOT NULL,
  sexo              VARCHAR(10),
  fecha_nacimiento  DATE,
  cedula            VARCHAR(15)  UNIQUE,
  matricula         VARCHAR(20)  UNIQUE,
  telefono          VARCHAR(20)  UNIQUE,
  correo            VARCHAR(150) NOT NULL UNIQUE,
  direccion         VARCHAR(200),
  fecha_registro    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  estatus_empleo    VARCHAR(50),
  id_rol            INT NOT NULL REFERENCES rol (id_rol),
  id_carrera        INT REFERENCES carrera (id_carrera),
  -- added: credentials and account state for the auth service
  password_hash     VARCHAR(100),
  activation_hash   VARCHAR(64),
  activation_expira TIMESTAMPTZ,
  activo            BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS usuario_nombre_idx ON usuario (lower(nombre || ' ' || apellido));

INSERT INTO rol (nombre_rol) VALUES ('Administrador'), ('Estudiante'), ('Egresado'), ('Docente')
ON CONFLICT (nombre_rol) DO NOTHING;
