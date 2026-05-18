const { fetchJson } = require('./apiClient');
const { errorLogger } = require('../logger');

const DEPOT_URL = 'http://4.224.186.213/evaluation-service/depots';
const VEHICLES_URL = 'http://4.224.186.213/evaluation-service/vehicles';

async function fetchDepotBudget(depotId, headers = {}) {
  const payload = await fetchJson(DEPOT_URL, { operation: 'fetchDepotBudget', depotId, headers });
  if (!Array.isArray(payload.depots)) {
    const error = new Error('Depot API returned unexpected format');
    errorLogger(error, { depotId, payload });
    throw error;
  }

  const depot = payload.depots.find((item) => Number(item.ID) === Number(depotId));
  if (!depot) {
    const error = new Error(`Depot not found: ${depotId}`);
    errorLogger(error, { depotId, depotsFound: payload.depots });
    throw error;
  }

  return Number(depot.MechanicHours);
}

async function fetchVehicleTasks(headers = {}) {
  const payload = await fetchJson(VEHICLES_URL, { operation: 'fetchVehicleTasks', headers });

  if (!Array.isArray(payload.vehicles)) {
    const error = new Error('Vehicles API returned unexpected format');
    errorLogger(error, { payload });
    throw error;
  }

  return payload.vehicles.map((vehicle) => ({
    taskId: vehicle.TaskID || vehicle.ID,
    duration: Number(vehicle.Duration || vehicle.duration || 0),
    impact: Number(vehicle.Impact || vehicle.impact || 0),
  }));
}

function selectTasks(tasks, budget) {
  const usable = tasks.filter((task) => task.duration > 0 && task.impact > 0);
  if (usable.length === 0) {
    return { selected: [], totalImpact: 0, totalDuration: 0 };
  }

  // Node.js can easily execute millions of operations in a fraction of a second.
  // To guarantee the absolute maximum operational impact, we will use the exact Dynamic Programming
  // approach for operations up to 20,000,000 (which safely prevents heap memory issues).
  if (usable.length * budget <= 20000000) {
    return selectTasksExact(usable, budget);
  }

  return selectTasksGreedy(usable, budget);
}

function selectTasksExact(tasks, budget) {
  const n = tasks.length;
  const dp = Array(budget + 1).fill(0);
  const keep = Array.from({ length: n }, () => Array(budget + 1).fill(false));

  for (let i = 0; i < n; i += 1) {
    const { duration, impact } = tasks[i];
    for (let capacity = budget; capacity >= duration; capacity -= 1) {
      const candidate = dp[capacity - duration] + impact;
      if (candidate > dp[capacity]) {
        dp[capacity] = candidate;
        keep[i][capacity] = true;
      }
    }
  }

  let remaining = budget;
  const selected = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    if (keep[i][remaining]) {
      selected.push(tasks[i]);
      remaining -= tasks[i].duration;
    }
  }

  const totalImpact = selected.reduce((sum, task) => sum + task.impact, 0);
  const totalDuration = selected.reduce((sum, task) => sum + task.duration, 0);

  return { selected: selected.reverse(), totalImpact, totalDuration };
}

function selectTasksGreedy(tasks, budget) {
  const sorted = [...tasks].sort((a, b) => {
    const rankA = a.impact / a.duration;
    const rankB = b.impact / b.duration;
    return rankB - rankA || b.impact - a.impact || a.duration - b.duration;
  });

  const selected = [];
  let used = 0;

  for (const task of sorted) {
    if (used + task.duration <= budget) {
      selected.push(task);
      used += task.duration;
    }
  }

  const totalImpact = selected.reduce((sum, task) => sum + task.impact, 0);
  const totalDuration = selected.reduce((sum, task) => sum + task.duration, 0);

  return { selected, totalImpact, totalDuration };
}

module.exports = {
  fetchDepotBudget,
  fetchVehicleTasks,
  selectTasks,
};
