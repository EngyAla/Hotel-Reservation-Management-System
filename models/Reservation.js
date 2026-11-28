const mongoose = require('mongoose');
const { ALLOWED_STATUSES } = require('../utils/reservationUtils');

const reservationSchema = new mongoose.Schema(
  {
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true
    },
    payment: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Payment cannot be negative']
    },
    start: {
      type: String,
      required: [true, 'Check-in date is required'],
      trim: true
    },
    end: {
      type: String,
      required: [true, 'Check-out date is required'],
      trim: true
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ALLOWED_STATUSES,
        message: '{VALUE} is not a valid reservation status'
      },
      default: 'pending',
      lowercase: true,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = reservationSchema;
