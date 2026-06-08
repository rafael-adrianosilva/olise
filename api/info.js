const { Innertube, Platform } = require('youtubei.js');

// Define o interpretador JS necessário para decifrar as assinaturas do YouTube
Platform.shim.eval = async (data) => {
  return eval(data.code);
};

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
    const details = info.basic_info;

    res.json({
      title: details.title || 'Sem título',
      author: details.author || 'Desconhecido',
      duration: details.duration || 0,
      thumbnail: details.thumbnail?.[0]?.url || '',
    });
  } catch (err) {
    console.error('Erro ao buscar info:', err.message);
    res.status(500).json({
      error: 'Não foi possível obter informações do vídeo. Detalhes: ' + err.message,
    });
  }
};
