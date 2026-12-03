// api/upscale.js - Vercel Serverless Function
export const maxDuration = 60; // 60 detik timeout

export default async function handler(req, res) {
  // Hanya izinkan POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Tidak ada gambar yang dikirim' });
    }

    // Ambil API Keys dari Environment Variables
    const HF_TOKEN = process.env.HF_TOKEN;
    const DEEPAI_API_KEY = process.env.DEEPAI_API_KEY;

    console.log('🔑 HF_TOKEN ada:', !!HF_TOKEN);
    console.log('🔑 DEEPAI_API_KEY ada:', !!DEEPAI_API_KEY);

    // Ubah Base64 jadi Buffer
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, 'base64');
    console.log('📦 Buffer size:', imageBuffer.length, 'bytes');

    let upscaledBuffer = null;
    let usedService = '';

    // === METODE 1: HUGGING FACE (Lebih simple, no FormData) ===
    if (HF_TOKEN) {
      try {
        console.log('🚀 Mencoba Hugging Face...');
        const hfUrl = 'https://router.huggingface.co/hf-inference/models/caidas/swin2SR-classical-sr-x2-64';
        
        const response = await fetch(hfUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${HF_TOKEN}`,
            'Content-Type': 'application/octet-stream'
          },
          body: imageBuffer
        });

        console.log('📡 HF Response status:', response.status);

        if (response.ok) {
          upscaledBuffer = Buffer.from(await response.arrayBuffer());
          usedService = 'Hugging Face';
          console.log('✅ Hugging Face berhasil! Size:', upscaledBuffer.length);
        } else {
          const errText = await response.text();
          console.warn('⚠️ HF gagal:', response.status, errText.substring(0, 200));
        }
      } catch (err) {
        console.warn('❌ HF error:', err.message);
      }
    }

    // === METODE 2: DEEPAI (Kalau HF gagal) ===
    if (!upscaledBuffer && DEEPAI_API_KEY) {
      try {
        console.log('🚀 Mencoba DeepAI...');
        
        // DeepAI butuh multipart form data
        // Kita bikin manual boundary
        const boundary = '----ZamilBoundary' + Date.now();
        const fileName = 'image.png';
        
        const bodyParts = [];
        
        // Header untuk file
        bodyParts.push(Buffer.from(`--${boundary}\r\n`));
        bodyParts.push(Buffer.from(`Content-Disposition: form-data; name="image"; filename="${fileName}"\r\n`));
        bodyParts.push(Buffer.from(`Content-Type: image/png\r\n\r\n`));
        bodyParts.push(imageBuffer);
        bodyParts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
        
        const body = Buffer.concat(bodyParts);

        const response = await fetch('https://api.deepai.org/api/torch-srgan', {
          method: 'POST',
          headers: {
            'api-key': DEEPAI_API_KEY,
            'Content-Type': `multipart/form-data; boundary=${boundary}`
          },
          body: body
        });

        console.log('📡 DeepAI Response status:', response.status);

        if (response.ok) {
          const data = await response.json();
          console.log('📦 DeepAI response:', JSON.stringify(data).substring(0, 200));
          
          if (data.output_url) {
            const imgRes = await fetch(data.output_url);
            if (imgRes.ok) {
              upscaledBuffer = Buffer.from(await imgRes.arrayBuffer());
              usedService = 'DeepAI';
              console.log('✅ DeepAI berhasil! Size:', upscaledBuffer.length);
            }
          }
        } else {
          const errText = await response.text();
          console.warn('⚠️ DeepAI gagal:', response.status, errText.substring(0, 200));
        }
      } catch (err) {
        console.warn('❌ DeepAI error:', err.message);
      }
    }

    // === HASIL ===
    if (!upscaledBuffer) {
      return res.status(500).json({ 
        error: 'Semua layanan AI gagal. Cek log Vercel untuk detail.' 
      });
    }

    console.log(`🎉 Berhasil pakai ${usedService}!`);

    // Kirim balik sebagai Base64
    const base64Result = upscaledBuffer.toString('base64');
    res.status(200).json({ 
      success: true, 
      imageBase64: `data:image/png;base64,${base64Result}`,
      service: usedService
    });

  } catch (error) {
    console.error('💥 Fatal error:', error);
    res.status(500).json({ error: 'Server error: ' + error.message });
  }
}