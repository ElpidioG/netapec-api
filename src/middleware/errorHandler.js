const { HttpError } = require('../errors');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'bad_json', message: 'Body is not valid JSON' } });
  }
  // Unique-constraint violation in PostgreSQL
  if (err.code === '23505') {
    return res.status(409).json({ error: { code: 'conflict', message: 'A record with that value already exists', details: err.constraint } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'internal', message: 'Something went wrong' } });
}

module.exports = { errorHandler };
