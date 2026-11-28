const mongoose = require('mongoose');
const reservationSchema = require('./Reservation');

const roomSchema = new mongoose.Schema(
  {
    roomName: {
      type: String,
      required: [true, 'Room name is required'],
      unique: true,
      trim: true
    },
    reservations: {
      type: [reservationSchema],
      default: []
    }
  },
  {
    timestamps: true,
    collection: 'rooms',
    versionKey: '__v'
  }
);

// Virtual for room number as integer for natural sorting
roomSchema.virtual('roomNumber').get(function () {
  return parseInt(this.roomName, 10) || 0;
});

const Room = mongoose.model('Room', roomSchema);

module.exports = Room;
