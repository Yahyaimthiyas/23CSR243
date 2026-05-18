const { apiLogger, errorLogger } = require('../logger');

const DEFAULT_AUTH_TOKEN = process.env.EVALUATION_SERVICE_TOKEN;
const DEFAULT_API_KEY = process.env.EVALUATION_SERVICE_KEY;

function buildHeaders(extraHeaders = {}) {
  const headers = {};
  const normalized = {};

  Object.keys(extraHeaders).forEach((key) => {
    normalized[key.toLowerCase()] = extraHeaders[key];
  });

  if (normalized.authorization) {
    headers.Authorization = normalized.authorization;
  } else if (DEFAULT_AUTH_TOKEN) {
    headers.Authorization = `Bearer ${DEFAULT_AUTH_TOKEN}`;
  }

  if (normalized['x-api-key']) {
    headers['x-api-key'] = normalized['x-api-key'];
  } else if (DEFAULT_API_KEY) {
    headers['x-api-key'] = DEFAULT_API_KEY;
  }

  return headers;
}

async function fetchJson(url, context = {}) {
  let response;
  try {
    const headers = buildHeaders(context.headers);
    response = await fetch(url, { headers });
    const payload = await response.json();
    apiLogger('fetch_json', { url, status: response.status, ...context });
    if (!response.ok) {
      const error = new Error(`Remote request failed with status ${response.status}`);
      errorLogger(error, { url, context, payload });
      throw error;
    }
    return payload;
  } catch (error) {
    errorLogger(error, { url, context, status: response?.status });
    throw error;
  }
}

module.exports = {
  fetchJson,
};
