const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, 'logs');
const logFile = path.join(logsDir, 'backend.log');
const LOGGING_SERVER_URL = process.env.LOGGING_SERVER_URL || '';

if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

function writeLocalLog(entry) {
  const record = {
    timestamp: new Date().toISOString(),
    ...entry,
  };
  fs.appendFileSync(logFile, `${JSON.stringify(record)}\n`, 'utf8');
}

async function sendRemoteLog(entry) {
  if (!LOGGING_SERVER_URL) {
    return;
  }

  try {
    await fetch(LOGGING_SERVER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
  } catch (error) {
    writeLocalLog({
      stack: error.stack || '',
      level: 'warn',
      package: 'logger',
      message: `Failed to send remote log: ${error.message}`,
      context: { url: LOGGING_SERVER_URL },
    });
  }
}

function Log(stack, level, pkg, message) {
  const entry = {
    stack: stack || '',
    level: level || 'info',
    package: pkg || 'unknown',
    message: message || '',
  };

  writeLocalLog(entry);
  sendRemoteLog(entry);
}

function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const msg = `Request ${req.method} ${req.originalUrl} ${res.statusCode} | Duration: ${durationMs.toFixed(2)}ms`;
    Log('', 'info', 'request', msg);
  });
  next();
}

function apiLogger(name, data) {
  const msg = `Remote API call ${name} | Context: ${JSON.stringify(data)}`;
  Log('', 'info', 'api', msg);
}

function errorLogger(error, context = {}) {
  const msg = `${error.message || String(error)} | Context: ${JSON.stringify(context)}`;
  Log(error.stack || '', 'error', 'error', msg);
}

function infoLogger(data = {}) {
  const msg = `${data.message || 'info'} | Context: ${JSON.stringify(data)}`;
  Log('', 'info', 'info', msg);
}

module.exports = {
  Log,
  requestLogger,
  apiLogger,
  errorLogger,
  infoLogger,
};
