document.getElementById('loginAdminBtn').addEventListener('click', async () => {
  const email = document.getElementById('adminEmail').value.trim();
  const password = document.getElementById('adminPassword').value;
  if (!email || !password) return alert('Email & password diperlukan');

  // Determine base URL. If page is opened via file:// (location.origin === 'null') use localhost server.
  const baseUrl = (location && location.protocol && location.protocol.indexOf('file') === 0) ? 'http://localhost:3000' : (location.origin || 'http://localhost:3000');

  try {
    const res = await fetch(baseUrl + '/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return alert('Login gagal: ' + (j.message || res.statusText || res.status));
    const key = j.admin_key;
    if (!key) return alert('Login OK tapi admin_key tidak diberikan oleh server');

    // fetch transactions using header-based admin key for security
    const r2 = await fetch(baseUrl + '/admin/transactions', { headers: { 'x-admin-key': key } });
    if (!r2.ok) {
      const errBody = await r2.text().catch(() => '');
      console.error('Fetch /admin/transactions failed', r2.status, errBody);
      return alert('Auth gagal saat ambil transaksi: ' + (errBody || r2.statusText || r2.status));
    }
    const txs = await r2.json();
    document.getElementById('adminArea').style.display = 'block';
    renderTxs(txs, key, baseUrl);
  } catch (err) {
    console.error(err);
    alert('Gagal mengambil transaksi: ' + (err && err.message ? err.message : err));
  }
});

function renderTxs(txs, key, baseUrl) {
  const c = document.getElementById('txList');
  c.innerHTML = '';
  txs.forEach(tx => {
    const div = document.createElement('div');
    div.className = 'service-card';
    div.style.marginBottom = '10px';
    div.innerHTML = `
      <div style="padding:12px;">
        <b>${tx.tx_id}</b> - ${tx.email} - ${tx.paket} - ${tx.amount} - <i>${tx.status}</i>
        <div>Metode: ${tx.metode}</div>
        <div>Meta: <pre style="white-space:pre-wrap">${JSON.stringify(tx.meta,null,2)}</pre></div>
        <div style="margin-top:8px">
          <button class="btn btn-primary confirmBtn">Confirm</button>
          <button class="btn btn-secondary rejectBtn">Reject</button>
        </div>
      </div>
    `;
    c.appendChild(div);
    div.querySelector('.confirmBtn').addEventListener('click', async () => {
      if (!confirm('Tandai transaksi ini sebagai PAID?')) return;
      try {
        const r = await fetch((baseUrl || '') + `/admin/transactions/${encodeURIComponent(tx.tx_id)}/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': key }, body: JSON.stringify({ note: 'Confirmed by admin' }) });
        const j = await r.json();
        alert(j.message || 'Done');
        location.reload();
      } catch (err) { console.error(err); alert('Gagal confirm'); }
    });
    div.querySelector('.rejectBtn').addEventListener('click', async () => {
      const reason = prompt('Alasan penolakan (opsional)');
      try {
        const r = await fetch((baseUrl || '') + `/admin/transactions/${encodeURIComponent(tx.tx_id)}/reject`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-key': key }, body: JSON.stringify({ reason }) });
        const j = await r.json();
        alert(j.message || 'Done');
        location.reload();
      } catch (err) { console.error(err); alert('Gagal reject'); }
    });
  });
}
