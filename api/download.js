const { Innertube, Platform } = require('youtubei.js');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const { Readable } = require('stream');

// Define o interpretador JS necessário para decifrar as assinaturas do YouTube
Platform.shim.eval = async (data) => {
  return eval(data.code);
};

ffmpeg.setFfmpegPath(ffmpegPath);

function getVideoId(url) {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

module.exports = async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  const url = req.query.url;

  if (!url) {
    return res.status(400).json({ error: 'Parâmetro "url" é obrigatório.' });
  }

  const videoId = getVideoId(url);
  if (!videoId) {
    return res.status(400).json({ error: 'URL do YouTube inválida.' });
  }

  try {
    const yt = await Innertube.create();
    const info = await yt.getBasicInfo(videoId);
    const title = (info.basic_info.title || 'audio')
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '') // Remove caracteres inválidos para filename
      .trim()
      .substring(0, 100);

    // Headers para download
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(title)}.mp3"; filename*=UTF-8''${encodeURIComponent(title)}.mp3`
    );

    // Stream de áudio do YouTube
    const webStream = await yt.download(videoId, {
      type: 'audio',
      quality: 'best'
    });

    const nodeStream = Readable.fromWeb(webStream);

    // Tratar erros do stream do YouTube
    nodeStream.on('error', (err) => {
      console.error('Erro no stream do YouTube:', err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Erro ao baixar o áudio do YouTube.' });
      }
    });

    // Converter para MP3 e streamar direto para o cliente
    const ffmpegProcess = ffmpeg(nodeStream)
      .audioCodec('libmp3lame')
      .audioBitrate(192)
      .format('mp3')
      .on('error', (err) => {
        console.error('Erro no FFmpeg:', err.message);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Erro na conversão para MP3.' });
        }
      })
      .on('end', () => {
        console.log(`✅ Conversão concluída: ${title}`);
      });

    // Pipe: YouTube (WebStream -> NodeStream) → FFmpeg → Cliente
    ffmpegProcess.pipe(res, { end: true });

  } catch (err) {
    console.error('Erro geral:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro ao processar o vídeo.' });
    }
  }
};
