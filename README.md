# Hotel Reservation Management System (MVC)

A complete, beginner-friendly Hotel Reservation Management System built with **Node.js**, **Express.js**, **EJS**, and **MongoDB (Mongoose)** using the **MVC (Model-View-Controller)** architectural pattern.

The system is designed as an internal dashboard for hotel staff to manage 100 hotel rooms (numbered 101 to 200) and client reservations with strict double-booking prevention.

---

## Technology Stack

- **Runtime & Framework:** Node.js, Express.js
- **Database & ODM:** MongoDB, Mongoose
- **Templating Engine:** EJS with `express-ejs-layouts`
- **UI Framework:** Bootstrap 5, Bootstrap Icons, Custom CSS
- **Validation:** `express-validator` (server-side validation)
- **Session & Flash Messages:** `express-session`, `connect-flash`
- **Security:** `helmet` (configured for CDN compatibility)

---

## Project Structure

```text
hotel-reservation/
│
├── app.js                          # Express application entry point & setup
├── package.json                    # Project dependencies & npm scripts
├── .env                            # Environment variables (not committed)
├── .env.example                    # Example environment template
├── .gitignore                      # Git ignored files
│
├── config/
│   └── db.js                       # MongoDB connection & room auto-seeder (101-200)
│
├── models/
│   ├── Room.js                     # Room Mongoose schema (embedded reservations)
│   └── Reservation.js              # Embedded reservation schema
│
├── controllers/
│   ├── dashboardController.js      # Dashboard metrics & overview logic
│   ├── roomController.js           # Room listing, filtering & details
│   └── reservationController.js    # Reservation listing, booking form & cancellation
│
├── services/
│   ├── roomService.js              # Room business logic & metric calculations
│   └── reservationService.js       # Booking rules, OCC concurrency & overlap prevention
│
├── routes/
│   ├── dashboardRoutes.js          # Routes for / and /dashboard
│   ├── roomRoutes.js               # Routes for /rooms and /rooms/:id
│   └── reservationRoutes.js        # Routes for /reservations, /new, details, cancel
│
├── middleware/
│   ├── errorHandler.js             # Global 500 error handler (sanitized output)
│   └── notFound.js                 # 404 page handler
│
├── validators/
│   └── reservationValidator.js     # express-validator chain for reservation input
│
├── utils/
│   ├── dateUtils.js                # dd-MM-yyyy & yyyy-MM-dd parsing & overlap math
│   └── reservationUtils.js         # Dynamic status derivation & formatting helpers
│
├── views/
│   ├── layouts/
│   │   └── main.ejs                # Base HTML layout (head, navbar, body, footer)
│   ├── partials/
│   │   ├── sidebar.ejs             # Dark teal navigation sidebar
│   │   ├── navbar.ejs              # Top bar with page title & date
│   │   ├── footer.ejs              # Page footer
│   │   ├── flash-messages.ejs      # Toast/alert notifications
│   │   └── pagination.ejs          # Reusable pagination widget
│   ├── dashboard/
│   │   └── index.ejs               # 6 KPI cards, occupied rooms & recent bookings
│   ├── rooms/
│   │   ├── index.ejs               # Rooms table with search & status filters
│   │   └── details.ejs             # Room overview & full booking history
│   ├── reservations/
│   │   ├── index.ejs               # All reservations registry with multi-filter
│   │   ├── create.ejs              # Booking form with field-level errors & conflict alert
│   │   └── details.ejs             # Reservation details with safe cancellation
│   └── errors/
│       ├── 404.ejs                 # User-friendly 404 page
│       └── 500.ejs                 # Friendly server error page
│
├── public/
│   ├── css/
│   │   └── style.css               # Clean dashboard theme, badges & cards
│   └── js/
│       └── main.js                 # Mobile sidebar toggle & cancel confirm dialogs
│
└── test/
    ├── systemTest.js               # Verification script for business rules & concurrency
    └── httpTest.js                 # Integration test for HTTP routes & EJS rendering
```

---

## Getting Started

### 1. Prerequisites
- **Node.js**: v18+ (verified on v24.11.0)
- **MongoDB**: Community Server running locally on port 27017

### 2. Start MongoDB
On Windows, if MongoDB is installed as a Windows service:
```powershell
net start MongoDB
```
Or start mongod manually:
```powershell
mongod --dbpath <path-to-data-directory>
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Environment Configuration
Verify or create your `.env` file (based on `.env.example`):
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/hotel
SESSION_SECRET=hotel_reservation_super_secret_key_2026
NODE_ENV=development
```

### 5. Run the Application
For development with automatic reload:
```bash
npm run dev
```

For production start:
```bash
npm start
```

Open your browser to:
[http://localhost:3000](http://localhost:3000)

---

## Business Logic & Reservation Rules

### Date Interval Convention: `[check-in, check-out)`
- Check-in date is **inclusive** (guest occupies the room on this day).
- Check-out date is **exclusive** (guest departs, freeing the room for next guest).
- **Adjacent bookings are allowed**: If Guest A checks out on `15-10-2026`, Guest B can check in on `15-10-2026`.
- **Overlapping bookings are rejected**: If Guest A books `14-10-2026` to `17-10-2026`, a requested booking for `16-10-2026` to `18-10-2026` is blocked with HTTP 409.

### Reservation Statuses
- `pending`: Future reservation (`start > today`).
- `current`: Active stay covering today (`start <= today < end`).
- `done`: Historical completed reservation (`end <= today`).
- `cancelled`: Cancelled stay. Retained in history for audit, but no longer blocks room availability.
- `not available`: Administrative block for maintenance.

### Concurrency Protection
To prevent two employees from simultaneously booking the same room for overlapping dates, the system employs **Optimistic Concurrency Control (OCC)** using Mongoose document versioning (`__v`). If a concurrent modification occurs between the availability check and document write, the transaction safely detects the mismatch and rejects the conflict.

---

## Testing the System

Run the automated verification suite:
```bash
npm test
```
Or run the HTTP route integration test:
```bash
node test/httpTest.js
```
