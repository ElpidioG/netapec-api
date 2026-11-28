const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const db = require('./db/pool');
const { errorHandler } = require('./middleware/errorHandler');
const { notFound } = require('./errors');

const openapi = YAML.parse(fs.readFileSync(path.join(__dirname, '../docs/openapi.yaml'), 'utf8'));

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '20kb' }));

app.get('/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/api/auth', require('./routes/auth').router);
app.use('/api/admin', require('./routes/admin').router);
app.use('/api/profiles', require('./routes/profiles').router);
app.use('/api/careers', require('./routes/careers').router);

app.use((_req, _res, next) => next(notFound('Route')));
app.use(errorHandler);

module.exports = app;
