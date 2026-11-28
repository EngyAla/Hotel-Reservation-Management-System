const roomService = require('../services/roomService');

/**
 * Handles rooms listing and filtering.
 */
async function getRooms(req, res, next) {
  try {
    const { search = '', filter = 'all' } = req.query;
    const rooms = await roomService.getAllRooms({
      search,
      statusFilter: filter
    });

    res.render('rooms/index', {
      pageTitle: 'Room Management',
      path: '/rooms',
      rooms,
      search,
      filter
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles individual room details view.
 */
async function getRoomDetails(req, res, next) {
  try {
    const { id } = req.params;
    const room = await roomService.getRoomById(id);

    if (!room) {
      req.flash('error', 'Room not found.');
      return res.status(404).render('errors/404', {
        pageTitle: 'Room Not Found',
        path: '/rooms',
        message: 'The requested room does not exist.'
      });
    }

    res.render('rooms/details', {
      pageTitle: `Room ${room.roomName} Details`,
      path: '/rooms',
      room
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getRooms,
  getRoomDetails
};
