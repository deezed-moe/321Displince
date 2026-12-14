function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) };
}

async function callAppsScript(action, payload = {}) {
  const url = process.env.DEMERIT_APPS_SCRIPT_URL;
  const token = process.env.DEMERIT_SHARED_TOKEN;
  if (!url || !token) throw new Error('Tetapan Apps Script belum lengkap di Netlify.');
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, token, ...payload })
  });
  const text = await response.text();
  let result;
  try { result = JSON.parse(text); }
  catch (_) { throw new Error(`Apps Script memberikan jawapan bukan JSON (HTTP ${response.status}). Semak URL /exec dan deployment.`); }
  if (!response.ok || result.ok !== true) throw new Error(result.error || `Apps Script gagal (HTTP ${response.status}).`);
  return result;
}

module.exports = { json, callAppsScript };
