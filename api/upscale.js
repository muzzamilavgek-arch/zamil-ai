// api/upscale.js (Jembatan Anti-CORS)
export default async function handler(req, res) {
  // Hanya izinkan method POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Tidak ada gambar yang dikirim' });
    }

    // Ambil Token dari Environment Variables Vercel (Aman!)
    const HF_TOKEN = process.env.HF_TOKEN;
    const DEEPAI_API_KEY = process.env.DEEPAI_API_KEY;

    // Ubah Base64 jadi Buffer (Binary)
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, 'base64');

    let upscaledBuffer = null;

    // COBA DEEPAI DULU
    if (DEEPAI_API_KEY) {
      try {
        // DeepAI butuh form-data, kita pakai trick FormData dari node-fetch (bawaan Vercel)
        const formData = new FormData();
        const blob = new Blob([imageBuffer], { type: 'image/png' });
        formData.append('image', blob, 'image.png');

        const response = await fetch('https://api.deepai.org/api/torch-srgan', {
          method: 'POST',
          headers: { 'api-key': DEEPAI_API_KEY },
          body: formData
        });

        if (response.ok) {
          const data = await response.json();
          if (data.output_url) {
            const imgRes = await fetch(data.output_url);
            upscaledBuffer = await imgRes.buffer();
          }
        }
      } catch (err) {
        console.warn('DeepAI gagal di server, coba HF...');
      }
    }

    // JIKA DEEPAI GAGAL, COBA HUGGING FACE
    if (!upscaledBuffer && HF_TOKEN) {
      const response = await fetch('https://router.huggingface.co/hf-inference/models/caidas/swin2SR-classical-sr-x2-64', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${HF_TOKEN}`,
          'Content-Type': 'application/octet-stream'
        },
        body: imageBuffer // Kirim langsung binary buffer
      });

      if (response.ok) {
        upscaledBuffer = await response.buffer();
      }
    }

    if (!upscaledBuffer) {
      return res.status(500).json({ error: 'Semua layanan AI gagal memproses gambar.' });
    }

    // Kirim balik hasilnya ke browser sebagai Base64
    const base64Result = upscaledBuffer.toString('base64');
    res.status(200).json({ 
      success: true, 
      imageBase64: `data:image/png;base64,${base64Result}` 
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Terjadi kesalahan di server Vercel.' });
  }
}