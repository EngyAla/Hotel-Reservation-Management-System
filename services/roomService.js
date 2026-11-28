const mongoose = require('mongoose');
const Room = require('../models/Room');
const {
  parseDate,
  getTodayDate,
  isSameDay,
  isDateInInterval,
  formatToYYYYMMDD,
  formatToDDMMYYYY
} = require('../utils/dateUtils');
const {
  getComputedStatus,
  getRoomStatusToday,
  isReservationBlocking,
  STATUS_BADGES
} = require('../utils/reservationUtils');

/**
 * Retrieves all rooms with computed today's status and optional search/filter.
 * @param {Object} queryOptions
 * @param {string} [queryOptions.search]
 * @param {string} [queryOptions.statusFilter] 'all' | 'available' | 'occupied'
 * @returns {Promise<Array>}
 */
async function getAllRooms({ search = '', statusFilter = 'all' } = {}) {
  const rooms = await Room.find().lean();

  // Natural numeric sort by room number
  rooms.sort((a, b) => (parseInt(a.roomName, 10) || 0) - (parseInt(b.roomName, 10) || 0));

  const today = getTodayDate();

  // Annotate each room with current status
  const enrichedRooms = rooms.map((room) => {
    const statusInfo = getRoomStatusToday(room, today);
    return {
      ...room,
      todayStatus: statusInfo.status,
      badgeClass: statusInfo.badgeClass,
      currentReservation: statusInfo.currentReservation
    };
  });

  // Apply filters in memory
  let filtered = enrichedRooms;

  if (search && search.trim() !== '') {
    const term = search.trim().toLowerCase();
    filtered = filtered.filter((r) => r.roomName.toLowerCase().includes(term));
  }

  if (statusFilter && statusFilter !== 'all') {
    if (statusFilter === 'available') {
      filtered = filtered.filter((r) => r.todayStatus === 'Available');
    } else if (statusFilter === 'occupied') {
      filtered = filtered.filter((r) => r.todayStatus === 'Occupied');
    }
  }

  return filtered;
}

/**
 * Retrieves a single room by ID with formatted reservations history and current status.
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
async function getRoomById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  const room = await Room.findById(id).lean();
  if (!room) return null;

  const today = getTodayDate();
  const statusInfo = getRoomStatusToday(room, today);

  // Compute status for each reservation and sort newest first
  const reservations = (room.reservations || []).map((res) => {
    const computed = getComputedStatus(res, today);
    return {
      ...res,
      computedStatus: computed,
      badgeClass: STATUS_BADGES[computed] || 'badge-pending'
    };
  });

  reservations.sort((a, b) => {
    const dateA = parseDate(a.start);
    const dateB = parseDate(b.start);
    if (!dateA || !dateB) return 0;
    return dateB.getTime() - dateA.getTime();
  });

  return {
    ...room,
    todayStatus: statusInfo.status,
    badgeClass: statusInfo.badgeClass,
    currentReservation: statusInfo.currentReservation,
    reservations
  };
}

/**
 * Calculates dashboard statistics from MongoDB rooms data.
 * @returns {Promise<Object>}
 */
async function getDashboardStats() {
  const rooms = await Room.find().lean();
  const today = getTodayDate();

  const totalRooms = rooms.length;
  let occupiedRoomsToday = 0;
  let availableRoomsToday = 0;
  let pendingReservationsCount = 0;
  let todayCheckInsCount = 0;
  let todayCheckOutsCount = 0;

  const occupiedRoomsList = [];
  const allReservations = [];

  for (const room of rooms) {
    const statusInfo = getRoomStatusToday(room, today);
    if (statusInfo.status === 'Occupied') {
      occupiedRoomsToday++;
      occupiedRoomsList.push({
        roomId: room._id,
        roomName: room.roomName,
        reservation: statusInfo.currentReservation
      });
    } else if (statusInfo.status === 'Available') {
      availableRoomsToday++;
    }

    if (Array.isArray(room.reservations)) {
      for (const res of room.reservations) {
        const computed = getComputedStatus(res, today);

        if (computed === 'pending') {
          pendingReservationsCount++;
        }

        // Today's check-ins and check-outs (excluding cancelled)
        if (isReservationBlocking(res)) {
          if (isSameDay(res.start, today)) {
            todayCheckInsCount++;
          }
          if (isSameDay(res.end, today)) {
            todayCheckOutsCount++;
          }
        }

        allReservations.push({
          ...res,
          roomId: room._id,
          roomName: room.roomName,
          computedStatus: computed,
          badgeClass: STATUS_BADGES[computed] || 'badge-pending'
        });
      }
    }
  }

  // Sort all reservations by start date (newest/future first)
  allReservations.sort((a, b) => {
    const dateA = parseDate(a.start);
    const dateB = parseDate(b.start);
    if (!dateA || !dateB) return 0;
    return dateB.getTime() - dateA.getTime();
  });

  const recentReservations = allReservations.slice(0, 8);

  return {
    totalRooms,
    availableRoomsToday,
    occupiedRoomsToday,
    pendingReservationsCount,
    todayCheckInsCount,
    todayCheckOutsCount,
    occupiedRoomsList,
    recentReservations
  };
}

module.exports = {
  getAllRooms,
  getRoomById,
  getDashboardStats
};
