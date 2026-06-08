// ═══════════════════════════════════════════════
// Servidor local de desenvolvimento
// Reutiliza os mesmos handlers das Serverless Functions do Vercel
// ═══════════════════════════════════════════════

const express = require('express');
const path = require('path');

const infoHandler = require('./api/info');
const downloadHandler = require('./api/download');

const app = express();
const PORT = 3000;

// Servir arquivos estáticos
app.use(express.static(path.join(__dirname, 'public')));

// API routes (mesmos handlers do Vercel)
app.get('/api/info', (req, res) => infoHandler(req, res));
app.get('/api/download', (req, res) => downloadHandler(req, res));

app.listen(PORT, () => {
  console.log(`\n🎵 YT2MP3 rodando em http://localhost:${PORT}\n`);
});
