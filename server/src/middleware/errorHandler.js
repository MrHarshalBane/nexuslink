function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function errorHandler(err, req, res, _next) {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error(`[Error ${status}] ${req.method} ${req.originalUrl}:`, err);
  }
  res.status(status).json({
    error: err.message || 'Internal Server Error'
  });
}

module.exports = {
  asyncHandler,
  AppError,
  errorHandler
};
