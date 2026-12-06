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
    const isAuthor = err.keyPattern && 'name' in err.keyPattern;
    return res.status(409).json({
      error: isAuthor
        ? 'An author with this name already exists'
        : 'This author already has a book with this title',
    });
  }
  next(err);
}