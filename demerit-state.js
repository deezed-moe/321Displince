const { json, callAppsScript } = require('./demerit-common');
exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') return json(405, { ok: false, error: 'Kaedah tidak dibenarkan.' });
  try { return json(200, await callAppsScript('load')); }
  catch (error) { return json(502, { ok: false, error: error.message || 'Rekod tidak dapat dimuatkan.' }); }
};
