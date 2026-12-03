// ============================================
// ZAMIL MOTION - Interactive Logic
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initMotionWorkspace();
    console.log('✅ ZAMIL Motion loaded successfully!');
});

function initMotionWorkspace() {
    const promptInput = document.getElementById('promptInput');
    const btnGenerate = document.getElementById('btnGenerate');
    const ratioBtns = document.querySelectorAll('.ratio-btn');
    
    // States
    const stateEmpty = document.getElementById('stateEmpty');
    const stateLoading = document.getElementById('stateLoading');
    const stateResult = document.getElementById('stateResult');
    const progressFill = document.getElementById('progressFill');
    const loadingText = document.getElementById('loadingText');
    
    const btnDownload = document.getElementById('btnDownload');
    const btnShare = document.getElementById('btnShare');

    // --- AUTO RESIZE TEXTAREA (Otomatis turun ke bawah jika teks panjang) ---
    promptInput.addEventListener('input', function() {
        this.style.height = 'auto'; // Reset tinggi ke default dulu
        this.style.height = (this.scrollHeight) + 'px'; // Set tinggi sesuai isi teks
    });

    // --- Aspect Ratio Selection ---
    ratioBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            ratioBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // --- Generate Button Logic ---
    btnGenerate.addEventListener('click', () => {
        const prompt = promptInput.value.trim();
        
        if (!prompt) {
            alert('Silakan masukkan deskripsi video (prompt) terlebih dahulu!');
            promptInput.focus();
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
            'Menganalisis prompt...',
            'Membuat scene layout...',
            'Merender frame video...',
            'Menambahkan efek sinematik...',
            'Finalisasi video...'
        ];
        
        const interval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 100) progress = 100;
            
            progressFill.style.width = `${progress}%`;
            
            // Ubah teks loading berdasarkan progress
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
        stateResult.style.display = 'flex'; // Ubah ke flex agar centering jalan
        
        btnGenerate.disabled = false;
        btnDownload.disabled = false;
        btnShare.disabled = false;
    }
}