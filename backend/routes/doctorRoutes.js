import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as doctorController from '../controllers/doctorController.js';

const router = Router();

router.get('/', asyncHandler(doctorController.listDoctors));
router.patch('/:id/status', asyncHandler(doctorController.updateDoctorStatus));

export default router;
