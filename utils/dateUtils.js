/**
 * Utility functions for date manipulation and validation
 * Supports existing 'dd-MM-yyyy' MongoDB date format and HTML5 'yyyy-MM-dd' form input format.
 */

/**
 * Normalizes a date to midnight (00:00:00.000)
 * @param {Date} date
 * @returns {Date}
 */
function normalizeToMidnight(date) {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
}

/**
 * Parses a date string in 'dd-MM-yyyy' or 'yyyy-MM-dd' format into a normalized Date object at midnight.
 * @param {string|Date} input
 * @returns {Date|null} Valid Date or null if invalid
 */
function parseDate(input) {
  if (!input) return null;
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : normalizeToMidnight(input);
  }

  if (typeof input !== 'string') return null;
  const trimmed = input.trim();

  // Pattern: dd-MM-yyyy (e.g., 14-10-2026)
  const dmyMatch = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1; // 0-based
    const year = parseInt(dmyMatch[3], 10);

    const date = new Date(year, month, day, 0, 0, 0, 0);
    // Validate exact date to avoid rollover (e.g., 31-02-2026)
    if (
      date.getFullYear() === year &&
      date.getMonth() === month &&
      date.getDate() === day
    ) {
      return date;
    }
    return null;
  }

  // Pattern: yyyy-MM-dd (HTML input format e.g., 2026-10-14)
  const ymdMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);

    const date = new Date(year, month, day, 0, 0, 0, 0);
    if (
      date.getFullYear() === year &&
      date.getMonth() === month &&
      date.getDate() === day
    ) {
      return date;
    }
    return null;
  }

  return null;
}

/**
 * Formats a Date object or valid date string into 'dd-MM-yyyy' format.
 * @param {Date|string} input
 * @returns {string} e.g. "14-10-2026"
 */
function formatToDDMMYYYY(input) {
  const d = parseDate(input);
  if (!d) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Formats a Date object or valid date string into 'yyyy-MM-dd' (standard HTML date input format).
 * @param {Date|string} input
 * @returns {string} e.g. "2026-10-14"
 */
function formatToYYYYMMDD(input) {
  const d = parseDate(input);
  if (!d) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's date normalized to 00:00:00.000 local time.
 * @returns {Date}
 */
function getTodayDate() {
  return normalizeToMidnight(new Date());
}

/**
 * Checks if two dates represent the exact same calendar day.
 * @param {Date|string} date1
 * @param {Date|string} date2
 * @returns {boolean}
 */
function isSameDay(date1, date2) {
  const d1 = parseDate(date1);
  const d2 = parseDate(date2);
  if (!d1 || !d2) return false;
  return d1.getTime() === d2.getTime();
}

/**
 * Checks if interval [start1, end1) overlaps with interval [start2, end2).
 * Hotel convention: check-in day is included, check-out day is excluded.
 * Overlap formula: start1 < end2 && end1 > start2
 * @param {Date|string} start1
 * @param {Date|string} end1
 * @param {Date|string} start2
 * @param {Date|string} end2
 * @returns {boolean}
 */
function doIntervalsOverlap(start1, end1, start2, end2) {
  const s1 = parseDate(start1);
  const e1 = parseDate(end1);
  const s2 = parseDate(start2);
  const e2 = parseDate(end2);

  if (!s1 || !e1 || !s2 || !e2) return false;
  return s1.getTime() < e2.getTime() && e1.getTime() > s2.getTime();
}

/**
 * Checks if a specific date falls within the interval [start, end)
 * @param {Date|string} targetDate
 * @param {Date|string} start
 * @param {Date|string} end
 * @returns {boolean}
 */
function isDateInInterval(targetDate, start, end) {
  const target = parseDate(targetDate);
  const s = parseDate(start);
  const e = parseDate(end);
  if (!target || !s || !e) return false;
  return target.getTime() >= s.getTime() && target.getTime() < e.getTime();
}

module.exports = {
  parseDate,
  formatToDDMMYYYY,
  formatToYYYYMMDD,
  getTodayDate,
  isSameDay,
  doIntervalsOverlap,
  isDateInInterval,
  normalizeToMidnight
};
