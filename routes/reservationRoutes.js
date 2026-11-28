const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const { validateReservation } = require('../validators/reservationValidator');

router.get('/', reservationController.getReservations);
router.get('/new', reservationController.getCreateForm);
router.post('/', validateReservation, reservationController.postCreateReservation);
router.get('/:roomId/:reservationId', reservationController.getReservationDetails);
router.post('/:roomId/:reservationId/cancel', reservationController.postCancelReservation);

module.exports = router;
