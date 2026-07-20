import express from 'express';
import { PORT } from './config.js';
import bookingRoutes from './routes/bookingRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import { warmRedis } from './bootstrap/warmRedis.js';
import { startRedisSyncJob } from './jobs/redisSyncJob.js';

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/bookings', bookingRoutes);
app.use('/doctors', doctorRoutes);

app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'internal server error' });
});

await warmRedis();
startRedisSyncJob();

app.listen(PORT, () => {
  console.log(`doctor-booking listening on :${PORT}`);
});
