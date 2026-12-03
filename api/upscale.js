// ============================================
// ZAMIL ENHANCE - Client-Side Canvas Upscaling
// ============================================

// --- KONFIGURASI (HANYA CLOUDINARY YANG DIBUTUHKAN DI SINI) ---
const CLOUDINARY_CLOUD_NAME = 'cfx1m6ma';
const CLOUDINARY_UPLOAD_PRESET = 'zamil_enhance';
const STORAGE_KEY = 'zamil_enhance_gallery';

document.addEventListener('DOMContentLoaded', () => {
    initEnhanceWorkspace();
});

function initEnhanceWorkspace() {
    const uploadArea = document.getElementById('uploadArea');
    const imageInput = document.getElementById('imageInput');
    const uploadContent = document.getElementById('uploadContent');
    const imagePreview = document.getElementById('imagePreview');
    const btnRemoveImage = document.getElementById('btnRemoveImage');
    
    const enhanceLevel = document.getElementById('enhanceLevel');
    const levelValue = document.getElementById('levelValue');
    const ratioBtns = document.querySelectorAll('.ratio-btn');
    const btnGenerate = document.getElementById('btnGenerate');
    
    const stateEmpty = document.getElementById('stateEmpty');
    const stateLoading = document.getElementById('stateLoading');
    const stateResult = document.getElementById('stateResult');
    const progressFill = document.getElementById('progressFill');
    const loadingText = document.getElementById('loadingText');
    const btnDownload = document.getElementById('btnDownload');

    const imgBefore = document.getElementById('imgBefore');
    const imgAfter = document.getElementById('imgAfter');
    const imgBeforeContainer = document.getElementById('imgBeforeContainer');
    const comparisonSlider = document.getElementById('comparisonSlider');
    const sliderHandle = document.getElementById('sliderHandle');

    let uploadedFile = null;
    let originalImageUrl = null;
    let upscaledImageUrl = null;

    // --- UI Event Listeners ---
    enhanceLevel.addEventListener('input', function() { levelValue.textContent = this.value; });

    ratioBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            ratioBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });

    uploadArea.addEventListener('click', () => imageInput.click());
    imageInput.addEventListener('change', (e) => { if (e.target.files.length > 0) handleImageUpload(e.target.files[0]); });
    uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.classList.add('dragover'); });
    uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
    uploadArea.addEventListener('drop', (e) => { 
        e.preventDefault(); 
        uploadArea.classList.remove('dragover'); 
        if (e.dataTransfer.files.length > 0) handleImageUpload(e.dataTransfer.files[0]); 
    });

    function handleImageUpload(file) {
        if (!file.type.startsWith('image/')) { alert('Hanya file gambar!'); return; }
        uploadedFile = file;
        const reader = new FileReader();
        reader.onload = (e) => {
            originalImageUrl = e.target.result;
            imagePreview.src = originalImageUrl;
            imagePreview.style.display = 'block';
            uploadContent.style.display = 'none';
            btnRemoveImage.style.display = 'flex';
        };
        reader.readAsDataURL(file);
    }

    btnRemoveImage.addEventListener('click', (e) => {
        e.stopPropagation();
        uploadedFile = null;
        originalImageUrl = null;
        imageInput.value = '';
        imagePreview.style.display = 'none';
        uploadContent.style.display = 'block';
        btnRemoveImage.style.display = 'none';
    });

    // --- LOGIKA UTAMA: CLIENT-SIDE CANVAS UPSCALING ---
    btnGenerate.addEventListener('click', async () => {
        if (!uploadedFile) { alert('Silakan upload gambar terlebih dahulu!'); return; }

        stateEmpty.style.display = 'none';
        stateResult.style.display = 'none';
        stateLoading.style.display = 'block';
        btnGenerate.disabled = true;
        btnDownload.disabled = true;
        progressFill.style.width = '10%';
        loadingText.textContent = 'Mempersiapkan gambar...';

        try {
            const reader = new FileReader();
            reader.readAsDataURL(uploadedFile);
            
            reader.onload = async () => {
                const base64Image = reader.result;
                progressFill.style.width = '30%';
                loadingText.textContent = 'Memproses dengan Canvas AI...';

                // Proses upscale di browser (tanpa API server!)
                const upscaledBase64 = await new Promise((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        const scale = 2; // Upscale 2x
                        canvas.width = img.width * scale;
                        canvas.height = img.height * scale;
                        const ctx = canvas.getContext('2d');
                        
                        // Aktifkan high-quality smoothing
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'high';
                        
                        // Gambar ulang dengan ukuran 2x lebih besar
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        
                        resolve(canvas.toDataURL('image/png', 1.0));
                    };
                    img.onerror = reject;
                    img.src = base64Image;
                });

                progressFill.style.width = '60%';
                loadingText.textContent = 'AI berhasil meningkatkan resolusi...';

                // Ubah hasil Base64 jadi File object buat Cloudinary
                const res = await fetch(upscaledBase64);
                const blob = await res.blob();
                const upscaledFile = new File([blob], 'upscaled_' + uploadedFile.name, { type: 'image/png' });

                progressFill.style.width = '80%';
                loadingText.textContent = 'Menyimpan hasil HD ke Cloud...';

                // Upload ke Cloudinary
                const cloudinaryUrl = await uploadToCloudinary(upscaledFile);
                upscaledImageUrl = cloudinaryUrl;

                saveToGallery(originalImageUrl, upscaledImageUrl, uploadedFile.name);

                progressFill.style.width = '100%';
                setTimeout(() => {
                    stateLoading.style.display = 'none';
                    stateResult.style.display = 'block';
                    btnGenerate.disabled = false;
                    btnDownload.disabled = false;

                    imgBefore.src = originalImageUrl;
                    imgAfter.src = upscaledImageUrl;
                    imgBeforeContainer.style.width = '50%';
                    sliderHandle.style.left = '50%';
                }, 500);
            };
        } catch (error) {
            console.error(error);
            stateLoading.style.display = 'none';
            stateEmpty.style.display = 'block';
            btnGenerate.disabled = false;
            alert('Error: ' + error.message);
        }
    });

    // --- Upload ke Cloudinary ---
    async function uploadToCloudinary(file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

        const response = await fetch('https://api.cloudinary.com/v1_1/' + CLOUDINARY_CLOUD_NAME + '/image/upload', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('Gagal upload ke Cloudinary');
        const data = await response.json();
        return data.secure_url;
    }

    // --- Download Gambar HD ---
    btnDownload.addEventListener('click', () => {
        if (!upscaledImageUrl) return;
        const a = document.createElement('a');
        a.href = upscaledImageUrl;
        a.download = 'zamil-enhance-' + Date.now() + '.png';
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });

    // --- Gallery Riwayat ---
    function saveToGallery(original, upscaled, filename) {
        const gallery = getGallery();
        gallery.unshift({
            id: 'enhance_' + Date.now(),
            original: original,
            upscaled: upscaled,
            filename: filename,
            createdAt: new Date().toISOString()
        });
        if (gallery.length > 20) gallery.pop();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(gallery));
    }

    function getGallery() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) { return []; }
    }

    // --- Comparison Slider ---
    let isDragging = false;
    comparisonSlider.addEventListener('mousedown', () => isDragging = true);
    window.addEventListener('mouseup', () => isDragging = false);
    comparisonSlider.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const rect = comparisonSlider.getBoundingClientRect();
        let x = e.clientX - rect.left;
        x = Math.max(0, Math.min(x, rect.width));
        const percent = (x / rect.width) * 100;
        imgBeforeContainer.style.width = percent + '%';
        sliderHandle.style.left = percent + '%';
    });
}