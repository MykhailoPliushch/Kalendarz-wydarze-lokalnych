const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());


app.get('/api/events', (req, res) => {
  db.all('SELECT * FROM events ORDER BY start', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});


app.post('/api/events', (req, res) => {
  const { title, description, start, end, location } = req.body;
  if (!title || !start || !end) return res.status(400).json({ error: 'title, start, end required' });
  const stmt = db.prepare('INSERT INTO events (title, description, start, end, location) VALUES (?, ?, ?, ?, ?)');
  stmt.run(title, description || null, start, end, location || null, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT * FROM events WHERE id = ?', [this.lastID], (e, row) => {
      if (e) return res.status(500).json({ error: e.message });
      res.json(row);
    });
  });
});


app.put('/api/events/:id', (req, res) => {
  const id = req.params.id;
  const { title, description, start, end, location } = req.body;
  if (!title || !start || !end) return res.status(400).json({ error: 'title, start, end required' });
  db.run(
    'UPDATE events SET title=?, description=?, start=?, end=?, location=? WHERE id=?',
    [title, description || null, start, end, location || null, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'not found' });
      db.get('SELECT * FROM events WHERE id = ?', [id], (e, row) => {
        if (e) return res.status(500).json({ error: e.message });
        res.json(row);
      });
    }
  );
});


app.delete('/api/events/:id', (req, res) => {
  const id = req.params.id;
  db.run('DELETE FROM events WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'not found' });
    res.json({ id: Number(id) });
  });
});


const clientPath = path.join(__dirname, '..', 'client');
app.use(express.static(clientPath));


app.get('*', (req, res) => {
  res.sendFile(path.join(clientPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Events Calendar server listening at http://localhost:${PORT}`);
});