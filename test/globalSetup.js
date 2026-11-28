// Rebuilds the test database schema once before all suites.
module.exports = async () => {
  require('./env');
  const { Client } = require('pg');
  const fs = require('fs');
  const path = require('path');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await client.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
  await client.end();
};
