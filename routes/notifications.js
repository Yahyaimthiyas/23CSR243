const express = require('express');
const { fetchNotifications, pickTopNotifications } = require('../services/notificationService');
const { errorLogger } = require('../logger');

const router = express.Router();

router.get('/priority', async (req, res) => {
  try {
    const topN = Number(req.query.topN || 10);
    if (topN < 1 || topN > 100) {
      return res.status(400).json({ error: 'topN must be between 1 and 100' });
    }

    const requestHeaders = { ...req.headers };
    const notifications = await fetchNotifications(requestHeaders);
    const topNotifications = pickTopNotifications(notifications, topN);

    return res.json({
      topN,
      returned: topNotifications.length,
      notifications: topNotifications,
    });
  } catch (error) {
    errorLogger(error, { route: '/notifications/priority', query: req.query });
    return res.status(500).json({ error: 'Failed to fetch priority notifications' });
  }
});

router.get('/raw', async (req, res) => {
  try {
    const requestHeaders = { ...req.headers };
    const notifications = await fetchNotifications(requestHeaders);
    return res.json({ count: notifications.length, notifications });
  } catch (error) {
    errorLogger(error, { route: '/notifications/raw' });
    return res.status(500).json({ error: 'Failed to fetch raw notifications' });
  }
});

module.exports = router;
