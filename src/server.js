const app = require('./app');
const { port } = require('./config');

app.listen(port, () => console.log(`NetAPEC API listening on http://localhost:${port} (docs at /docs)`));
