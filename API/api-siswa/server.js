
const express = require("express");
const app = express();
app.use(express.json());

// Enable CORS for all routes
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

const mysql = require('mysql2');
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'fitforce_site'
});

db.connect((err) => {
  if (err) throw err;
  console.log('Connected to MySQL database fitforce_site (mysql2)');
});
// API Register
app.post('/register', (req, res) => {
  const {
    nama_lengkap,
    email,
    nomer_telepon,
    kata_sandi,
    konfirmasi_kata_sandi,
    pilih_paket } = req.body;
  if (!nama_lengkap || !email || !nomer_telepon || !kata_sandi || !konfirmasi_kata_sandi || !pilih_paket) {
    return res.status(400).json({ message: 'Semua field harus diisi' });
  }
  if (kata_sandi !== konfirmasi_kata_sandi) {
    return res.status(400).json({ message: 'Konfirmasi kata sandi tidak cocok' });
  }
  // Cek email sudah terdaftar
  db.query('SELECT * FROM users WHERE email = ?', [email], (err, results) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    if (results.length > 0) {
      return res.status(409).json({ message: 'Email sudah terdaftar' });
    }
    // Insert user baru
    db.query('INSERT INTO users (nama_lengkap, email, nomer_telepon, kata_sandi, pilih_paket) VALUES (?, ?, ?, ?, ?)',
      [nama_lengkap, email, nomer_telepon, kata_sandi, pilih_paket],
      (err, result) => {
        if (err) return res.status(500).json({ message: 'Gagal register', error: err });
        res.json({ message: 'Register berhasil', userId: result.insertId });
      });
  });
});

// API Login
app.post('/login', (req, res) => {
  const { email, kata_sandi } = req.body;
  if (!email || !kata_sandi) {
    return res.status(400).json({ message: 'Email dan kata sandi wajib diisi' });
  }
  db.query('SELECT * FROM users WHERE email = ? AND kata_sandi = ?', [email, kata_sandi], (err, results) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    if (results.length === 0) {
      return res.status(401).json({ message: 'Email atau kata sandi salah' });
    }
    // Jangan kirim kata_sandi ke client
    const user = results[0];
    delete user.kata_sandi;
    res.json({ message: 'Login berhasil', user });
  });
});

let siswa = [
  { id: 1, nama: "Rani", jurusan: "RPL" },
  { id: 2, nama: "Doni", jurusan: "TKJ" }
];

let guru = [
    { id: 1, nama: "Paimen", mapel: "Matematika"},
    { id: 2, nama: "suraten", mapel: "Ipa"}
]
// GET: Menampilkan semua siswa
app.get("/siswa", (req, res) => {
  res.json(siswa);
});

// POST: Menambah siswa baru
app.post("/siswa", (req, res) => {
  const dataBaru = req.body;
  siswa.push(dataBaru);
  res.json({ message: "Data berhasil ditambahkan", data: dataBaru });
});

// PUT: Mengubah data siswa
app.put("/siswa/:id", (req, res) => {
  const id = parseInt(req.params.id);
  const index = siswa.findIndex(s => s.id === id);
  siswa[index] = req.body;
  res.json({ message: "Data berhasil diubah", data: siswa[index] });
});

// DELETE: Menghapus data siswa
app.delete("/siswa/:id", (req, res) => {
  const id = parseInt(req.params.id);
  siswa = siswa.filter(s => s.id !== id);
  res.json({ message: "Data berhasil dihapus" });
});

app.listen(5500, () => console.log("Server berjalan di http://localhost:3000"));