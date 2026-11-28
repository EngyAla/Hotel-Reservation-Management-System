/**
 * 404 Not Found Middleware
 */
function notFoundHandler(req, res, next) {
  res.status(404).render('errors/404', {
    pageTitle: 'Page Not Found',
    path: req.originalUrl,
    message: `The requested path '${req.originalUrl}' does not exist on this server.`
  });
}

module.exports = notFoundHandler;
