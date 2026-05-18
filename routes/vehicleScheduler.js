const express = require('express');
const { fetchDepotBudget, fetchVehicleTasks, selectTasks } = require('../services/vehicleService');
const { errorLogger } = require('../logger');

const router = express.Router();

router.get('/plan', async (req, res) => {
  try {
    const depotId = req.query.depotId;
    if (!depotId) {
      return res.status(400).json({ error: 'depotId query parameter is required' });
    }

    const requestHeaders = { ...req.headers };
    const budget = await fetchDepotBudget(depotId, requestHeaders);
    const tasks = await fetchVehicleTasks(requestHeaders);
    const { selected, totalImpact, totalDuration } = selectTasks(tasks, budget);

    return res.json({
      depotId: Number(depotId),
      budget,
      selectedTasks: selected.map((task) => ({ taskId: task.taskId, duration: task.duration, impact: task.impact })),
      totalImpact,
      totalDuration,
      budgetRemaining: Math.max(0, budget - totalDuration),
    });
  } catch (error) {
    errorLogger(error, { route: '/vehicle-scheduler/plan', query: req.query });
    return res.status(500).json({ error: 'Failed to compute schedule' });
  }
});

module.exports = router;
