export class BadRequestError extends Error {}
export function handleRouteError(err, res, next) {
  if (err instanceof BadRequestError) {
    return res.status(400).json({ error: err.message });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation failed',
      details: Object.values(err.errors).map((e) => e.message),
    });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid value for ${err.path}` });
  }
    if (err.code === 11000) {
    const key = err.keyPattern ?? {};
    let error = 'You already have a book with this title by this author';
    if ('name' in key) error = 'An author with this name already exists';
    if ('email' in key) error = 'An account with this email already exists';
    return res.status(409).json({ error });
    };
  }
  next(err);
