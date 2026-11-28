const mongoose = require('mongoose');
const Room = require('../models/Room');

/**
 * Initializes hotel rooms 101 through 200 if the rooms collection is empty.
 * If rooms already exist, leaves existing documents and reservations intact.
 */
async function initializeRooms() {
  try {
    const count = await Room.countDocuments();
    if (count === 0) {
      console.log('No rooms found in database. Initializing 100 rooms (101 - 200)...');
      const roomsToInsert = [];
      for (let i = 101; i <= 200; i++) {
        roomsToInsert.push({
          roomName: i.toString(),
          reservations: []
        });
      }
      await Room.insertMany(roomsToInsert);
      console.log('Successfully initialized rooms 101 through 200.');
    } else {
      console.log(`Database already contains ${count} room(s). Skipping initialization.`);
    }
  } catch (error) {
    console.error('Error during room initialization:', error.message);
    throw error;
  }
}

/**
 * Connects to MongoDB and performs initialization check
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/hotel';
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    console.log(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);

    // Run room initialization
    await initializeRooms();
    return conn;
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    throw error;
  }
}

module.exports = {
  connectDB,
  initializeRooms
};
