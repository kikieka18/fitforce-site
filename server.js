const express = require("express");
const app = express();
// increase payload limits to allow base64 image uploads (adjust as needed)
// allow larger payloads for file uploads / images
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// core node modules used throughout the server
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Global error handlers to capture any runtime crashes and log them for debugging
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION - keeping process alive for debug:', err && err.stack ? err.stack : err);
});

process.on('unhandledRejection', (reason, p) => {
  console.error('UNHANDLED REJECTION - promise:', p, 'reason:', reason);
});

// ==================== CORS ====================
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,PUT,POST,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// ==================== DATABASE ====================
const mysql = require("mysql2");
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "fitforce_site",
  port: 3306 // kalau Laragon pakai 3307, ganti di sini
});

db.connect((err) => {
  if (err) throw err;
  console.log("Connected to MySQL database fitforce_site (mysql2)");
});

// Ensure admin user exists (email: admin, password: admin) - for dev only
const ensureAdminUser = () => {
  const adminEmail = 'admin';
  const adminPass = 'admin';
  db.query('SELECT id FROM users WHERE email = ?', [adminEmail], (err, rows) => {
    if (err) return console.error('Error checking admin user:', err);
    if (rows.length === 0) {
      db.query('INSERT INTO users (nama_lengkap, email, nomer_telepon, kata_sandi, pilih_paket) VALUES (?, ?, ?, ?, ?)',
        ['Administrator', adminEmail, '', adminPass, 'Admin'], (err) => {
          if (err) return console.error('Error creating admin user:', err);
          console.log('Admin user created: admin/admin');
        });
    } else {
      console.log('Admin user exists');
    }
  });
};

// Run ensureAdminUser after DB connect
setTimeout(ensureAdminUser, 1000);

// Serve member_gym folder so frontend pages are accessible via server
const memberGymPath = path.join(__dirname, 'member_gym');
if (fs.existsSync(memberGymPath)) {
  app.use('/member_gym', express.static(memberGymPath));
  console.log('Serving member_gym at /member_gym');
}

// Admin login: validate credentials against users table and return admin key
app.post('/admin/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

  db.query('SELECT id, email FROM users WHERE email = ? AND kata_sandi = ?', [email, password], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err });
    if (!rows.length) return res.status(401).json({ message: 'Invalid credentials' });
    // Only allow admin account (email == 'admin') by default
    if (email !== 'admin') return res.status(403).json({ message: 'Forbidden: not admin' });

    return res.json({ message: 'Login OK', admin_key: ADMIN_KEY });
  });
});

// ==================== Ensure transactions table exists ====================
const createTransactionsTable = `
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tx_id VARCHAR(100) UNIQUE,
  email VARCHAR(255),
  paket VARCHAR(255),
  metode VARCHAR(100),
  amount DECIMAL(10,2),
  status VARCHAR(50) DEFAULT 'PENDING',
  meta JSON DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
`;

db.query(createTransactionsTable, (err) => {
  if (err) console.error('Gagal membuat table transactions:', err);
});

// create password_resets table
const createPasswordResets = `
CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at DATETIME NOT NULL,
  used TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`;
db.query(createPasswordResets, (err) => {
  if (err) console.error('Gagal membuat table password_resets:', err);
});

// Shared secret for simple HMAC validation for simulated provider notifications
const PAYMENT_WEBHOOK_SECRET = 'replace_with_a_secure_random_secret';

// Admin key for simple protection (use env in production)
const ADMIN_KEY = process.env.ADMIN_KEY || 'admin-secret';

// Simple admin middleware
function adminAuth(req, res, next) {
  const key = req.headers['x-admin-key'] || req.query.admin_key;
  if (!key || key !== ADMIN_KEY) return res.status(401).json({ message: 'Unauthorized - admin key required' });
  next();
}

// ==================== REGISTER ====================
app.post("/register", (req, res) => {
  try {
    const {
      nama_lengkap,
      email,
      nomer_telepon,
      kata_sandi,
      konfirmasi_kata_sandi,
      pilih_paket
    } = req.body;

    // Validasi input
    if (
      !nama_lengkap ||
      !email ||
      !nomer_telepon ||
      !kata_sandi ||
      !konfirmasi_kata_sandi ||
      !pilih_paket
    ) {
      return res.status(400).json({ message: "Semua field harus diisi" });
    }

    if (kata_sandi !== konfirmasi_kata_sandi) {
      return res.status(400).json({ message: "Konfirmasi kata sandi tidak cocok" });
    }

    // Cek apakah email sudah terdaftar
    db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
      if (err) {
        console.error("❌ Database error:", err);
        return res.status(500).json({ message: "Terjadi kesalahan server", error: err });
      }

      if (results.length > 0) {
        return res.status(409).json({ message: "Email sudah terdaftar" });
      }

      // 🟢 Tambahkan berlaku_hingga otomatis 1 tahun dari sekarang
      const berlaku_hingga = new Date();
      berlaku_hingga.setFullYear(berlaku_hingga.getFullYear() + 1);
      const formattedBerlaku = berlaku_hingga.toISOString().split("T")[0];

      // Simpan data ke database
      const sql = `
        INSERT INTO users (nama_lengkap, email, nomer_telepon, kata_sandi, pilih_paket, tanggal_daftar, berlaku_hingga)
        VALUES (?, ?, ?, ?, ?, NOW(), ?)
      `;

      db.query(sql, [nama_lengkap, email, nomer_telepon, kata_sandi, pilih_paket, formattedBerlaku], (err, result) => {
        if (err) {
          console.error("❌ Gagal menyimpan data:", err.sqlMessage);
          return res.status(500).json({ message: "Gagal menyimpan data pengguna" });
        }

        console.log(`✅ User baru didaftarkan: ${email}, berlaku hingga ${formattedBerlaku}`);
        return res.status(200).json({
          message: "Pendaftaran berhasil!",
          userId: result.insertId
        });
      });
    });
  } catch (error) {
    console.error("🔥 Kesalahan fatal di /register:", error);
    return res.status(500).json({ message: "Kesalahan tidak terduga", error: error.message });
  }
});

// ==================== LOGIN ====================
app.post("/login", (req, res) => {
  const { email, kata_sandi } = req.body;
  if (!email || !kata_sandi) {
    return res.status(400).json({ message: "Email dan kata sandi wajib diisi" });
  }

  db.query(
    "SELECT * FROM users WHERE email = ? AND kata_sandi = ?",
    [email, kata_sandi],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Database error", error: err });
      if (results.length === 0) {
        return res.status(401).json({ message: "Email atau kata sandi salah" });
      }

      const user = results[0];
      delete user.kata_sandi;

      // kirim data user ke frontend (biar dashboard bisa isi otomatis)
      res.json({
        message: "Login berhasil",
        user: {
          fullName: user.nama_lengkap,
          email: user.email,
          phone: user.nomer_telepon,
          package: user.pilih_paket,
          registrationDate: user.tanggal_daftar
        }
      });
    }
  );
});

// ==================== KELAS ====================
app.post("/kelas", (req, res) => {
  const { email, nama_kelas, instruktur, waktu_kelas, tanggal_kelas } = req.body;

  if (!email || !nama_kelas || !instruktur || !waktu_kelas || !tanggal_kelas) {
    return res.status(400).json({ message: "Data kelas tidak lengkap" });
  }

  const sql = `
    INSERT INTO kelas (user_email, nama_kelas, instruktur, waktu_kelas, tanggal_kelas)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.query(sql, [email, nama_kelas, instruktur, waktu_kelas, tanggal_kelas], (err, result) => {
    if (err) {
      console.error("Error saat menyimpan kelas:", err.sqlMessage || err);
      return res.status(500).json({ message: "Gagal menyimpan kelas", error: err.sqlMessage || err });
    }

    console.log(`✅ Kelas tersimpan untuk ${email} (ID: ${result.insertId})`);
    res.json({ message: "Kelas berhasil disimpan!" });
  });
});

// Support POST from static-served pages that may post to /member_gym/kelas (some clients use that path)
app.post('/member_gym/kelas', (req, res) => {
  const { email, nama_kelas, instruktur, waktu_kelas, tanggal_kelas } = req.body;
  if (!email || !nama_kelas || !instruktur || !waktu_kelas || !tanggal_kelas) {
    return res.status(400).json({ message: 'Data kelas tidak lengkap' });
  }
  const sql = `
    INSERT INTO kelas (user_email, nama_kelas, instruktur, waktu_kelas, tanggal_kelas)
    VALUES (?, ?, ?, ?, ?)
  `;
  db.query(sql, [email, nama_kelas, instruktur, waktu_kelas, tanggal_kelas], (err, result) => {
    if (err) {
      console.error('Error saat menyimpan kelas (member_gym path):', err.sqlMessage || err);
      return res.status(500).json({ message: 'Gagal menyimpan kelas', error: err.sqlMessage || err });
    }
    console.log(`✅ (member_gym) Kelas tersimpan untuk ${email} (ID: ${result.insertId})`);
    res.json({ message: 'Kelas berhasil disimpan!' });
  });
});

// ==================== TRANSAKSI / PAYMENT ====================
// (core modules already required above)

// Serve uploaded files
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
app.use('/uploads', express.static(uploadsDir));

// Create a transaction (frontend calls this to start a payment)
app.post('/create-transaction', (req, res) => {
  const { email, paket, metode, amount, meta } = req.body;
  if (!email || !paket || !metode || !amount) {
    return res.status(400).json({ message: 'Data transaksi tidak lengkap' });
  }

  // create a simple tx_id
  const tx_id = 'TX' + Date.now() + Math.floor(Math.random() * 1000);

  const sql = `INSERT INTO transactions (tx_id, email, paket, metode, amount, status, meta) VALUES (?, ?, ?, ?, ?, 'PENDING', ?)`;
  db.query(sql, [tx_id, email, paket, metode, amount, JSON.stringify(meta || {})], (err, result) => {
    if (err) {
      console.error('Gagal menyimpan transaksi:', err.sqlMessage || err);
      return res.status(500).json({ message: 'Gagal menyimpan transaksi' });
    }

    // respond dengan instruksi sederhana tergantung metode
    const instruction = generatePaymentInstruction(metode, tx_id, amount);
    res.json({ message: 'Transaksi dibuat', tx_id, instruction });
  });
});

// Get transaction status
app.get('/transaction-status/:tx', (req, res) => {
  const tx = req.params.tx;
  const sql = 'SELECT tx_id, email, paket, metode, amount, status, meta, created_at, updated_at FROM transactions WHERE tx_id = ?';
  db.query(sql, [tx], (err, results) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err });
    if (results.length === 0) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    res.json(results[0]);
  });
});

// Admin: list transactions (protected)
app.get('/admin/transactions', adminAuth, (req, res) => {
  const sql = 'SELECT id, tx_id, email, paket, metode, amount, status, meta, created_at, updated_at FROM transactions ORDER BY created_at DESC LIMIT 500';
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err });
    // parse meta JSON to object for safety
    const parsed = results.map(r => ({ ...r, meta: r.meta ? JSON.parse(r.meta) : null }));
    res.json(parsed);
  });
});

// Admin: confirm transaction (mark PAID)
app.post('/admin/transactions/:tx/confirm', adminAuth, (req, res) => {
  const tx = req.params.tx;
  const note = req.body.note || null;
  // idempotent: if already PAID, return success
  db.query('SELECT status, meta FROM transactions WHERE tx_id = ?', [tx], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err });
    if (!rows.length) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    const current = rows[0];
    if (current.status === 'PAID' || current.status === 'SUCCESS') return res.json({ message: 'Sudah terbayar' });

    // merge meta
    let metaObj = {};
    try { metaObj = current.meta ? JSON.parse(current.meta) : {}; } catch(e){ metaObj = {}; }
    metaObj.admin_note = note;
    metaObj.confirmed_at = new Date();

    const metaStr = JSON.stringify(metaObj);
    db.query('UPDATE transactions SET status = ?, meta = ? WHERE tx_id = ?', ['PAID', metaStr, tx], (err) => {
      if (err) return res.status(500).json({ message: 'Gagal update transaksi', error: err });
      console.log(`Admin confirmed transaction ${tx}`);
      return res.json({ message: 'Transaksi ditandai PAID' });
    });
  });
});

// Admin: reject transaction
app.post('/admin/transactions/:tx/reject', adminAuth, (req, res) => {
  const tx = req.params.tx;
  const reason = req.body.reason || null;
  db.query('SELECT meta FROM transactions WHERE tx_id = ?', [tx], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err });
    if (!rows.length) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    let metaObj = {};
    try { metaObj = rows[0].meta ? JSON.parse(rows[0].meta) : {}; } catch(e){ metaObj = {}; }
    metaObj.rejection_reason = reason;
    metaObj.rejected_at = new Date();
    const metaStr = JSON.stringify(metaObj);
    db.query('UPDATE transactions SET status = ?, meta = ? WHERE tx_id = ?', ['REJECTED', metaStr, tx], (err) => {
      if (err) return res.status(500).json({ message: 'Gagal update transaksi', error: err });
      console.log(`Admin rejected transaction ${tx}`);
      return res.json({ message: 'Transaksi ditolak' });
    });
  });
});

// Webhook endpoint for payment provider to notify of success (simulated)
app.post('/payment/notify', (req, res) => {
  try {
    // Simple HMAC-based verification
    const signature = req.headers['x-pay-signature'] || '';
    const payload = JSON.stringify(req.body || {});
    const expected = crypto.createHmac('sha256', PAYMENT_WEBHOOK_SECRET).update(payload).digest('hex');
    if (!signature || signature !== expected) {
      console.warn('Invalid webhook signature');
      return res.status(401).json({ message: 'Invalid signature' });
    }

    const { tx_id, status, provider_ref } = req.body;
    if (!tx_id || !status) return res.status(400).json({ message: 'Missing tx_id or status' });

    // Safe approach: read existing meta, merge in JS, then update
    db.query('SELECT meta FROM transactions WHERE tx_id = ?', [tx_id], (err, rows) => {
      if (err) {
        console.error('DB error selecting transaction meta:', err);
        return res.status(500).json({ message: 'DB error' });
      }
      if (!rows || rows.length === 0) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });

      let metaObj = {};
      try {
        const rawMeta = rows[0].meta;
        if (rawMeta) {
          if (Buffer.isBuffer(rawMeta)) {
            const s = rawMeta.toString();
            metaObj = s ? JSON.parse(s) : {};
          } else if (typeof rawMeta === 'string') {
            metaObj = rawMeta ? JSON.parse(rawMeta) : {};
          } else if (typeof rawMeta === 'object') {
            metaObj = rawMeta;
          } else {
            metaObj = {};
          }
        }
      } catch (parseErr) {
        console.warn('Failed to parse existing meta JSON, overwriting:', parseErr);
        metaObj = {};
      }

      metaObj.provider_ref = provider_ref || metaObj.provider_ref;
      metaObj.notified_at = new Date();

      const newMeta = JSON.stringify(metaObj);
      db.query('UPDATE transactions SET status = ?, meta = ? WHERE tx_id = ?', [status, newMeta, tx_id], (err2) => {
        if (err2) {
          console.error('Gagal update transaksi (notify):', err2);
          return res.status(500).json({ message: 'Gagal update transaksi' });
        }

        console.log(`Notifikasi: transaksi ${tx_id} status ${status}`);
        return res.json({ message: 'Notifikasi diterima' });
      });
    });
  } catch (err) {
    console.error('Exception in /payment/notify:', err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Endpoint to receive proof of transfer (base64 image) from frontend
app.post('/submit-proof', (req, res) => {
  const { tx_id, sender_name, amount, target_account, file_base64 } = req.body;
  if (!tx_id || !file_base64) return res.status(400).json({ message: 'tx_id dan file_base64 diperlukan' });

  // find transaction
  db.query('SELECT id, tx_id, status FROM transactions WHERE tx_id = ?', [tx_id], (err, results) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err });
    if (results.length === 0) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });

    // decode base64 (data url may be like data:image/png;base64,....)
    const matches = file_base64.match(/^data:(image\/(png|jpeg|jpg));base64,(.+)$/);
    let ext = 'png';
    let data = file_base64;
    if (matches) {
      ext = matches[2] === 'jpeg' ? 'jpg' : matches[2];
      data = matches[3];
    } else if (file_base64.startsWith('/9j/')) {
      // maybe raw base64 jpeg
      ext = 'jpg';
    }

    const buffer = Buffer.from(data, 'base64');
    // limit file size to 6MB for safety
    const MAX_BYTES = 6 * 1024 * 1024;
    if (buffer.length > MAX_BYTES) {
      return res.status(400).json({ message: 'File terlalu besar (max 6MB)' });
    }

    const filename = `${tx_id}_${Date.now()}.${ext}`;
    const filepath = path.join(uploadsDir, filename);
    fs.writeFile(filepath, buffer, (err) => {
      if (err) {
        console.error('Gagal menyimpan file bukti:', err);
        return res.status(500).json({ message: 'Gagal menyimpan file' });
      }

      // update transaction meta and status (safe merge)
      const proofUrl = `/uploads/${filename}`;
      db.query('SELECT meta FROM transactions WHERE tx_id = ?', [tx_id], (errSel, rows) => {
        if (errSel) {
          console.error('DB error selecting meta for proof update:', errSel);
          return res.status(500).json({ message: 'DB error' });
        }
        if (!rows || rows.length === 0) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });

          let metaObj = {};
          try {
            const rawMeta = rows[0].meta;
            if (rawMeta) {
              if (Buffer.isBuffer(rawMeta)) {
                const s = rawMeta.toString();
                metaObj = s ? JSON.parse(s) : {};
              } else if (typeof rawMeta === 'string') {
                metaObj = rawMeta ? JSON.parse(rawMeta) : {};
              } else if (typeof rawMeta === 'object') {
                metaObj = rawMeta;
              } else {
                metaObj = {};
              }
            }
          } catch (parseErr) {
            console.warn('Failed to parse existing meta JSON for proof update:', parseErr);
            metaObj = {};
          }

        metaObj.proof_url = proofUrl;
        if (sender_name) metaObj.sender_name = sender_name;
        if (target_account) metaObj.target_account = target_account;
        metaObj.proof_uploaded_at = new Date();

        const newMeta = JSON.stringify(metaObj);
        db.query('UPDATE transactions SET status = ?, meta = ? WHERE tx_id = ?', ['AWAITING_CONFIRMATION', newMeta, tx_id], (errUpd) => {
          if (errUpd) {
            console.error('Gagal update transaksi dengan bukti:', errUpd);
            return res.status(500).json({ message: 'Gagal update transaksi' });
          }

          console.log(`Bukti transfer diterima untuk ${tx_id}, file: ${filename}`);
          return res.json({ message: 'Bukti diterima, menunggu konfirmasi', proof_url: proofUrl });
        });
      });
    });
  });
});

function generatePaymentInstruction(metode, tx_id, amount) {
  // Simple simulated instructions
  if (/VA|Virtual Account|BCA|BNI|Mandiri/i.test(metode)) {
    return {
      type: 'VA',
      bank: metode,
      va_number: '888' + Math.floor(100000 + Math.random() * 900000).toString(),
      amount: amount
    };
  }

  if (/ovo|gopay|shopeepay|dna/i.test(metode.toLowerCase())) {
    return {
      type: 'EWALLET',
      provider: metode,
      deeplink: `https://pay.example.com/${metode}/${tx_id}`
    };
  }

  if (/qris/i.test(metode)) {
    return {
      type: 'QRIS',
      qris_code: 'QR' + Math.floor(100000 + Math.random() * 900000).toString()
    };
  }

  return { type: 'UNKNOWN' };
}

// ==================== PASSWORD RESET ====================
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Request reset: generate token and return reset link (in production email it)
app.post('/forgot-password', (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ message: 'Email required' });

  // check user exists
  db.query('SELECT id FROM users WHERE email = ?', [email], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error' });
    if (!rows.length) return res.status(404).json({ message: 'Email tidak ditemukan' });

    const token = crypto.randomBytes(20).toString('hex');
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 jam

    db.query('INSERT INTO password_resets (email, token_hash, expires_at) VALUES (?, ?, ?)', [email, tokenHash, expiresAt], (err) => {
      if (err) return res.status(500).json({ message: 'DB error' });
      const resetLink = `${req.protocol}://${req.get('host')}/member_gym/reset-password.html?token=${token}&email=${encodeURIComponent(email)}`;
      // In prod: send email. For dev return link to client.
      return res.json({ message: 'Reset token dibuat', resetLink });
    });
  });
});

// POST reset-password: verify token and set new password
app.post('/reset-password', (req, res) => {
  const { email, token, newPassword } = req.body || {};
  if (!email || !token || !newPassword) return res.status(400).json({ message: 'Missing params' });

  const tokenHash = hashToken(token);
  db.query('SELECT id, expires_at, used FROM password_resets WHERE email = ? AND token_hash = ? ORDER BY created_at DESC LIMIT 1', [email, tokenHash], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error' });
    if (!rows.length) return res.status(400).json({ message: 'Token invalid' });
    const row = rows[0];
    if (row.used) return res.status(400).json({ message: 'Token already used' });
    if (new Date(row.expires_at) < new Date()) return res.status(400).json({ message: 'Token expired' });

    // update password in users
    db.query('UPDATE users SET kata_sandi = ? WHERE email = ?', [newPassword, email], (err) => {
      if (err) return res.status(500).json({ message: 'DB error' });
      // mark token used
      db.query('UPDATE password_resets SET used = 1 WHERE email = ? AND token_hash = ?', [email, tokenHash], () => {});
      return res.json({ message: 'Kata sandi berhasil diubah' });
    });
  });
});

// ==================== TUJUAN ====================
app.post("/tujuan", (req, res) => {
  const { email, tujuan, waktu, catatan } = req.body;

  if (!email || !tujuan) {
    return res.status(400).json({ message: "Data tujuan tidak lengkap" });
  }

  const sql = "INSERT INTO tujuan (email, tujuan, waktu, catatan) VALUES (?, ?, ?, ?)";
  db.query(sql, [email, tujuan, waktu, catatan], (err) => {
    if (err) {
      console.error("Error saat menyimpan tujuan:", err.sqlMessage || err);
      return res.status(500).json({ message: "Gagal menyimpan tujuan" });
    }
    res.json({ message: "Tujuan berhasil disimpan!" });
  });
});

// Duplicate route to support static-served pages posting to /member_gym/tujuan
app.post('/member_gym/tujuan', (req, res) => {
  const { email, tujuan, waktu, catatan } = req.body;
  if (!email || !tujuan) {
    return res.status(400).json({ message: 'Data tujuan tidak lengkap' });
  }
  const sql = 'INSERT INTO tujuan (email, tujuan, waktu, catatan) VALUES (?, ?, ?, ?)';
  db.query(sql, [email, tujuan, waktu, catatan], (err) => {
    if (err) {
      console.error('Error saat menyimpan tujuan (member_gym path):', err.sqlMessage || err);
      return res.status(500).json({ message: 'Gagal menyimpan tujuan' });
    }
    res.json({ message: 'Tujuan berhasil disimpan!' });
  });
});

// ==================== UPDATE / TINGKATKAN PAKET ====================
app.post("/update-paket", (req, res) => {
  const { email, paket_baru } = req.body;

  if (!email || !paket_baru) {
    return res.status(400).json({ message: "Data tidak lengkap" });
  }

  const sql = "UPDATE users SET pilih_paket = ? WHERE email = ?";
  db.query(sql, [paket_baru, email], (err, result) => {
    if (err) {
      console.error("Gagal memperbarui paket:", err.sqlMessage || err);
      return res.status(500).json({ message: "Gagal memperbarui paket" });
    }

    console.log(`✅ Paket user ${email} diperbarui menjadi ${paket_baru}`);
    res.json({ message: "Paket berhasil diperbarui" });
  });
});

// ROUTE: UPDATE PAKET
// (Duplicate route removed - using the `/update-paket` handler defined earlier)

// =====================================================
// ROUTE: PERPANJANG PAKET
// =====================================================
app.post('/perpanjang-paket', (req, res) => {
    const { email } = req.body;

    if (!email) {
        console.error('❌ Email tidak dikirim dari frontend');
        return res.status(400).json({ message: 'Email tidak ditemukan.' });
    }

    // Tanggal baru = 1 tahun dari sekarang
    const newExpiryDate = new Date();
    newExpiryDate.setFullYear(newExpiryDate.getFullYear() + 1);
    const formattedDate = newExpiryDate.toISOString().split('T')[0];

    const sql = `UPDATE users SET berlaku_hingga = ? WHERE email = ?`;
    db.query(sql, [formattedDate, email], (err, result) => {
        if (err) {
            console.error('❌ Gagal memperpanjang paket:', err.sqlMessage);
            return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
        }

        if (result.affectedRows === 0) {
            console.warn('⚠️ Pengguna tidak ditemukan di database:', email);
            return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
        }

        console.log(`✅ Paket ${email} diperpanjang hingga ${formattedDate}`);
        res.json({ message: `Paket berhasil diperpanjang hingga ${formattedDate}` });
    });
});

// Jalankan server
app.listen(3000, () => {
    console.log('Server berjalan di http://localhost:3000');
});

