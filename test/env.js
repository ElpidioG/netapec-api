// Test defaults. CI and local runs can override DATABASE_URL.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/netapec_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-not-for-production';
process.env.INSTITUTIONAL_EMAIL_DOMAIN = 'unapec.edu.do';
