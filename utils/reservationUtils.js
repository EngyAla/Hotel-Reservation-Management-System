const { parseDate, getTodayDate, isDateInInterval, doIntervalsOverlap } = require('./dateUtils');

const ALLOWED_STATUSES = ['pending', 'cancelled', 'current', 'done', 'not available'];

const STATUS_LABELS = {
  'pending': 'Pending',
  'cancelled': 'Cancelled',
  'current': 'Current',
  'done': 'Done',
  'not available': 'Not Available'
};

const STATUS_BADGES = {
  'pending': 'badge-pending',
  'current': 'badge-current',
  'done': 'badge-done',
  'cancelled': 'badge-cancelled',
  'not available': 'badge-unavailable'
};

/**
 * Derives the active/computed status of a reservation based on today's date.
 * - 'cancelled' and 'not available' are explicitly preserved.
 * - Otherwise:
 *    - if checkout date has passed (end <= today) -> 'done'
 *    - if stay covers today (start <= today < end) -> 'current'
 *    - if stay is in the future (start > today) -> 'pending'
 *
 * @param {Object} reservation
 * @param {Date} [refDate]
 * @returns {string}
 */
function getComputedStatus(reservation, refDate = getTodayDate()) {
  if (!reservation) return 'pending';

  const rawStatus = (reservation.status || 'pending').toLowerCase().trim();
  if (rawStatus === 'cancelled' || rawStatus === 'not available') {
    return rawStatus;
  }

  const start = parseDate(reservation.start);
  const end = parseDate(reservation.end);
  const today = refDate || getTodayDate();

  if (!start || !end) return rawStatus;

  if (end.getTime() <= today.getTime()) {
    return 'done';
  } else if (start.getTime() <= today.getTime() && today.getTime() < end.getTime()) {
    return 'current';
  } else if (start.getTime() > today.getTime()) {
    return 'pending';
  }

  return rawStatus;
}

/**
 * Checks whether a reservation blocks availability.
 * Cancelled reservations never block.
 * Pending, current, not available, and non-cancelled historical reservations block their respective date intervals.
 *
 * @param {Object} reservation
 * @returns {boolean}
 */
function isReservationBlocking(reservation) {
  if (!reservation) return false;
  const status = (reservation.status || '').toLowerCase().trim();
  return status !== 'cancelled';
}

/**
 * Checks if a requested date interval conflicts with any blocking reservation in a room.
 *
 * @param {Array} reservations
 * @param {Date|string} requestedStart
 * @param {Date|string} requestedEnd
 * @param {string|null} excludeReservationId Subdocument ID to ignore if editing an existing reservation
 * @returns {Object|null} Conflicting reservation if found, otherwise null
 */
function findConflictingReservation(reservations, requestedStart, requestedEnd, excludeReservationId = null) {
  if (!Array.isArray(reservations)) return null;

  for (const res of reservations) {
    if (excludeReservationId && res._id && res._id.toString() === excludeReservationId.toString()) {
      continue;
    }

    if (!isReservationBlocking(res)) {
      continue;
    }

    if (doIntervalsOverlap(res.start, res.end, requestedStart, requestedEnd)) {
      return res;
    }
  }

  return null;
}

/**
 * Determines room status for a given reference date (defaults to today).
 *
 * @param {Object} room
 * @param {Date} [refDate]
 * @returns {{ status: string, currentReservation: Object|null }}
 */
function getRoomStatusToday(room, refDate = getTodayDate()) {
  const today = refDate || getTodayDate();
  const reservations = room.reservations || [];

  for (const res of reservations) {
    if (!isReservationBlocking(res)) continue;

    if (isDateInInterval(today, res.start, res.end)) {
      const computed = getComputedStatus(res, today);
      if (computed === 'not available') {
        return {
          status: 'Not Available',
          badgeClass: STATUS_BADGES['not available'],
          currentReservation: res
        };
      }
      return {
        status: 'Occupied',
        badgeClass: 'badge-occupied',
        currentReservation: res
      };
    }
  }

  return {
    status: 'Available',
    badgeClass: 'badge-available',
    currentReservation: null
  };
}

/**
 * Formats a payment amount with currency
 * @param {number} amount
 * @returns {string} e.g. "1,500 EGP"
 */
function formatCurrency(amount) {
  const val = Number(amount) || 0;
  return `${val.toLocaleString('en-US')} EGP`;
}

module.exports = {
  ALLOWED_STATUSES,
  STATUS_LABELS,
  STATUS_BADGES,
  getComputedStatus,
  isReservationBlocking,
  findConflictingReservation,
  getRoomStatusToday,
  formatCurrency
};
