const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, '../../db/schema.sql'), 'utf8');
  await pool.query(sql);
}

module.exports = { migrate };

if (require.main === module) {
  migrate()
    .then(() => { console.log('Schema is up to date.'); return pool.end(); })
    .catch(err => { console.error(err); process.exit(1); });
}
