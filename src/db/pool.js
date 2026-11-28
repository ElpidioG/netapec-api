const { Pool, types } = require('pg');

// Return DATE columns as 'YYYY-MM-DD' strings instead of local-time Date
// objects, so a birth date never shifts by a day across time zones.
types.setTypeParser(1082, v => v);
const { databaseUrl } = require('../config');

const pool = new Pool({ connectionString: databaseUrl });

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
