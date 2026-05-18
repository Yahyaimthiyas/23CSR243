require('dotenv').config();
const express = require('express');
const { requestLogger, errorLogger, infoLogger } = require('./logger');
const vehicleSchedulerRouter = require('./routes/vehicleScheduler');
const notificationRouter = require('./routes/notifications');
const healthRouter = require('./routes/health');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());
app.use(requestLogger);
app.use('/health', healthRouter);
app.use('/vehicle-scheduler', vehicleSchedulerRouter);
app.use('/notifications', notificationRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  errorLogger(err, { path: req.path, method: req.method });
  res.status(500).json({ error: 'Unexpected server error' });
  next(err);
});

app.listen(PORT, () => {
  infoLogger({ message: 'Server started', port: PORT });
});
