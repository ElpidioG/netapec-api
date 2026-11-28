require('dotenv').config({ quiet: true });

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing environment variable ${name}`);
  return v;
};

module.exports = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  // Only institutional addresses can hold an account (thesis CUS-04).
  emailDomain: (process.env.INSTITUTIONAL_EMAIL_DOMAIN || 'unapec.edu.do').toLowerCase(),
  activationHours: Number(process.env.ACTIVATION_HOURS || 72),
  isTest: process.env.NODE_ENV === 'test',
};
