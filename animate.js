// ============================================
// ZAMIL ANIMATE - Interactive Logic
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initAnimateWorkspace();
    console.log('✅ ZAMIL Animate loaded successfully!');
});

function initAnimateWorkspace() {
    // Elements
    const uploadArea = document.getElementById('uploadArea');
    const imageInput = document.getElementById('imageInput');
    const uploadContent = document.getElementById('uploadContent');
    const imagePreview = document.getElementById('imagePreview');
    const btnRemoveImage = document.getElementById('btnRemoveImage');
    
    const promptInput = document.getElementById('promptInput');
    const motionIntensity = document.getElementById('motionIntensity');
    const intensityValue = document.getElementById('intensityValue');
    
    const btnGenerate = document.getElementById('btnGenerate');
    
    // States
    const stateEmpty = document.getElementById('stateEmpty');
    const stateLoading = document.getElementById('stateLoading');
    const stateResult = document.getElementById('stateResult');
    const progressFill = document.getElementById('progressFill');
    const loadingText = document.getElementById('loadingText');
    
    const btnDownload = document.getElementById('btnDownload');
    const btnShare = document.getElementById('btnShare');

    let uploadedImage = null;

    // --- AUTO RESIZE TEXTAREA (Sesuai permintaan Zamil) ---
    promptInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
    });

    // --- INTENSITY SLIDER ---
    motionIntensity.addEventListener('input', function() {
        intensityValue.textContent = this.value;
    });

    // --- IMAGE UPLOAD LOGIC ---
    uploadArea.addEventListener('click', () => imageInput.click());

    imageInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleImageUpload(e.target.files[0]);
        }
    });

    // Drag & Drop
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleImageUpload(e.dataTransfer.files[0]);
        }
    });

    function handleImageUpload(file) {
        if (!file.type.startsWith('image/')) {
            alert('Hanya file gambar yang diperbolehkan!');
            return;
        }

        uploadedImage = file;
        const reader = new FileReader();
        
        reader.onload = (e) => {
            imagePreview.src = e.target.result;
            imagePreview.style.display = 'block';
            uploadContent.style.display = 'none';
            btnRemoveImage.style.display = 'flex';
        };
        
        reader.readAsDataURL(file);
    }

    btnRemoveImage.addEventListener('click', (e) => {
        e.stopPropagation(); // Mencegah trigger uploadArea click
        uploadedImage = null;
        imageInput.value = '';
        imagePreview.style.display = 'none';
        uploadContent.style.display = 'block';
        btnRemoveImage.style.display = 'none';
    });

    // --- GENERATE BUTTON LOGIC ---
    btnGenerate.addEventListener('click', () => {
        if (!uploadedImage) {
            alert('Silakan upload gambar terlebih dahulu!');
            return;
        }

        // 1. Ubah UI ke Loading State
        stateEmpty.style.display = 'none';
        stateResult.style.display = 'none';
        stateLoading.style.display = 'block';
        
        btnGenerate.disabled = true;
        btnDownload.disabled = true;
        btnShare.disabled = true;
        progressFill.style.width = '0%';

        // 2. Simulasi Progress Loading
        let progress = 0;
        const loadingSteps = [
            'Menganalisis gambar...',
            'Mendeteksi objek & depth...',
            'Membuat motion path...',
            'Merender frame animasi...',
            'Finalisasi video...'
        ];
        
        const interval = setInterval(() => {
            progress += Math.random() * 12;
            if (progress > 100) progress = 100;
            
            progressFill.style.width = `${progress}%`;
            
            const stepIndex = Math.floor((progress / 100) * loadingSteps.length);
            loadingText.textContent = loadingSteps[Math.min(stepIndex, loadingSteps.length - 1)];

            if (progress === 100) {
                clearInterval(interval);
                setTimeout(showResult, 500);
            }
        }, 400);
    });

    function showResult() {
        stateLoading.style.display = 'none';
        stateResult.style.display = 'flex';
        
        btnGenerate.disabled = false;
        btnDownload.disabled = false;
        btnShare.disabled = false;
    }
}