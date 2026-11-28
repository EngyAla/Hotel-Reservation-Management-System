const mongoose = require('mongoose');
const Room = require('../models/Room');
const {
  parseDate,
  formatToDDMMYYYY,
  getTodayDate,
  doIntervalsOverlap
} = require('../utils/dateUtils');
const {
  getComputedStatus,
  findConflictingReservation,
  isReservationBlocking,
  STATUS_BADGES
} = require('../utils/reservationUtils');

/**
 * Retrieves all reservations across all rooms with applied filters.
 *
 * @param {Object} filters
 * @param {string} [filters.search] Client name search
 * @param {string} [filters.roomNumber] Room number filter
 * @param {string} [filters.status] Status filter ('all', 'pending', 'current', 'done', 'cancelled', 'not available')
 * @param {string} [filters.fromDate] Filter start date
 * @param {string} [filters.toDate] Filter end date
 * @returns {Promise<Array>}
 */
async function getAllReservations({
  search = '',
  roomNumber = '',
  status = 'all',
  fromDate = '',
  toDate = ''
} = {}) {
  const rooms = await Room.find().lean();
  const today = getTodayDate();
  const allReservations = [];

  for (const room of rooms) {
    if (Array.isArray(room.reservations)) {
      for (const res of room.reservations) {
        const computed = getComputedStatus(res, today);
        allReservations.push({
          _id: res._id,
          clientName: res.clientName,
          payment: res.payment,
          start: res.start,
          end: res.end,
          rawStatus: res.status,
          computedStatus: computed,
          badgeClass: STATUS_BADGES[computed] || 'badge-pending',
          roomId: room._id,
          roomName: room.roomName,
          createdAt: res.createdAt
        });
      }
    }
  }

  // Filter in memory
  let filtered = allReservations;

  if (search && search.trim() !== '') {
    const term = search.trim().toLowerCase();
    filtered = filtered.filter((r) => r.clientName.toLowerCase().includes(term));
  }

  if (roomNumber && roomNumber.trim() !== '') {
    const term = roomNumber.trim().toLowerCase();
    filtered = filtered.filter((r) => r.roomName.toLowerCase() === term);
  }

  if (status && status !== 'all') {
    const targetStatus = status.toLowerCase().trim();
    filtered = filtered.filter((r) => r.computedStatus === targetStatus);
  }

  if (fromDate && fromDate.trim() !== '') {
    const parsedFrom = parseDate(fromDate);
    if (parsedFrom) {
      filtered = filtered.filter((r) => {
        const resStart = parseDate(r.start);
        return resStart && resStart.getTime() >= parsedFrom.getTime();
      });
    }
  }

  if (toDate && toDate.trim() !== '') {
    const parsedTo = parseDate(toDate);
    if (parsedTo) {
      filtered = filtered.filter((r) => {
        const resEnd = parseDate(r.end);
        return resEnd && resEnd.getTime() <= parsedTo.getTime();
      });
    }
  }

  // Sort descending by start date
  filtered.sort((a, b) => {
    const dateA = parseDate(a.start);
    const dateB = parseDate(b.start);
    if (!dateA || !dateB) return 0;
    return dateB.getTime() - dateA.getTime();
  });

  return filtered;
}

/**
 * Retrieves a single reservation by room ID and reservation ID.
 *
 * @param {string} roomId
 * @param {string} reservationId
 * @returns {Promise<Object|null>}
 */
async function getReservationById(roomId, reservationId) {
  if (
    !mongoose.Types.ObjectId.isValid(roomId) ||
    !mongoose.Types.ObjectId.isValid(reservationId)
  ) {
    return null;
  }

  const room = await Room.findById(roomId).lean();
  if (!room || !Array.isArray(room.reservations)) return null;

  const reservation = room.reservations.find(
    (r) => r._id.toString() === reservationId.toString()
  );

  if (!reservation) return null;

  const today = getTodayDate();
  const computed = getComputedStatus(reservation, today);

  return {
    ...reservation,
    computedStatus: computed,
    badgeClass: STATUS_BADGES[computed] || 'badge-pending',
    roomId: room._id,
    roomName: room.roomName
  };
}

/**
 * Creates a new reservation for a room with strict overlap prevention and optimistic concurrency control.
 *
 * @param {Object} data
 * @param {string} data.roomId
 * @param {string} data.clientName
 * @param {number} data.payment
 * @param {string} data.start Check-in date (yyyy-MM-dd or dd-MM-yyyy)
 * @param {string} data.end Check-out date (yyyy-MM-dd or dd-MM-yyyy)
 * @returns {Promise<{ room: Object, reservation: Object }>}
 */
async function createReservation({ roomId, clientName, payment, start, end }) {
  if (!mongoose.Types.ObjectId.isValid(roomId)) {
    const error = new Error('Invalid room ID provided.');
    error.status = 400;
    throw error;
  }

  const startDate = parseDate(start);
  const endDate = parseDate(end);

  if (!startDate || !endDate) {
    const error = new Error('Invalid start or end date.');
    error.status = 400;
    throw error;
  }

  if (endDate.getTime() <= startDate.getTime()) {
    const error = new Error('Check-out date must be after check-in date.');
    error.status = 400;
    throw error;
  }

  const formattedStart = formatToDDMMYYYY(startDate);
  const formattedEnd = formatToDDMMYYYY(endDate);

  const today = getTodayDate();

  // Determine initial status
  let initialStatus = 'pending';
  if (startDate.getTime() <= today.getTime() && today.getTime() < endDate.getTime()) {
    initialStatus = 'current';
  }

  const maxAttempts = 3;
  let attempt = 0;

  while (attempt < maxAttempts) {
    attempt++;

    // Fetch the latest room document with its version __v
    const room = await Room.findById(roomId);
    if (!room) {
      const error = new Error('Room not found.');
      error.status = 404;
      throw error;
    }

    // Availability Check: Look for any overlapping blocking reservation
    const conflict = findConflictingReservation(room.reservations, startDate, endDate);
    if (conflict) {
      const error = new Error(
        `Room ${room.roomName} is already booked from ${conflict.start} to ${conflict.end} by ${conflict.clientName}. Overlapping bookings are not allowed.`
      );
      error.status = 409;
      error.conflict = conflict;
      throw error;
    }

    // Prepare reservation subdocument
    const newReservation = {
      _id: new mongoose.Types.ObjectId(),
      clientName: clientName.trim(),
      payment: Number(payment),
      start: formattedStart,
      end: formattedEnd,
      status: initialStatus
    };

    // Atomic conditional update using optimistic version check (__v)
    const currentVersion = room.__v;
    const updatedRoom = await Room.findOneAndUpdate(
      { _id: roomId, __v: currentVersion },
      {
        $push: { reservations: newReservation },
        $inc: { __v: 1 }
      },
      { new: true, runValidators: true }
    );

    if (updatedRoom) {
      // Successfully saved atomically without concurrent collision
      return {
        room: updatedRoom,
        reservation: newReservation
      };
    }

    // If updatedRoom is null, another employee modified this room concurrently.
    // Loop will re-fetch the room and re-evaluate availability on the next attempt.
  }

  const conflictError = new Error(
    'The room status was updated concurrently by another request. Please review availability and try again.'
  );
  conflictError.status = 409;
  throw conflictError;
}

/**
 * Cancels a reservation by updating its status to 'cancelled'.
 *
 * @param {string} roomId
 * @param {string} reservationId
 * @returns {Promise<Object>}
 */
async function cancelReservation(roomId, reservationId) {
  if (
    !mongoose.Types.ObjectId.isValid(roomId) ||
    !mongoose.Types.ObjectId.isValid(reservationId)
  ) {
    const error = new Error('Invalid Room or Reservation ID.');
    error.status = 400;
    throw error;
  }

  const room = await Room.findById(roomId);
  if (!room) {
    const error = new Error('Room not found.');
    error.status = 404;
    throw error;
  }

  const reservation = room.reservations.id(reservationId);
  if (!reservation) {
    const error = new Error('Reservation not found.');
    error.status = 404;
    throw error;
  }

  const today = getTodayDate();
  const currentComputed = getComputedStatus(reservation, today);

  if (reservation.status === 'cancelled') {
    const error = new Error('This reservation is already cancelled.');
    error.status = 400;
    throw error;
  }

  if (currentComputed === 'done') {
    const error = new Error('Completed (past) reservations cannot be cancelled.');
    error.status = 400;
    throw error;
  }

  reservation.status = 'cancelled';
  await room.save();

  return reservation;
}

module.exports = {
  getAllReservations,
  getReservationById,
  createReservation,
  cancelReservation
};
