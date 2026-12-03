// api/upscale.js - Vercel Serverless Function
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

    const HF_TOKEN = process.env.HF_TOKEN;
    console.log('🔑 HF_TOKEN ada:', !!HF_TOKEN);

    // Ubah Base64 jadi Buffer
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, 'base64');
    console.log('📦 Buffer size:', imageBuffer.length, 'bytes');

    // === PAKAI ENDPOINT LAMA HUGGING FACE (MASIH JALAN!) ===
    if (HF_TOKEN) {
      try {
        console.log('🚀 Mencoba Hugging Face (endpoint lama)...');
        
        // Endpoint lama yang masih support model komunitas
        const hfUrl = 'https://api-inference.huggingface.co/models/caidas/swin2SR-classical-sr-x2-64';
        
        const response = await fetch(hfUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${HF_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            inputs: imageBase64,
            parameters: {
              wait_for_model: true
            }
          })
        });

        console.log('📡 HF Response status:', response.status);

        if (response.ok) {
          const resultBuffer = Buffer.from(await response.arrayBuffer());
          console.log('✅ Hugging Face berhasil! Size:', resultBuffer.length);
          
          const base64Result = resultBuffer.toString('base64');
          return res.status(200).json({ 
            success: true, 
            imageBase64: `data:image/png;base64,${base64Result}`,
            service: 'Hugging Face'
          });
        } else {
          const errText = await response.text();
          console.warn('⚠️ HF gagal:', response.status, errText.substring(0, 300));
          
          // Kalau model lagi loading, tunggu dan retry
          if (response.status === 503 && errText.includes('loading')) {
            console.log('⏳ Model lagi loading, tunggu 20 detik...');
            await new Promise(resolve => setTimeout(resolve, 20000));
            
            // Retry sekali lagi
            const retryResponse = await fetch(hfUrl, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${HF_TOKEN}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                inputs: imageBase64,
                parameters: {
                  wait_for_model: true
                }
              })
            });
            
            if (retryResponse.ok) {
              const resultBuffer = Buffer.from(await retryResponse.arrayBuffer());
              console.log('✅ Hugging Face berhasil setelah retry! Size:', resultBuffer.length);
              const base64Result = resultBuffer.toString('base64');
              return res.status(200).json({ 
                success: true, 
                imageBase64: `data:image/png;base64,${base64Result}`,
                service: 'Hugging Face (retry)'
              });
            }
          }
        }
      } catch (err) {
        console.warn('❌ HF error:', err.message);
      }
    }

    return res.status(500).json({ 
      error: 'Hugging Face gagal. Cek log untuk detail.' 
    });

  } catch (error) {
    console.error('💥 Fatal error:', error);
    res.status(500).json({ error: 'Server error: ' + error.message });
  }
}