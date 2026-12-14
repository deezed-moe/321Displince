(() => {
  const categories = {
    ringan: { label: 'KESALAHAN RINGAN', points: 3 },
    sederhana: { label: 'KESALAHAN SERDAHANA', points: 10 },
    berat: { label: 'KESALAHAN BERAT', points: 30 }
  };
  const $ = (id) => document.getElementById(id);
  let records = [];
  let students = [];
  let prefects = [];
  let connected = false;

  async function api(path, options = {}) {
    const response = await fetch(`/.netlify/functions/${path}`, {
      cache: 'no-store', ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const text = await response.text();
    let result;
    try { result = JSON.parse(text); }
    catch (_) { throw new Error(`Fungsi ${path} tidak memberikan JSON (HTTP ${response.status}). Semak deploy Netlify.`); }
    if (!response.ok || result.ok === false) throw new Error(result.error || `Permintaan gagal (HTTP ${response.status}).`);
    return result;
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function formatDate(value) {
    if (!value) return '—';
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    return new Intl.DateTimeFormat('ms-MY', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(year, month - 1, day));
  }

  function localDate() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function updateDeduction() {
    const category = categories[$('category').value];
    $('deduction-value').textContent = category ? `−${category.points}` : '—';
  }

  function updateClassFromName() {
    const name = $('student-name').value.trim().toLocaleUpperCase('ms');
    const match = students.find((student) => student.name.toLocaleUpperCase('ms') === name);
    $('student-class').value = match ? match.className : '';
  }

  function renderSuggestions() {
    $('student-suggestions').innerHTML = students.map((student) => `<option value="${escapeHtml(student.name)}"></option>`).join('');
    $('prefect-suggestions').innerHTML = prefects.map((prefect) => `<option value="${escapeHtml(prefect)}"></option>`).join('');
  }

  function render() {
    const totalPoints = records.reduce((sum, item) => sum + (categories[item.category]?.points || 0), 0);
    $('total-cases').textContent = `${records.length} rekod`;
    $('count-all').textContent = records.length;
    $('total-points').textContent = totalPoints ? `−${totalPoints}` : '0';
    Object.keys(categories).forEach((key) => {
      $(`count-${key}`).textContent = records.filter((item) => item.category === key).length;
    });

    const filter = $('category-filter').value;
    const query = $('search-records').value.trim().toLocaleLowerCase('ms');
    const visible = records.filter((item) => {
      const matchesCategory = filter === 'all' || item.category === filter;
      const haystack = `${item.student} ${item.className || ''} ${item.incident}`.toLocaleLowerCase('ms');
      return matchesCategory && (!query || haystack.includes(query));
    }).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    $('visible-count').textContent = `${visible.length} rekod`;
    const list = $('record-list');
    if (!visible.length) {
      list.innerHTML = `<div class="empty-state">${records.length ? 'Tiada rekod yang sepadan dengan carian ini.' : 'Belum ada rekod demerit. Isi borang di atas untuk bermula.'}</div>`;
      return;
    }
    list.innerHTML = visible.map((item) => {
      const category = categories[item.category];
      if (!category) return '';
      return `<article class="record">
        <div><div class="record-name">${escapeHtml(item.student)}</div><span class="record-date">${escapeHtml(item.className || 'KELAS TIADA')} · ${escapeHtml(formatDate(item.date))}</span><span class="record-date">DIREKOD OLEH ${escapeHtml(item.recorder || '—')}</span></div>
        <span class="badge ${item.category}">${category.label}</span>
        <div class="record-detail">${escapeHtml(item.incident)}</div>
        <div class="record-points">−${category.points} <small>MATA</small></div>
        <button class="record-delete" type="button" data-delete="${escapeHtml(item.id)}" aria-label="Padam rekod ${escapeHtml(item.student)}">PADAM</button>
      </article>`;
    }).join('');
  }

  async function loadData() {
    $('sync-status').textContent = 'Menyambung ke Google Sheets…';
    try {
      const result = await api('demerit-state');
      records = Array.isArray(result.records) ? result.records : [];
      students = Array.isArray(result.students) ? result.students : [];
      prefects = Array.isArray(result.prefects) ? result.prefects : [];
      connected = true;
      $('sync-status').textContent = 'Disambungkan ke Google Sheets. Rekod disimpan dalam spreadsheet.';
      renderSuggestions();
      render();
    } catch (error) {
      connected = false;
      $('sync-status').textContent = `Google Sheets belum disambungkan: ${error.message}`;
      $('form-message').textContent = 'Sambungkan Google Sheets sebelum menyimpan rekod.';
    }
  }

  async function exportPdf() {
    if (!connected) {
      $('form-message').textContent = 'Sambungkan Google Sheets dahulu untuk mengeksport semua rekod.';
      return;
    }
    if (!records.length) {
      $('form-message').textContent = 'Tiada rekod untuk dieksport.';
      return;
    }
    if (!window.jspdf?.jsPDF) {
      $('form-message').textContent = 'Komponen PDF belum dimuatkan. Semak sambungan internet dan cuba lagi.';
      return;
    }
    const button = $('export-pdf');
    button.disabled = true;
    button.textContent = 'MENYEDIAKAN PDF…';
    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const logo = await imageAsDataUrl('logo-smstj.png');
      doc.addImage(logo, 'PNG', 14, 10, 12, 15);
      doc.setTextColor(95, 39, 19);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('OPERASI PENGAWAS — REKOD DEMERIT', 31, 17);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`SMSTJ · ${records.length} rekod · Dijana ${new Intl.DateTimeFormat('ms-MY', { dateStyle: 'long' }).format(new Date())}`, 31, 23);
      if (typeof doc.autoTable !== 'function') throw new Error('Jadual PDF tidak tersedia. Muat semula laman dan cuba lagi.');
      doc.autoTable({
        startY: 31,
        head: [['NAMA MURID', 'KELAS', 'DIREKOD OLEH', 'TARIKH', 'KATEGORI', 'MATA DEMERIT', 'BUTIRAN KEJADIAN']],
        body: [...records].sort((a, b) => String(a.date).localeCompare(String(b.date))).map((item) => [item.student, item.className || '', item.recorder || '', formatDate(item.date), categories[item.category]?.label || item.category, `-${categories[item.category]?.points || item.points || 0}`, item.incident]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.5, overflow: 'linebreak' },
        headStyles: { fillColor: [96, 42, 22], textColor: [255, 240, 216] },
        alternateRowStyles: { fillColor: [250, 239, 222] },
        columnStyles: { 0: { cellWidth: 37 }, 1: { cellWidth: 28 }, 2: { cellWidth: 35 }, 3: { cellWidth: 25 }, 4: { cellWidth: 39 }, 5: { cellWidth: 23 }, 6: { cellWidth: 'auto' } },
        didDrawPage: (data) => {
          doc.setFontSize(8);
          doc.setTextColor(120);
          doc.text(`Halaman ${data.pageNumber}`, doc.internal.pageSize.getWidth() - 23, doc.internal.pageSize.getHeight() - 7);
        }
      });
      doc.save(`Rekod-Demerit-SMSTJ-${localDate()}.pdf`);
      $('form-message').textContent = 'PDF semua rekod telah dimuat turun.';
    } catch (error) {
      $('form-message').textContent = error.message || 'PDF tidak dapat dijana.';
    } finally {
      button.disabled = false;
      button.innerHTML = 'EKSPORT DATA ↓';
    }
  }

  function imageAsDataUrl(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext('2d').drawImage(image, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      image.onerror = () => reject(new Error('Logo sekolah tidak dapat dimuatkan untuk PDF.'));
      image.src = src;
    });
  }

  $('incident-date').value = localDate();
  $('category').addEventListener('change', updateDeduction);
  $('category-filter').addEventListener('change', render);
  $('search-records').addEventListener('input', (event) => {
    event.target.value = event.target.value.toLocaleUpperCase('ms');
    render();
  });
  ['student-name', 'recorder-name'].forEach((id) => $(id).addEventListener('input', (event) => {
    const start = event.target.selectionStart;
    const end = event.target.selectionEnd;
    event.target.value = event.target.value.toLocaleUpperCase('ms');
    event.target.setSelectionRange(start, end);
    if (id === 'student-name') updateClassFromName();
  }));
  $('demerit-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const student = $('student-name').value.trim().toLocaleUpperCase('ms');
    const className = $('student-class').value.trim().toLocaleUpperCase('ms');
    const recorder = $('recorder-name').value.trim().toLocaleUpperCase('ms');
    const date = $('incident-date').value;
    const category = $('category').value;
    const incident = $('incident').value.trim();
    if (!connected) { $('form-message').textContent = 'Sambungan Google Sheets belum tersedia; rekod tidak disimpan.'; return; }
    if (!student || !className || !prefects.includes(recorder) || !date || !categories[category] || !incident) {
      $('form-message').textContent = 'Pilih nama murid dan pengawas daripada cadangan, kemudian lengkapkan semua butiran.';
      return;
    }
    const button = event.submitter;
    button.disabled = true;
    $('form-message').textContent = 'Menyimpan rekod ke Google Sheets…';
    try {
      const result = await api('demerit-save', { method: 'POST', body: JSON.stringify({ record: { student, className, recorder, date, category, points: categories[category].points, incident } }) });
      records.unshift(result.record);
      event.target.reset();
      $('incident-date').value = localDate();
      $('form-message').textContent = 'Rekod berjaya disimpan ke Google Sheets.';
      updateDeduction();
      render();
      $('student-name').focus();
    } catch (error) {
      $('form-message').textContent = `Rekod tidak berjaya disimpan: ${error.message}`;
    } finally { button.disabled = false; }
  });
  $('record-list').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-delete]');
    if (!button || !connected) return;
    if (!window.confirm('Padam rekod ini daripada Google Sheets?')) return;
    button.disabled = true;
    try {
      await api('demerit-delete', { method: 'POST', body: JSON.stringify({ id: button.dataset.delete }) });
      records = records.filter((item) => item.id !== button.dataset.delete);
      render();
    } catch (error) { $('form-message').textContent = `Rekod tidak dapat dipadam: ${error.message}`; button.disabled = false; }
  });
  $('export-pdf').addEventListener('click', exportPdf);
  loadData();
})();
