// api/upscale.js - Vercel Serverless Function (Replicate Real-ESRGAN)
export const maxDuration = 60;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Tidak ada gambar yang dikirim' });
    }

    const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN;
    console.log('🔑 REPLICATE_API_TOKEN ada:', !!REPLICATE_API_TOKEN);

    if (!REPLICATE_API_TOKEN) {
      return res.status(500).json({ 
        error: 'REPLICATE_API_TOKEN belum diset di Environment Variables Vercel' 
      });
    }

    // Ubah Base64 jadi Buffer
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, 'base64');
    console.log('📦 Buffer size:', imageBuffer.length, 'bytes');

    // Convert ke data URL untuk Replicate
    const imageDataUrl = `data:image/png;base64,${base64Data}`;

    console.log('🚀 Mencoba Replicate Real-ESRGAN...');
    
    // Buat prediction
    const createResponse = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${REPLICATE_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        version: '42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3873abcd57f241ffd9d34b0',
        input: {
          image: imageDataUrl,
          scale: 2,
          face_enhance: false
        }
      })
    });

    console.log('📡 Replicate create status:', createResponse.status);

    if (!createResponse.ok) {
      const errText = await createResponse.text();
      console.error('❌ Replicate create gagal:', errText);
      return res.status(500).json({ error: 'Replicate create gagal: ' + errText });
    }

    const prediction = await createResponse.json();
    const predictionId = prediction.id;
    console.log('🆔 Prediction ID:', predictionId);

    // Polling sampai selesai (max 60 detik)
    let result = null;
    let attempts = 0;
    const maxAttempts = 30;

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      attempts++;

      const statusResponse = await fetch(`https://api.replicate.com/v1/predictions/${predictionId}`, {
        headers: {
          'Authorization': `Token ${REPLICATE_API_TOKEN}`
        }
      });

      if (!statusResponse.ok) {
        console.warn('⚠️ Status check gagal:', statusResponse.status);
        continue;
      }

      const statusData = await statusResponse.json();
      console.log(`⏳ Attempt ${attempts}/${maxAttempts}: Status = ${statusData.status}`);

      if (statusData.status === 'succeeded') {
        result = statusData.output;
        break;
      } else if (statusData.status === 'failed') {
        console.error('❌ Prediction failed:', statusData.error);
        return res.status(500).json({ error: 'Replicate prediction failed: ' + statusData.error });
      }
    }

    if (!result) {
      return res.status(500).json({ error: 'Replicate prediction timeout setelah 60 detik' });
    }

    console.log('✅ Replicate berhasil! Output:', result);

    // Download hasil upscale
    const imageUrl = Array.isArray(result) ? result[0] : result;
    const imgResponse = await fetch(imageUrl);
    const imgBuffer = Buffer.from(await imgResponse.arrayBuffer());
    
    const base64Result = imgBuffer.toString('base64');
    return res.status(200).json({ 
      success: true, 
      imageBase64: `data:image/png;base64,${base64Result}`,
      service: 'Replicate Real-ESRGAN'
    });

  } catch (error) {
    console.error('💥 Fatal error:', error);
    res.status(500).json({ error: 'Server error: ' + error.message });
  }
}