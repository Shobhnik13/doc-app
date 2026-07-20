import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as bookingController from '../controllers/bookingController.js';

const router = Router();

router.post('/', asyncHandler(bookingController.createBooking));
router.get('/:requestId', asyncHandler(bookingController.getBooking));

export default router;
