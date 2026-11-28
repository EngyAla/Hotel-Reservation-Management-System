const roomService = require('../services/roomService');

/**
 * Renders main hotel dashboard with summary statistics and recent activity.
 */
async function getDashboard(req, res, next) {
  try {
    const stats = await roomService.getDashboardStats();
    res.render('dashboard/index', {
      pageTitle: 'Hotel Overview',
      path: '/dashboard',
      stats
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboard
};
