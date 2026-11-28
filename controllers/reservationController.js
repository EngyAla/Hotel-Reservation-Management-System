const { validationResult } = require('express-validator');
const Room = require('../models/Room');
const reservationService = require('../services/reservationService');
const { formatToYYYYMMDD } = require('../utils/dateUtils');

/**
 * Lists all reservations across all rooms with search & filters.
 */
async function getReservations(req, res, next) {
  try {
    const {
      search = '',
      roomNumber = '',
      status = 'all',
      fromDate = '',
      toDate = ''
    } = req.query;

    const reservations = await reservationService.getAllReservations({
      search,
      roomNumber,
      status,
      fromDate,
      toDate
    });

    res.render('reservations/index', {
      pageTitle: 'Reservation Management',
      path: '/reservations',
      reservations,
      filters: {
        search,
        roomNumber,
        status,
        fromDate,
        toDate
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Displays reservation creation form.
 */
async function getCreateForm(req, res, next) {
  try {
    const { roomId = '' } = req.query;
    const rooms = await Room.find().lean();
    rooms.sort((a, b) => (parseInt(a.roomName, 10) || 0) - (parseInt(b.roomName, 10) || 0));

    res.render('reservations/create', {
      pageTitle: 'New Reservation',
      path: '/reservations/new',
      rooms,
      formData: {
        roomId,
        clientName: '',
        payment: '',
        start: '',
        end: ''
      },
      errors: {}
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles creation of a reservation with validation and conflict checking.
 */
async function postCreateReservation(req, res, next) {
  try {
    const errors = validationResult(req);
    const { roomId, clientName, payment, start, end } = req.body;

    if (!errors.isEmpty()) {
      const errorMap = {};
      errors.array().forEach((err) => {
        errorMap[err.path] = err.msg;
      });

      const rooms = await Room.find().lean();
      rooms.sort((a, b) => (parseInt(a.roomName, 10) || 0) - (parseInt(b.roomName, 10) || 0));

      return res.status(400).render('reservations/create', {
        pageTitle: 'New Reservation',
        path: '/reservations/new',
        rooms,
        formData: {
          roomId,
          clientName,
          payment,
          start,
          end
        },
        errors: errorMap
      });
    }

    try {
      const result = await reservationService.createReservation({
        roomId,
        clientName,
        payment,
        start,
        end
      });

      req.flash('success', `Reservation successfully created for Room ${result.room.roomName}!`);
      return res.redirect(`/reservations/${result.room._id}/${result.reservation._id}`);
    } catch (bookingError) {
      const rooms = await Room.find().lean();
      rooms.sort((a, b) => (parseInt(a.roomName, 10) || 0) - (parseInt(b.roomName, 10) || 0));

      const errorMap = {
        conflict: bookingError.message
      };

      return res.status(bookingError.status || 400).render('reservations/create', {
        pageTitle: 'New Reservation',
        path: '/reservations/new',
        rooms,
        formData: {
          roomId,
          clientName,
          payment,
          start,
          end
        },
        errors: errorMap
      });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * Displays reservation details.
 */
async function getReservationDetails(req, res, next) {
  try {
    const { roomId, reservationId } = req.params;
    const reservation = await reservationService.getReservationById(roomId, reservationId);

    if (!reservation) {
      req.flash('error', 'Reservation not found.');
      return res.status(404).render('errors/404', {
        pageTitle: 'Reservation Not Found',
        path: '/reservations',
        message: 'The requested reservation does not exist.'
      });
    }

    res.render('reservations/details', {
      pageTitle: `Reservation Details - ${reservation.clientName}`,
      path: '/reservations',
      reservation
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cancels a reservation.
 */
async function postCancelReservation(req, res, next) {
  try {
    const { roomId, reservationId } = req.params;

    try {
      await reservationService.cancelReservation(roomId, reservationId);
      req.flash('success', 'Reservation has been cancelled successfully.');
    } catch (cancelError) {
      req.flash('error', cancelError.message);
    }

    return res.redirect(`/reservations/${roomId}/${reservationId}`);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getReservations,
  getCreateForm,
  postCreateReservation,
  getReservationDetails,
  postCancelReservation
};
