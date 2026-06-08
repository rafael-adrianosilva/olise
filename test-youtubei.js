const { Innertube, Platform } = require('youtubei.js');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const fs = require('fs');
const { Readable } = require('stream');

// Define o JavaScript evaluator para decifrar as URLs do YouTube
Platform.shim.eval = async (data) => {
  return eval(data.code);
};

ffmpeg.setFfmpegPath(ffmpegPath);

function getVideoId(url) {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

async function test() {
  const url = 'https://www.youtube.com/watch?v=U2IpeDPmjFo';
  const videoId = getVideoId(url);

  try {
    const yt = await Innertube.create();
    const info = await yt.getBasicInfo(videoId);
    console.log('Title:', info.basic_info.title);

    // Baixa o áudio mudando o client para 'ANDROID' ou o padrão
    const webStream = await yt.download(videoId, {
      type: 'audio',
      quality: 'best'
    });
    
    // Converte Web Stream para Node.js Stream
    const nodeStream = Readable.fromWeb(webStream);

    console.log('Starting transcoding...');
    const outStream = fs.createWriteStream('test-output.mp3');

    ffmpeg(nodeStream)
      .audioCodec('libmp3lame')
      .audioBitrate(192)
      .format('mp3')
      .on('error', (err) => {
        console.error('FFmpeg error:', err);
      })
      .on('end', () => {
        console.log('Conversion successful! Saved as test-output.mp3');
      })
      .pipe(outStream);

  } catch (err) {
    console.error('Error:', err);
  }
}

test();
