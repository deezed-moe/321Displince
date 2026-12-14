const { json, callAppsScript } = require('./demerit-common');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Kaedah tidak dibenarkan.' });
  try {
    const body = JSON.parse(event.body || '{}');
    return json(200, await callAppsScript('save', { record: body.record }));
  } catch (error) { return json(400, { ok: false, error: error.message || 'Rekod tidak dapat disimpan.' }); }
};
