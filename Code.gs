const DEMERIT_DEFAULT_SHEET_ = 'Rekod Demerit';
const DEMERIT_HEADERS_ = ['ID', 'Tarikh Kejadian', 'Nama Murid', 'Kelas', 'Kategori', 'Mata Ditolak', 'Butiran Kejadian', 'Masa Direkod', 'Direkod Oleh'];

function doPost(e) {
  let request;
  try { request = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (_) { return demeritJson_({ ok: false, error: 'Permintaan JSON tidak sah.' }); }
  try {
    const expected = PropertiesService.getScriptProperties().getProperty('DEMERIT_SHARED_TOKEN');
    if (!expected || !request.token || !demeritTokenEquals_(String(request.token), expected)) return demeritJson_({ ok: false, error: 'Token tidak sah.' });
    switch (String(request.action || '')) {
      case 'load': return demeritJson_(demeritLoad_());
      case 'save': return demeritJson_(demeritSave_(request.record));
      case 'delete': return demeritJson_(demeritDelete_(request.id));
      default: return demeritJson_({ ok: false, error: 'Tindakan tidak dikenali.' });
    }
  } catch (error) {
    console.error(error);
    return demeritJson_({ ok: false, error: String(error.message || 'Ralat perkhidmatan demerit.') });
  }
}

function generateDemeritToken() {
  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  console.log('DEMERIT_SHARED_TOKEN — copy to Script Properties and Netlify: ' + token);
  return token;
}

function authorizeDemeritSheets() {
  const props = PropertiesService.getScriptProperties();
  const recordsId = props.getProperty('DEMERIT_SPREADSHEET_ID');
  const studentsId = props.getProperty('STUDENT_LIST_SPREADSHEET_ID');
  if (!recordsId || !studentsId) throw new Error('Set DEMERIT_SPREADSHEET_ID and STUDENT_LIST_SPREADSHEET_ID in Script Properties.');
  demeritRecordSheet_().getRange(1, 1, 1, DEMERIT_HEADERS_.length).setValues([DEMERIT_HEADERS_]);
  demeritStudentRows_();
  demeritPrefectRows_();
  return 'Google Sheets access is ready. No Drive access is used.';
}

function demeritLoad_() {
  const sheet = demeritRecordSheet_();
  const lastRow = sheet.getLastRow();
  const records = [];
  if (lastRow > 1) {
    const rows = sheet.getRange(2, 1, lastRow - 1, DEMERIT_HEADERS_.length).getDisplayValues();
    rows.forEach(row => {
      if (!row[0]) return;
      records.push({ id: row[0], date: row[1], student: row[2], className: row[3], category: row[4], points: Number(row[5]) || 0, incident: row[6], createdAt: row[7], recorder: row[8] || '' });
    });
  }
  return { ok: true, records: records, students: demeritStudentRows_(), prefects: demeritPrefectRows_() };
}

function demeritSave_(record) {
  if (!record || !record.student || !record.className || !record.recorder || !record.date || !record.incident) throw new Error('Lengkapkan nama, kelas, pengawas, tarikh dan butiran kejadian.');
  const penalties = { ringan: 3, sederhana: 10, berat: 30 };
  if (!penalties[record.category]) throw new Error('Kategori kesalahan tidak sah.');
  const clean = {
    id: Utilities.getUuid(), date: String(record.date), student: String(record.student).toLocaleUpperCase(),
    className: String(record.className).toLocaleUpperCase(), recorder: String(record.recorder).toLocaleUpperCase(), category: String(record.category),
    points: penalties[record.category], incident: String(record.incident).trim(),
    createdAt: Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss')
  };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    demeritRecordSheet_().appendRow([clean.id, clean.date, clean.student, clean.className, clean.category, clean.points, clean.incident, clean.createdAt, clean.recorder]);
  } finally { lock.releaseLock(); }
  return { ok: true, record: clean };
}

function demeritDelete_(id) {
  if (!id) throw new Error('ID rekod diperlukan.');
  const sheet = demeritRecordSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error('Rekod tidak ditemui.');
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (ids[i][0] === String(id)) { sheet.deleteRow(i + 2); return { ok: true }; }
  }
  throw new Error('Rekod tidak ditemui.');
}

function demeritRecordSheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('DEMERIT_SPREADSHEET_ID');
  if (!id) throw new Error('DEMERIT_SPREADSHEET_ID belum ditetapkan.');
  const ss = SpreadsheetApp.openById(id);
  const name = props.getProperty('DEMERIT_SHEET_NAME') || DEMERIT_DEFAULT_SHEET_;
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, DEMERIT_HEADERS_.length).setValues([DEMERIT_HEADERS_]);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < DEMERIT_HEADERS_.length) {
    sheet.getRange(1, DEMERIT_HEADERS_.length).setValue('Direkod Oleh');
  }
  return sheet;
}

function demeritStudentRows_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('STUDENT_LIST_SPREADSHEET_ID');
  if (!id) throw new Error('STUDENT_LIST_SPREADSHEET_ID belum ditetapkan.');
  const ss = SpreadsheetApp.openById(id);
  const selectedTab = props.getProperty('STUDENT_LIST_SHEET_NAME');
  const sheets = selectedTab ? [ss.getSheetByName(selectedTab)].filter(Boolean) : ss.getSheets().filter(sheet => !/pengawas|prefect/i.test(sheet.getName()));
  if (!sheets.length) throw new Error(selectedTab ? 'Tab senarai nama tidak ditemui: ' + selectedTab : 'Tiada tab murid ditemui dalam spreadsheet.');
  const students = [];
  const seen = {};
  let matchedTabs = 0;
  sheets.forEach(sheet => {
    const lastRow = sheet.getLastRow();
    const lastColumn = sheet.getLastColumn();
    if (lastRow < 2 || !lastColumn) return;
    const values = sheet.getRange(1, 1, lastRow, lastColumn).getDisplayValues();
    let headerRow = -1, nameCol = -1, classCol = -1;
    for (let rowIndex = 0; rowIndex < Math.min(values.length, 10); rowIndex++) {
      const header = values[rowIndex].map(value => String(value).trim().toLocaleUpperCase());
      const foundName = header.findIndex(value => ['NAMA MURID', 'NAMA', 'NAMA PELAJAR', 'NAMA PENUH'].indexOf(value) !== -1);
      const foundClass = header.findIndex(value => ['KELAS', 'NAMA KELAS', 'KELAS MURID', 'CLASS'].indexOf(value) !== -1);
      if (foundName !== -1 && foundClass !== -1) { headerRow = rowIndex; nameCol = foundName; classCol = foundClass; break; }
    }
    if (headerRow < 0) return;
    matchedTabs++;
    values.slice(headerRow + 1).forEach(row => {
      const studentName = String(row[nameCol] || '').trim().toLocaleUpperCase();
      const className = String(row[classCol] || '').trim().toLocaleUpperCase();
      if (!studentName || !className) return;
      const key = studentName + '|' + className;
      if (!seen[key]) { seen[key] = true; students.push({ name: studentName, className: className }); }
    });
  });
  if (!matchedTabs) throw new Error('Tidak menemui tab senarai murid dengan tajuk NAMA MURID/NAMA dan KELAS. Semak tajuk lajur atau tetapkan STUDENT_LIST_SHEET_NAME.');
  return students;
}

function demeritPrefectRows_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('STUDENT_LIST_SPREADSHEET_ID');
  if (!id) throw new Error('STUDENT_LIST_SPREADSHEET_ID belum ditetapkan.');
  const ss = SpreadsheetApp.openById(id);
  const prefectTabs = ss.getSheets().filter(sheet => /pengawas|prefect/i.test(sheet.getName()));
  if (!prefectTabs.length) throw new Error('Tab pengawas/prefect tidak ditemui dalam spreadsheet senarai nama.');
  const prefects = [];
  const seen = {};
  let matchedTabs = 0;
  prefectTabs.forEach(sheet => {
    const lastRow = sheet.getLastRow();
    const lastColumn = sheet.getLastColumn();
    if (lastRow < 2 || !lastColumn) return;
    const values = sheet.getRange(1, 1, lastRow, lastColumn).getDisplayValues();
    let headerRow = -1, nameCol = -1;
    for (let rowIndex = 0; rowIndex < Math.min(values.length, 10); rowIndex++) {
      const header = values[rowIndex].map(value => String(value).trim().toLocaleUpperCase());
      const foundName = header.findIndex(value => ['NAMA PENGAWAS', 'NAMA PREFECT', 'NAMA MURID', 'NAMA PELAJAR', 'NAMA PENUH', 'NAMA'].indexOf(value) !== -1);
      if (foundName !== -1) { headerRow = rowIndex; nameCol = foundName; break; }
    }
    if (headerRow < 0) return;
    matchedTabs++;
    values.slice(headerRow + 1).forEach(row => {
      const name = String(row[nameCol] || '').trim().toLocaleUpperCase();
      if (name && !seen[name]) { seen[name] = true; prefects.push(name); }
    });
  });
  if (!matchedTabs) throw new Error('Tab pengawas/prefect mesti mempunyai tajuk lajur nama seperti NAMA PENGAWAS atau NAMA pada salah satu 10 baris pertama.');
  return prefects;
}

function demeritJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function demeritTokenEquals_(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}
