/**
 * Centralized Error Handling Middleware
 */

function errorHandler(err, req, res, next) {
  console.error('Unhandled Server Error:', err);

  const statusCode = err.status || 500;
  const message = err.message || 'An unexpected server error occurred. Please try again.';

  if (req.xhr || req.path.startsWith('/api/') || req.headers.accept?.includes('json')) {
    return res.status(statusCode).json({
      success: false,
      error: message
    });
  }

  res.status(statusCode).render('partials/error-page', {
    title: 'Error Occurred',
    statusCode,
    message,
    currentUser: req.session ? req.session.user : null
  });
}

module.exports = errorHandler;
