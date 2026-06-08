const ytdl = require('@distube/ytdl-core');

async function test() {
  const url = 'https://www.youtube.com/watch?v=U2IpeDPmjFo';
  try {
    console.log('Valid URL:', ytdl.validateURL(url));
    const info = await ytdl.getInfo(url);
    console.log('Title:', info.videoDetails.title);
  } catch (err) {
    console.error('Error fetching info:', err);
  }
}

test();
