// ============================================
// ZAMIL VOICE - Live TTS + Download MP3 (CORS-Friendly)
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initVoiceWorkspace();
});

function initVoiceWorkspace() {
    const textInput = document.getElementById('textInput');
    const charCount = document.getElementById('charCount');
    const voiceSelect = document.getElementById('voiceSelect');
    const speedSelect = document.getElementById('speedSelect');
    const styleSelect = document.getElementById('styleSelect');
    const btnGenerate = document.getElementById('btnGenerate');
    const btnDownload = document.getElementById('btnDownload');
    const btnPlay = document.getElementById('btnPlay');
    const btnDownloadAudio = document.getElementById('btnDownloadAudio');
    const timeDisplay = document.querySelector('.time-display');

    const stateEmpty = document.getElementById('stateEmpty');
    const stateLoading = document.getElementById('stateLoading');
    const stateResult = document.getElementById('stateResult');
    const progressFill = document.getElementById('progressFill');
    const loadingText = document.getElementById('loadingText');

    const synth = window.speechSynthesis;
    let voices = [];
    let currentUtterance = null;
    let isPlaying = false;
    let isPaused = false;

    let timerInterval = null;
    let elapsedSeconds = 0;
    let estimatedDuration = 0;

    // --- AUTO-RESIZE TEXTAREA ---
    textInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        charCount.textContent = this.value.length + ' / 5000 karakter';
    });

    // --- LOAD VOICES ---
    function loadVoices() {
        voices = synth.getVoices();
        voiceSelect.innerHTML = '';

        const idVoices = voices.filter(v => v.lang.startsWith('id'));
        const enVoices = voices.filter(v => v.lang.startsWith('en'));
        const otherVoices = voices.filter(v => !v.lang.startsWith('id') && !v.lang.startsWith('en'));

        if (idVoices.length > 0) {
            const group = document.createElement('optgroup');
            group.label = '🇮🇩 Bahasa Indonesia';
            idVoices.forEach(v => {
                const opt = document.createElement('option');
                opt.value = voices.indexOf(v);
                opt.textContent = v.name + ' (' + v.lang + ')';
                group.appendChild(opt);
            });
            voiceSelect.appendChild(group);
        }

        if (enVoices.length > 0) {
            const group = document.createElement('optgroup');
            group.label = '🇺🇸 English';
            enVoices.forEach(v => {
                const opt = document.createElement('option');
                opt.value = voices.indexOf(v);
                opt.textContent = v.name + ' (' + v.lang + ')';
                group.appendChild(opt);
            });
            voiceSelect.appendChild(group);
        }

        if (otherVoices.length > 0) {
            const group = document.createElement('optgroup');
            group.label = '🌍 Lainnya';
            otherVoices.forEach(v => {
                const opt = document.createElement('option');
                opt.value = voices.indexOf(v);
                opt.textContent = v.name + ' (' + v.lang + ')';
                group.appendChild(opt);
            });
            voiceSelect.appendChild(group);
        }

        if (idVoices.length > 0) {
            voiceSelect.value = voices.indexOf(idVoices[0]);
        }
    }

    loadVoices();
    if (synth.onvoiceschanged !== undefined) {
        synth.onvoiceschanged = loadVoices;
    }

    // --- ESTIMASI DURASI ---
    function estimateDuration(text, speed) {
        const words = text.trim().split(/\s+/).length;
        const minutes = words / 150;
        const seconds = Math.ceil(minutes * 60 / speed);
        return seconds;
    }

    function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    }

    function updateTimeDisplay() {
        if (timeDisplay) {
            timeDisplay.textContent = formatTime(elapsedSeconds) + ' / ' + formatTime(estimatedDuration);
        }
    }

    function startTimer() {
        elapsedSeconds = 0;
        updateTimeDisplay();
        timerInterval = setInterval(() => {
            elapsedSeconds++;
            updateTimeDisplay();
        }, 1000);
    }

    function stopTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    // --- GENERATE / PLAY ---
    btnGenerate.addEventListener('click', () => {
        const text = textInput.value.trim();
        if (!text) {
            alert('Silakan masukkan teks terlebih dahulu!');
            return;
        }

        const speed = parseFloat(speedSelect.value);
        estimatedDuration = estimateDuration(text, speed);

        stateEmpty.style.display = 'none';
        stateResult.style.display = 'none';
        stateLoading.style.display = 'block';
        btnGenerate.disabled = true;
        btnDownload.disabled = true;
        btnDownloadAudio.disabled = false; // Enable download button
        progressFill.style.width = '0%';

        let progress = 0;
        const steps = ['Menganalisis teks...', 'Memilih suara...', 'Menyiapkan audio...', 'Siap diputar...'];
        const interval = setInterval(() => {
            progress += 25;
            if (progress > 100) progress = 100;
            progressFill.style.width = progress + '%';
            loadingText.textContent = steps[Math.min(Math.floor(progress / 25), steps.length - 1)];
            if (progress === 100) {
                clearInterval(interval);
                setTimeout(() => {
                    stateLoading.style.display = 'none';
                    stateResult.style.display = 'flex';
                    btnGenerate.disabled = false;
                    btnDownload.disabled = false;
                    playAudio(text);
                }, 400);
            }
        }, 200);
    });

    // --- PLAY AUDIO (Web Speech API) ---
    function playAudio(text) {
        if (synth.speaking) synth.cancel();

        currentUtterance = new SpeechSynthesisUtterance(text);

        const voiceIndex = parseInt(voiceSelect.value);
        if (voices[voiceIndex]) {
            currentUtterance.voice = voices[voiceIndex];
        }

        const speed = parseFloat(speedSelect.value);
        currentUtterance.rate = speed;

        const style = styleSelect.value;
        if (style === 'cheerful') {
            currentUtterance.pitch = 1.3;
            currentUtterance.rate = speed * 1.1;
        } else if (style === 'sad') {
            currentUtterance.pitch = 0.7;
            currentUtterance.rate = speed * 0.9;
        } else if (style === 'whisper') {
            currentUtterance.volume = 0.5;
            currentUtterance.pitch = 0.9;
        } else {
            currentUtterance.pitch = 1.0;
        }

        const waveBars = document.querySelectorAll('.wave-bar');

        currentUtterance.onstart = () => {
            isPlaying = true;
            isPaused = false;
            updatePlayButton();
            startTimer();
            if (!window.waveAnimation) {
                window.waveAnimation = setInterval(() => {
                    waveBars.forEach(bar => {
                        bar.style.height = (Math.random() * 80 + 20) + '%';
                        bar.classList.add('active');
                    });
                }, 150);
            }
        };

        currentUtterance.onend = () => {
            isPlaying = false;
            isPaused = false;
            updatePlayButton();
            stopTimer();
            elapsedSeconds = estimatedDuration;
            updateTimeDisplay();
            if (window.waveAnimation) {
                clearInterval(window.waveAnimation);
                window.waveAnimation = null;
            }
            waveBars.forEach(bar => {
                bar.style.height = '30%';
                bar.classList.remove('active');
            });
        };

        currentUtterance.onerror = (e) => {
            console.error('Speech error:', e);
            isPlaying = false;
            isPaused = false;
            updatePlayButton();
            stopTimer();
            if (window.waveAnimation) {
                clearInterval(window.waveAnimation);
                window.waveAnimation = null;
            }
            waveBars.forEach(bar => {
                bar.style.height = '30%';
                bar.classList.remove('active');
            });
        };

        currentUtterance.onpause = () => {
            isPaused = true;
            isPlaying = false;
            updatePlayButton();
            stopTimer();
            if (window.waveAnimation) {
                clearInterval(window.waveAnimation);
                window.waveAnimation = null;
            }
            waveBars.forEach(bar => {
                bar.style.height = '30%';
                bar.classList.remove('active');
            });
        };

        currentUtterance.onresume = () => {
            isPaused = false;
            isPlaying = true;
            updatePlayButton();
            startTimer();
            if (!window.waveAnimation) {
                window.waveAnimation = setInterval(() => {
                    waveBars.forEach(bar => {
                        bar.style.height = (Math.random() * 80 + 20) + '%';
                        bar.classList.add('active');
                    });
                }, 150);
            }
        };

        synth.speak(currentUtterance);
    }

    // --- PLAY/PAUSE BUTTON ---
    btnPlay.addEventListener('click', () => {
        if (isPlaying) {
            synth.pause();
        } else if (isPaused) {
            synth.resume();
        } else {
            const text = textInput.value.trim();
            if (text) {
                const speed = parseFloat(speedSelect.value);
                estimatedDuration = estimateDuration(text, speed);
                stateEmpty.style.display = 'none';
                stateResult.style.display = 'flex';
                playAudio(text);
            } else {
                alert('Silakan masukkan teks terlebih dahulu!');
            }
        }
    });

    function updatePlayButton() {
        if (isPlaying) {
            btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
        } else {
            btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
        }
    }

    // ============================================
    // --- DOWNLOAD MP3 (CORS-Friendly, Multi-Method) ---
    // ============================================
    btnDownloadAudio.addEventListener('click', async () => {
        const text = textInput.value.trim();
        if (!text) {
            alert('Silakan masukkan teks terlebih dahulu!');
            return;
        }

        // Tentukan bahasa
        const voiceIndex = parseInt(voiceSelect.value);
        let lang = 'id';
        if (voices[voiceIndex]) {
            const voiceLang = voices[voiceIndex].lang;
            if (voiceLang.startsWith('en')) lang = 'en';
            else if (voiceLang.startsWith('id')) lang = 'id';
            else lang = voiceLang.split('-')[0];
        }

        // UI loading state
        btnDownloadAudio.disabled = true;
        btnDownloadAudio.classList.add('downloading');
        const originalHTML = btnDownloadAudio.innerHTML;
        btnDownloadAudio.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite"><circle cx="12" cy="12" r="10" stroke-dasharray="30" stroke-dashoffset="10"/></svg><span>Mengunduh...</span>';

        try {
            let audioBlob = null;

            // METODE 1: Google TTS via CORS Proxy
            try {
                audioBlob = await downloadViaGoogleTTS(text, lang);
            } catch (e1) {
                console.warn('Google TTS gagal, coba StreamElements...', e1);
                // METODE 2: StreamElements TTS API (Fallback)
                try {
                    audioBlob = await downloadViaStreamElements(text, lang);
                } catch (e2) {
                    console.error('StreamElements juga gagal:', e2);
                    throw new Error('Semua metode download gagal');
                }
            }

            // Trigger download
            const audioUrl = URL.createObjectURL(audioBlob);
            const a = document.createElement('a');
            a.href = audioUrl;
            a.download = 'zamil-voice-' + Date.now() + '.mp3';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(audioUrl);

            // Success feedback
            btnDownloadAudio.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg><span>Terunduh!</span>';
            setTimeout(() => {
                btnDownloadAudio.innerHTML = originalHTML;
                btnDownloadAudio.disabled = false;
                btnDownloadAudio.classList.remove('downloading');
            }, 2000);

        } catch (error) {
            console.error('Download error:', error);
            alert('Gagal mengunduh MP3. Coba lagi dalam beberapa detik.');
            btnDownloadAudio.innerHTML = originalHTML;
            btnDownloadAudio.disabled = false;
            btnDownloadAudio.classList.remove('downloading');
        }
    });

    // --- METODE 1: Google TTS via CORS Proxy ---
    async function downloadViaGoogleTTS(text, lang) {
        const chunks = splitTextForTTS(text, 200);
        const audioBlobs = [];

        for (const chunk of chunks) {
            const encodedText = encodeURIComponent(chunk);
            const googleUrl = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=' + lang + '&client=tw-ob&q=' + encodedText;
            // Pakai CORS proxy
            const proxyUrl = 'https://corsproxy.io/?' + encodeURIComponent(googleUrl);

            const response = await fetch(proxyUrl, {
                method: 'GET',
                headers: {
                    'Referer': 'https://translate.google.com/'
                }
            });

            if (!response.ok) throw new Error('Google TTS response not OK');
            const blob = await response.blob();
            // Pastikan ini audio, bukan HTML error page
            if (blob.size < 1000) throw new Error('Response terlalu kecil, kemungkinan error');
            audioBlobs.push(blob);
        }

        return new Blob(audioBlobs, { type: 'audio/mpeg' });
    }

    // --- METODE 2: StreamElements TTS API (Fallback) ---
    async function downloadViaStreamElements(text, lang) {
        // Map bahasa ke voice StreamElements
        const voiceMap = {
            'id': 'Gadis',    // Suara Indonesia wanita
            'en': 'Brian',    // Suara English pria
        };
        const voice = voiceMap[lang] || 'Gadis';

        const chunks = splitTextForTTS(text, 500); // StreamElements limit lebih besar
        const audioBlobs = [];

        for (const chunk of chunks) {
            const encodedText = encodeURIComponent(chunk);
            const url = 'https://api.streamelements.com/kappa/v2/speech?voice=' + voice + '&text=' + encodedText;

            const response = await fetch(url);
            if (!response.ok) throw new Error('StreamElements response not OK');
            const blob = await response.blob();
            if (blob.size < 1000) throw new Error('Response terlalu kecil');
            audioBlobs.push(blob);
        }

        return new Blob(audioBlobs, { type: 'audio/mpeg' });
    }

    // --- Split teks untuk TTS ---
    function splitTextForTTS(text, maxLength) {
        if (text.length <= maxLength) return [text];

        const chunks = [];
        let remaining = text;

        while (remaining.length > 0) {
            if (remaining.length <= maxLength) {
                chunks.push(remaining);
                break;
            }

            let splitIndex = remaining.lastIndexOf(' ', maxLength);
            if (splitIndex === -1 || splitIndex < maxLength / 2) {
                splitIndex = maxLength;
            }

            chunks.push(remaining.substring(0, splitIndex).trim());
            remaining = remaining.substring(splitIndex).trim();
        }

        return chunks;
    }

    // Sembunyikan tombol download lama di header
    if (btnDownload) {
        btnDownload.style.display = 'none';
    }
}