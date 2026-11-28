const { body } = require('express-validator');
const { parseDate } = require('../utils/dateUtils');

const validateReservation = [
  body('clientName')
    .trim()
    .notEmpty()
    .withMessage('Client name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Client name must be between 2 and 100 characters.'),

  body('roomId')
    .trim()
    .notEmpty()
    .withMessage('Please select a room.')
    .isMongoId()
    .withMessage('Invalid room selected.'),

  body('start')
    .trim()
    .notEmpty()
    .withMessage('Check-in date is required.')
    .custom((value) => {
      const parsed = parseDate(value);
      if (!parsed) {
        throw new Error('Please enter a valid check-in date.');
      }
      return true;
    }),

  body('end')
    .trim()
    .notEmpty()
    .withMessage('Check-out date is required.')
    .custom((value, { req }) => {
      const parsedEnd = parseDate(value);
      if (!parsedEnd) {
        throw new Error('Please enter a valid check-out date.');
      }

      const parsedStart = parseDate(req.body.start);
      if (parsedStart && parsedEnd.getTime() <= parsedStart.getTime()) {
        throw new Error('Check-out date must be after check-in date.');
      }
      return true;
    }),

  body('payment')
    .trim()
    .notEmpty()
    .withMessage('Payment amount is required.')
    .isFloat({ min: 0 })
    .withMessage('Payment must be a valid non-negative number.')
];

module.exports = {
  validateReservation
};
