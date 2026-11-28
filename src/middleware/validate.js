const { HttpError } = require('../errors');

// Parses req[part] with a zod schema and replaces it with the clean result.
const validate = (schema, part = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[part]);
  if (!result.success) {
    const details = result.error.issues.map(i => ({ field: i.path.join('.'), message: i.message }));
    return next(new HttpError(400, 'validation_error', 'Request is not valid', details));
  }
  req.valid = { ...(req.valid || {}), [part]: result.data };
  next();
};

module.exports = { validate };
