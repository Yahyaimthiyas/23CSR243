const { fetchJson } = require('./apiClient');
const { errorLogger } = require('../logger');

const NOTIFICATIONS_URL = 'http://4.224.186.213/evaluation-service/notifications';

function typeWeight(type) {
  switch ((type || '').toLowerCase()) {
    case 'placement':
      return 5;
    case 'result':
      return 4;
    case 'event':
      return 3;
    default:
      return 1;
  }
}

function computeNotificationScore(notification) {
  const receivedAt = new Date(notification.Timestamp || notification.timestamp || notification.createdAt || null);
  const ageSeconds = Number.isNaN(receivedAt.getTime()) ? 0 : (Date.now() - receivedAt.getTime()) / 1000;
  const recencyScore = Math.max(0, 1_000_000 / (1 + ageSeconds));
  return typeWeight(notification.Type) * 1000 + recencyScore;
}

async function fetchNotifications(headers = {}) {
  const payload = await fetchJson(NOTIFICATIONS_URL, { operation: 'fetchNotifications', headers });
  if (!Array.isArray(payload.notifications)) {
    const error = new Error('Notifications API returned unexpected format');
    errorLogger(error, { payload });
    throw error;
  }

  return payload.notifications.map((notification) => ({
    id: notification.ID || notification.id,
    type: notification.Type || notification.type,
    message: notification.Message || notification.message,
    timestamp: notification.Timestamp || notification.timestamp,
  }));
}

function pickTopNotifications(notifications, topN = 10) {
  return notifications
    .map((notification) => ({
      ...notification,
      score: computeNotificationScore(notification),
    }))
    .sort((a, b) => b.score - a.score || new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, topN)
    .map(({ score, ...rest }) => rest);
}

module.exports = {
  fetchNotifications,
  pickTopNotifications,
};
