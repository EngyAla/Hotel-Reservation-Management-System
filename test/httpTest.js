const http = require('http');
const querystring = require('querystring');
const { app, startServer } = require('../app');
const mongoose = require('mongoose');
const Room = require('../models/Room');

async function testHttpEndpoints() {
  console.log('--- TESTING HTTP ROUTES & RENDERING ---');

  const server = await startServer();
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;

  function makeRequest(path, options = {}) {
    return new Promise((resolve, reject) => {
      const url = `${baseUrl}${path}`;
      const req = http.request(url, options, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: data }));
      });
      req.on('error', reject);
      if (options.body) {
        req.write(options.body);
      }
      req.end();
    });
  }

  try {
    // 1. GET / and GET /dashboard
    const resDashboard = await makeRequest('/');
    console.log(`GET / : Status ${resDashboard.statusCode}`);
    if (resDashboard.statusCode !== 200 || !resDashboard.body.includes('Operational Dashboard')) {
      throw new Error('GET / failed to render dashboard view!');
    }

    // 2. GET /rooms
    const resRooms = await makeRequest('/rooms');
    console.log(`GET /rooms : Status ${resRooms.statusCode}`);
    if (resRooms.statusCode !== 200 || !resRooms.body.includes('Room Directory')) {
      throw new Error('GET /rooms failed to render rooms view!');
    }

    // 3. GET /rooms/:id
    const room102 = await Room.findOne({ roomName: '102' });
    const resRoomDetails = await makeRequest(`/rooms/${room102._id}`);
    console.log(`GET /rooms/:id : Status ${resRoomDetails.statusCode}`);
    if (resRoomDetails.statusCode !== 200 || !resRoomDetails.body.includes(`Room ${room102.roomName}`)) {
      throw new Error('GET /rooms/:id failed to render room details view!');
    }

    // 4. GET /reservations
    const resReservations = await makeRequest('/reservations');
    console.log(`GET /reservations : Status ${resReservations.statusCode}`);
    if (resReservations.statusCode !== 200 || !resReservations.body.includes('Reservation Registry')) {
      throw new Error('GET /reservations failed to render reservations view!');
    }

    // 5. GET /reservations/new
    const resNew = await makeRequest('/reservations/new');
    console.log(`GET /reservations/new : Status ${resNew.statusCode}`);
    if (resNew.statusCode !== 200 || !resNew.body.includes('Create New Reservation')) {
      throw new Error('GET /reservations/new failed to render create form!');
    }

    // 6. POST /reservations (Valid Booking for Room 102)
    console.log('\n--- TESTING HTTP FORM POST (VALID BOOKING) ---');
    const validFormData = querystring.stringify({
      roomId: room102._id.toString(),
      clientName: 'Sarah Ahmed',
      payment: '2200',
      start: '2026-11-01',
      end: '2026-11-05'
    });

    const resPost = await makeRequest('/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(validFormData)
      },
      body: validFormData
    });

    console.log(`POST /reservations : Status ${resPost.statusCode} (Redirect: ${resPost.headers.location})`);
    if (resPost.statusCode !== 302 || !resPost.headers.location.startsWith('/reservations/')) {
      throw new Error('POST /reservations should redirect to reservation details upon success!');
    }

    // Follow redirect to reservation details
    const resDetails = await makeRequest(resPost.headers.location);
    console.log(`GET ${resPost.headers.location} : Status ${resDetails.statusCode}`);
    if (resDetails.statusCode !== 200 || !resDetails.body.includes('Sarah Ahmed')) {
      throw new Error('Failed to view created reservation details page!');
    }

    // 7. POST /reservations (Overlapping Double Booking Attempt)
    console.log('\n--- TESTING HTTP FORM POST (CONFLICT REJECTION) ---');
    const conflictFormData = querystring.stringify({
      roomId: room102._id.toString(),
      clientName: 'Conflicting Requester',
      payment: '1800',
      start: '2026-11-03',
      end: '2026-11-07'
    });

    const resConflict = await makeRequest('/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(conflictFormData)
      },
      body: conflictFormData
    });

    console.log(`POST /reservations (conflict) : Status ${resConflict.statusCode}`);
    if (resConflict.statusCode !== 409 || !resConflict.body.includes('Double-Booking Conflict Detected')) {
      throw new Error('Overlapping booking should return 409 conflict and display error alert!');
    }
    console.log('[PASS] HTTP Double booking conflict rendered friendly error with 409 status.');

    // 8. POST /reservations (Invalid Dates: checkout before checkin)
    console.log('\n--- TESTING HTTP FORM POST (VALIDATION ERROR) ---');
    const invalidDateData = querystring.stringify({
      roomId: room102._id.toString(),
      clientName: 'Invalid Date Client',
      payment: '1500',
      start: '2026-11-10',
      end: '2026-11-08'
    });

    const resValidation = await makeRequest('/reservations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(invalidDateData)
      },
      body: invalidDateData
    });

    console.log(`POST /reservations (invalid dates) : Status ${resValidation.statusCode}`);
    if (resValidation.statusCode !== 400 || !resValidation.body.includes('Check-out date must be after check-in date')) {
      throw new Error('Form should return 400 with invalid date range message!');
    }
    console.log('[PASS] HTTP validation error handled properly with 400 status.');

    // 9. Cancellation via HTTP POST
    console.log('\n--- TESTING HTTP CANCELLATION ---');
    const createdReservationId = resPost.headers.location.split('/').pop();
    const cancelRes = await makeRequest(`/reservations/${room102._id}/${createdReservationId}/cancel`, {
      method: 'POST'
    });
    console.log(`POST /reservations/:roomId/:id/cancel : Status ${cancelRes.statusCode} (Redirect: ${cancelRes.headers.location})`);
    if (cancelRes.statusCode !== 302) {
      throw new Error('Cancellation POST should redirect to details page!');
    }

    const resAfterCancel = await makeRequest(cancelRes.headers.location);
    if (!resAfterCancel.body.includes('cancelled')) {
      throw new Error('Reservation details page should show status cancelled after cancellation!');
    }
    console.log('[PASS] HTTP Cancellation updated reservation status to cancelled.');

    // 10. 404 handler
    const res404 = await makeRequest('/random-non-existent-page');
    console.log(`GET /random-non-existent-page : Status ${res404.statusCode}`);
    if (res404.statusCode !== 404 || !res404.body.includes('404')) {
      throw new Error('404 route failed!');
    }

    console.log('\n=== ALL HTTP ROUTE & INTEGRATION TESTS PASSED ===');
  } catch (err) {
    console.error('HTTP Test Error:', err);
    process.exit(1);
  } finally {
    server.close();
    await mongoose.disconnect();
    console.log('HTTP Test Server closed.');
    process.exit(0);
  }
}

testHttpEndpoints();
