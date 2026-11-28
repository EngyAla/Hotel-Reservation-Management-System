require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Room = require('../models/Room');
const { parseDate, doIntervalsOverlap } = require('../utils/dateUtils');
const reservationService = require('../services/reservationService');
const roomService = require('../services/roomService');

async function runTests() {
  console.log('--- STARTING HOTEL SYSTEM VERIFICATION ---');

  try {
    // 1. Database connection & Room Initialization
    await connectDB();
    const count = await Room.countDocuments();
    console.log(`[PASS] Room count in DB: ${count} (Expected: at least 100)`);
    if (count < 100) {
      throw new Error(`Expected at least 100 rooms, found ${count}`);
    }

    // 2. Test Room 101 retrieval
    const room101 = await Room.findOne({ roomName: '101' });
    if (!room101) throw new Error('Room 101 not found');
    console.log(`[PASS] Found Room 101 with ID: ${room101._id}`);

    // Clear reservations on Room 101 for clean test
    await Room.updateOne({ _id: room101._id }, { $set: { reservations: [], __v: 0 } });

    // 3. Date Interval Overlap Utility Verification
    console.log('\n--- VERIFYING OVERLAP ALGORITHM ---');
    // Allowed: Oct 14-15 and Oct 15-17 (adjacent dates)
    const adjacentOverlap = doIntervalsOverlap('14-10-2026', '15-10-2026', '15-10-2026', '17-10-2026');
    console.log(`Adjacent dates (14-15 & 15-17) overlap: ${adjacentOverlap} (Expected: false)`);
    if (adjacentOverlap !== false) throw new Error('Adjacent dates incorrectly flagged as overlapping!');

    // Not allowed: Oct 14-17 and Oct 16-18 (overlapping dates)
    const realOverlap = doIntervalsOverlap('14-10-2026', '17-10-2026', '16-10-2026', '18-10-2026');
    console.log(`Overlapping dates (14-17 & 16-18) overlap: ${realOverlap} (Expected: true)`);
    if (realOverlap !== true) throw new Error('Overlapping dates were not detected!');

    // 4. Test Create First Reservation
    console.log('\n--- TESTING RESERVATION CREATION ---');
    const res1 = await reservationService.createReservation({
      roomId: room101._id.toString(),
      clientName: 'Emad',
      payment: 1500,
      start: '14-10-2026',
      end: '15-10-2026'
    });
    console.log(`[PASS] Created reservation 1: Client ${res1.reservation.clientName}, dates: ${res1.reservation.start} -> ${res1.reservation.end}, status: ${res1.reservation.status}`);

    // 5. Test Adjacent Reservation (Allowed: check-in on previous check-out)
    const res2 = await reservationService.createReservation({
      roomId: room101._id.toString(),
      clientName: 'Waleed',
      payment: 2500,
      start: '15-10-2026',
      end: '17-10-2026'
    });
    console.log(`[PASS] Created adjacent reservation 2: Client ${res2.reservation.clientName}, dates: ${res2.reservation.start} -> ${res2.reservation.end}`);

    // 6. Test Double Booking Conflict (Overlapping reservation: Oct 14-16)
    console.log('\n--- TESTING DOUBLE BOOKING REJECTION ---');
    let conflictBlocked = false;
    try {
      await reservationService.createReservation({
        roomId: room101._id.toString(),
        clientName: 'Conflicting Guest',
        payment: 3000,
        start: '14-10-2026',
        end: '16-10-2026'
      });
    } catch (err) {
      if (err.status === 409 || err.message.includes('already booked')) {
        conflictBlocked = true;
        console.log(`[PASS] Overlapping reservation successfully rejected: "${err.message}"`);
      } else {
        throw err;
      }
    }
    if (!conflictBlocked) {
      throw new Error('Double booking was NOT rejected!');
    }

    // 7. Test Concurrency Safety: Parallel Booking Race Condition
    console.log('\n--- TESTING CONCURRENCY / RACE CONDITION PREVENTION ---');
    const promises = [
      reservationService.createReservation({
        roomId: room101._id.toString(),
        clientName: 'Racer A',
        payment: 1000,
        start: '28-10-2026',
        end: '30-10-2026'
      }),
      reservationService.createReservation({
        roomId: room101._id.toString(),
        clientName: 'Racer B',
        payment: 1000,
        start: '29-10-2026',
        end: '31-10-2026'
      })
    ];

    const results = await Promise.allSettled(promises);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    console.log(`Race condition results: ${fulfilled.length} fulfilled, ${rejected.length} rejected.`);
    if (fulfilled.length === 1 && rejected.length === 1) {
      console.log(`[PASS] Concurrency protected! One booking succeeded and conflicting booking was rejected.`);
    } else {
      throw new Error(`Expected exactly 1 fulfilled and 1 rejected, got ${fulfilled.length} and ${rejected.length}`);
    }

    // 8. Test Cancellation and Availability Release
    console.log('\n--- TESTING CANCELLATION ---');
    const roomWithRes = await Room.findById(room101._id);
    const racerRes = roomWithRes.reservations.find(r => r.clientName.startsWith('Racer'));
    if (racerRes) {
      await reservationService.cancelReservation(room101._id.toString(), racerRes._id.toString());
      console.log(`[PASS] Cancelled reservation for ${racerRes.clientName}.`);

      // Now verify that the previously blocked interval can be booked!
      const replacement = await reservationService.createReservation({
        roomId: room101._id.toString(),
        clientName: 'New Guest After Cancellation',
        payment: 1200,
        start: '28-10-2026',
        end: '30-10-2026'
      });
      console.log(`[PASS] Successfully booked dates previously held by cancelled reservation: Client ${replacement.reservation.clientName}`);
    }

    // 9. Test Dashboard Statistics
    console.log('\n--- TESTING DASHBOARD STATISTICS ---');
    const stats = await roomService.getDashboardStats();
    console.log(`Total Rooms: ${stats.totalRooms}`);
    console.log(`Available Rooms Today: ${stats.availableRoomsToday}`);
    console.log(`Occupied Rooms Today: ${stats.occupiedRoomsToday}`);
    console.log(`Pending Reservations: ${stats.pendingReservationsCount}`);
    console.log(`Today Check-ins: ${stats.todayCheckInsCount}`);
    console.log(`Today Check-outs: ${stats.todayCheckOutsCount}`);
    console.log('[PASS] Dashboard statistics calculated successfully from live data.');

    console.log('\n=== ALL SYSTEM TESTS PASSED SUCCESSFULLY ===');
  } catch (error) {
    console.error('\n[FAIL] Test encountered error:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB disconnected.');
  }
}

runTests();
