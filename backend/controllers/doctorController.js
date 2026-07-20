import { REGIONS } from '../config.js';
import * as doctorService from '../services/doctorService.js';

// GET /doctors?region=del → roster with live statuses
export async function listDoctors(req, res) {
  const { region } = req.query;
  if (region && !REGIONS.includes(region)) {
    return res.status(400).json({ error: `region must be one of: ${REGIONS.join(', ')}` });
  }
  res.json(await doctorService.listDoctors(region));
}

// PATCH /doctors/:id/status { status: "available" | "busy" }
export async function updateDoctorStatus(req, res) {
  const doctorId = Number(req.params.id);
  if (!Number.isInteger(doctorId)) {
    return res.status(400).json({ error: 'doctor id must be an integer' });
  }

  const { status } = req.body ?? {};
  if (!['available', 'busy'].includes(status)) {
    return res.status(400).json({ error: 'status must be "available" or "busy"' });
  }

  const result = await doctorService.setDoctorStatus(doctorId, status);
  if (!result) return res.status(404).json({ error: 'doctor not found' });
  res.json(result);
}
