/**
 * Global Error Handler Middleware
 * Logs technical details to server console without exposing sensitive stack traces to browser.
 */
function errorHandler(err, req, res, next) {
  console.error('SERVER ERROR:', {
    timestamp: new Date().toISOString(),
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method
  });

  const statusCode = err.status || 500;
  const isDev = process.env.NODE_ENV === 'development';

  res.status(statusCode).render('errors/500', {
    pageTitle: 'Server Error',
    path: req.originalUrl,
    statusCode,
    message: isDev ? err.message : 'An unexpected error occurred. Please try again later or contact system administration.',
    errorDetails: isDev ? err.stack : null
  });
}

module.exports = errorHandler;
