// ============================================
// ZAMIL CHAT - Live AI + Memori Percakapan
// ============================================

const API_KEY = 'YOUR_GEMINI_API_KEY_HERE';
const MODEL_AI = 'gemini-3.5-flash-lite';

const STORAGE_KEY = 'zamil_chat_sessions';
const CURRENT_SESSION_KEY = 'zamil_current_session';
const MAX_HISTORY = 20; // Batas pesan yang diingat (hemat token)

document.addEventListener('DOMContentLoaded', () => {
    initChat();
});

function initChat() {
    const chatInput = document.getElementById('chatInput');
    const btnSend = document.getElementById('btnSend');
    const chatMessages = document.getElementById('chatMessages');
    const btnUploadImage = document.getElementById('btnUploadImage');
    const btnUploadDoc = document.getElementById('btnUploadDoc');
    const fileImage = document.getElementById('fileImage');
    const fileDoc = document.getElementById('fileDoc');
    const uploadPreview = document.getElementById('uploadPreview');
    const previewItems = document.getElementById('previewItems');
    const clearUploadBtn = document.getElementById('clearUploadBtn');
    const newChatBtn = document.getElementById('newChatBtn');

    let uploadedFiles = [];
    let currentSessionId = null;
    let conversationHistory = []; // INI YANG BARU: memori percakapan

    // --- AUTO-RESIZE TEXTAREA ---
    chatInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
        btnSend.disabled = this.value.trim() === '' && uploadedFiles.length === 0;
    });

    // --- LOAD SESSION ---
    loadCurrentSession();

    // --- SEND MESSAGE ---
    btnSend.addEventListener('click', sendMessage);

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    async function sendMessage() {
        const text = chatInput.value.trim();

        if (text === '' && uploadedFiles.length === 0) return;

        if (!currentSessionId) {
            createNewSession(text);
        }

        // Tampilkan pesan user
        addUserMessage(text, uploadedFiles);

        // Simpan ke history (untuk API)
        const userParts = [];
        if (text) {
            userParts.push({ text: text });
        }
        for (const file of uploadedFiles) {
            if (file.type.startsWith('image/')) {
                const base64Data = await readFileAsBase64(file);
                userParts.push({
                    inlineData: {
                        mimeType: file.type,
                        data: base64Data.split(',')[1]
                    }
                });
            } else if (file.type.includes('pdf') || file.type.includes('text')) {
                userParts.push({ text: '[Dokumen: ' + file.name + ']' });
            }
        }
        conversationHistory.push({ role: 'user', parts: userParts });

        // Simpan ke session (untuk UI)
        saveUserMessage(text, uploadedFiles);

        // Reset input
        chatInput.value = '';
        chatInput.style.height = 'auto';
        btnSend.disabled = true;
        const currentFiles = [...uploadedFiles];
        uploadedFiles = [];
        uploadPreview.style.display = 'none';
        previewItems.innerHTML = '';

        updateSessionTitle(text);
        showTypingIndicator();

        try {
            const aiResponse = await callGeminiAPI();
            removeTypingIndicator();
            addAIMessage(aiResponse);

            // Simpan respons AI ke history
            conversationHistory.push({
                role: 'model',
                parts: [{ text: aiResponse }]
            });

            saveAIMessage(aiResponse);
            renderHistoryPanel();
        } catch (error) {
            removeTypingIndicator();
            addAIMessage('⚠️ Maaf Zamil, terjadi kesalahan: ' + error.message + '. Coba lagi nanti.');
            console.error(error);
        }
    }

    // --- CHAT BARU ---
    newChatBtn.addEventListener('click', () => {
        if (chatMessages.children.length > 1 && !confirm('Mulai chat baru? Chat saat ini akan disimpan otomatis.')) {
            return;
        }
        conversationHistory = []; // Reset memori
        createNewSession(null, true);
    });

    // --- CALL GEMINI API (Dengan Memori) ---
    async function callGeminiAPI() {
        const systemPrompt = 'Bertindaklah sebagai ZAMIL AI, asisten profesional dan ramah. ' +
            'ATURAN WAJIB: Jangan gunakan simbol markdown seperti **, #, -, atau backtick. ' +
            'Gunakan spasi, paragraf, dan poin-poin biasa yang rapi dan bersih. ' +
            'Jawab dalam bahasa Indonesia yang natural. ' +
            'Jika user mengupload gambar di pesan sebelumnya, ingatlah gambar itu dan bisa merujuknya.';

        // Ambil history terakhir (MAX_HISTORY pesan)
        const recentHistory = conversationHistory.slice(-MAX_HISTORY);

        // Bangun contents untuk Gemini API
        const contents = [];

        // System prompt sebagai user message pertama
        contents.push({
            role: 'user',
            parts: [{ text: systemPrompt }]
        });
        contents.push({
            role: 'model',
            parts: [{ text: 'Baik, saya ZAMIL AI. Saya akan menjawab dengan rapi dan mengingat percakapan kita.' }]
        });

        // Tambahkan seluruh history percakapan
        contents.push(...recentHistory);

        const payload = { contents: contents };

        const response = await fetch(
            'https://generativelanguage.googleapis.com/v1beta/models/' +
            MODEL_AI + ':generateContent?key=' + GEMINI_API_KEY,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }
        );

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || 'Gagal menghubungi AI');
        }

        const data = await response.json();

        if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) {
            return data.candidates[0].content.parts[0].text;
        } else {
            return 'Maaf, saya tidak dapat menghasilkan jawaban saat ini.';
        }
    }

    // --- FUNGSI RIWAYAT ---
    function getAllSessions() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            return [];
        }
    }

    function saveAllSessions(sessions) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    }

    function getCurrentSession() {
        if (!currentSessionId) return null;
        const sessions = getAllSessions();
        return sessions.find(s => s.id === currentSessionId);
    }

    function createNewSession(firstMessage, clearUI = false) {
        const sessions = getAllSessions();
        const newSession = {
            id: 'session_' + Date.now(),
            title: firstMessage ? generateTitle(firstMessage) : 'Chat Baru',
            messages: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        sessions.unshift(newSession);
        saveAllSessions(sessions);
        currentSessionId = newSession.id;
        localStorage.setItem(CURRENT_SESSION_KEY, currentSessionId);

        if (clearUI) {
            chatMessages.innerHTML = '';
        }

        renderHistoryPanel();
    }

    function loadSession(sessionId) {
        const sessions = getAllSessions();
        const session = sessions.find(s => s.id === sessionId);
        if (!session) return;

        currentSessionId = sessionId;
        localStorage.setItem(CURRENT_SESSION_KEY, sessionId);

        // Reset memori
        conversationHistory = [];

        chatMessages.innerHTML = '';

        // Rebuild conversation history dari pesan tersimpan
        session.messages.forEach(msg => {
            if (msg.role === 'user') {
                const parts = [];
                if (msg.text) parts.push({ text: msg.text });
                if (msg.files) {
                    msg.files.forEach(f => {
                        if (f.type && f.type.startsWith('image/') && f.preview) {
                            parts.push({
                                inlineData: {
                                    mimeType: f.type,
                                    data: f.preview.split(',')[1]
                                }
                            });
                        }
                    });
                }
                conversationHistory.push({ role: 'user', parts: parts });
                addUserMessage(msg.text, msg.files || []);
            } else if (msg.role === 'ai') {
                conversationHistory.push({ role: 'model', parts: [{ text: msg.text }] });
                addAIMessage(msg.text);
            }
        });

        if (session.messages.length === 0) {
            showWelcomeMessage();
        }

        renderHistoryPanel();
    }

    function loadCurrentSession() {
        const savedId = localStorage.getItem(CURRENT_SESSION_KEY);
        if (savedId) {
            const sessions = getAllSessions();
            const exists = sessions.find(s => s.id === savedId);
            if (exists) {
                loadSession(savedId);
                return;
            }
        }
        createNewSession(null, true);
        showWelcomeMessage();
    }

    function deleteSession(sessionId, event) {
        if (event) event.stopPropagation();
        if (!confirm('Hapus riwayat chat ini?')) return;

        let sessions = getAllSessions();
        sessions = sessions.filter(s => s.id !== sessionId);
        saveAllSessions(sessions);

        if (currentSessionId === sessionId) {
            currentSessionId = null;
            conversationHistory = [];
            localStorage.removeItem(CURRENT_SESSION_KEY);
            chatMessages.innerHTML = '';
            if (sessions.length > 0) {
                loadSession(sessions[0].id);
            } else {
                createNewSession(null, true);
                showWelcomeMessage();
            }
        }

        renderHistoryPanel();
    }

    function saveUserMessage(text, files) {
        const session = getCurrentSession();
        if (!session) return;

        const fileData = files.map(f => ({
            name: f.name,
            type: f.type,
            preview: f.preview || null
        }));

        session.messages.push({
            role: 'user',
            text: text,
            files: fileData,
            timestamp: new Date().toISOString()
        });

        session.updatedAt = new Date().toISOString();
        saveAllSessions(getAllSessions());
    }

    function saveAIMessage(text) {
        const session = getCurrentSession();
        if (!session) return;

        session.messages.push({
            role: 'ai',
            text: text,
            timestamp: new Date().toISOString()
        });

        session.updatedAt = new Date().toISOString();
        saveAllSessions(getAllSessions());
    }

    function updateSessionTitle(firstMessage) {
        const session = getCurrentSession();
        if (!session) return;

        if (session.title === 'Chat Baru' && firstMessage) {
            session.title = generateTitle(firstMessage);
            saveAllSessions(getAllSessions());
            renderHistoryPanel();
        }
    }

    function generateTitle(text) {
        const clean = text.replace(/\n/g, ' ').trim();
        return clean.length > 30 ? clean.substring(0, 30) + '...' : clean;
    }

    function formatDate(isoString) {
        const date = new Date(isoString);
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'Baru saja';
        if (minutes < 60) return minutes + ' menit lalu';
        if (hours < 24) return hours + ' jam lalu';
        if (days < 7) return days + ' hari lalu';
        return date.toLocaleDateString('id-ID');
    }

    function renderHistoryPanel() {
        const oldPanel = document.querySelector('.history-panel');
        if (oldPanel) oldPanel.remove();

        const sessions = getAllSessions();
        const sidebar = document.querySelector('.sidebar');
        const navMenu = sidebar.querySelector('.nav-menu');

        const panel = document.createElement('div');
        panel.className = 'history-panel';

        const title = document.createElement('div');
        title.className = 'history-title';
        title.innerHTML = '<span>RIWAYAT CHAT</span><span>' + sessions.length + '</span>';
        panel.appendChild(title);

        if (sessions.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'empty-history';
            empty.textContent = 'Belum ada riwayat chat';
            panel.appendChild(empty);
        } else {
            sessions.forEach(session => {
                const item = document.createElement('div');
                item.className = 'history-item' + (session.id === currentSessionId ? ' active' : '');

                const textDiv = document.createElement('div');
                textDiv.style.flex = '1';
                textDiv.style.minWidth = '0';

                const textSpan = document.createElement('div');
                textSpan.className = 'history-item-text';
                textSpan.textContent = session.title;

                const dateSpan = document.createElement('div');
                dateSpan.className = 'history-item-date';
                dateSpan.textContent = formatDate(session.updatedAt);

                textDiv.appendChild(textSpan);
                textDiv.appendChild(dateSpan);

                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'btn-delete-history';
                deleteBtn.title = 'Hapus';
                deleteBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
                deleteBtn.addEventListener('click', (e) => deleteSession(session.id, e));

                item.appendChild(textDiv);
                item.appendChild(deleteBtn);

                item.addEventListener('click', () => {
                    if (session.id !== currentSessionId) {
                        loadSession(session.id);
                    }
                });

                panel.appendChild(item);
            });
        }

        navMenu.appendChild(panel);
    }

    function showWelcomeMessage() {
        chatMessages.innerHTML = '<div class="message ai-message">' +
            '<div class="message-avatar ai-avatar">Z</div>' +
            '<div class="message-content">' +
            '<div class="message-text">Halo Zamil! 👋 Saya ZAMIL AI, asisten multimodal kamu.' +
            '<br><br>Saya bisa membantu kamu dengan:' +
            '<br>• 💬 Menjawab pertanyaan & diskusi' +
            '<br>• 🖼️ Menganalisis gambar yang kamu upload' +
            '<br>• 📄 Membaca & merangkum dokumen (PDF/TXT)' +
            '<br><br>Silakan ketik pesan atau upload file untuk memulai!</div>' +
            '</div></div>';
    }

    // --- UTILITIES ---
    function readFileAsBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function addUserMessage(text, files) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message user-message';

        let contentHTML = '';
        files.forEach(file => {
            if (file.type && file.type.startsWith('image/') && file.preview) {
                contentHTML += '<img src="' + file.preview + '" class="message-image" alt="Uploaded">';
            }
        });
        if (text) {
            contentHTML += '<div class="message-text">' + escapeHtml(text) + '</div>';
        }

        messageDiv.innerHTML =
            '<div class="message-avatar user-avatar">Z</div>' +
            '<div class="message-content">' + contentHTML + '</div>';

        chatMessages.appendChild(messageDiv);
        scrollToBottom();
    }

    function addAIMessage(text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai-message';
        messageDiv.innerHTML =
            '<div class="message-avatar ai-avatar">Z</div>' +
            '<div class="message-content">' +
            '<div class="message-text" style="white-space: pre-wrap;">' + escapeHtml(text) + '</div>' +
            '</div>';
        chatMessages.appendChild(messageDiv);
        scrollToBottom();
    }

    function showTypingIndicator() {
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message ai-message';
        typingDiv.id = 'typingIndicator';
        typingDiv.innerHTML =
            '<div class="message-avatar ai-avatar">Z</div>' +
            '<div class="message-content">' +
            '<div class="message-text">' +
            '<div class="typing-indicator">' +
            '<div class="typing-dot"></div>' +
            '<div class="typing-dot"></div>' +
            '<div class="typing-dot"></div>' +
            '</div></div></div>';
        chatMessages.appendChild(typingDiv);
        scrollToBottom();
    }

    function removeTypingIndicator() {
        const typing = document.getElementById('typingIndicator');
        if (typing) typing.remove();
    }

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // --- FILE UPLOAD LOGIC ---
    btnUploadImage.addEventListener('click', () => fileImage.click());
    btnUploadDoc.addEventListener('click', () => fileDoc.click());
    fileImage.addEventListener('change', (e) => handleFileUpload(e.target.files));
    fileDoc.addEventListener('change', (e) => handleFileUpload(e.target.files));

    function handleFileUpload(files) {
        Array.from(files).forEach(file => {
            uploadedFiles.push(file);
            const previewDiv = document.createElement('div');
            previewDiv.className = 'preview-item';
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    file.preview = e.target.result;
                    previewDiv.innerHTML = '<img src="' + e.target.result + '" alt="' + file.name + '">';
                };
                reader.readAsDataURL(file);
            } else {
                previewDiv.innerHTML = '<div class="file-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>';
            }
            previewItems.appendChild(previewDiv);
        });
        uploadPreview.style.display = 'flex';
        btnSend.disabled = false;
    }

    clearUploadBtn.addEventListener('click', () => {
        uploadedFiles = [];
        previewItems.innerHTML = '';
        uploadPreview.style.display = 'none';
        btnSend.disabled = chatInput.value.trim() === '';
    });
}