// Global State Tracker
let currentQuiz = [];
let currentQuestionIndex = 0;
let selectedOption = null;
let userAnswers = []; // Records user performance per question
let currentQuizId = null; // Holds active DB quiz ID
let activeInputTab = 'pdf'; // 'pdf', 'text', or 'prompt'

// Quiz Session Elapsed Timer State
let quizStartTime = null;
let quizTimerInterval = null;
let quizElapsedSeconds = 0;

// Dynamic API Host Resolution
const getApiBaseUrl = () => {
    if (window.location.protocol.startsWith('http')) {
        const devPorts = ['5500', '3000', '5173'];
        if (window.location.port && devPorts.includes(window.location.port)) {
            return 'http://127.0.0.1:8000';
        }
        return '';
    }
    return 'http://127.0.0.1:8000';
};
const API_BASE_URL = getApiBaseUrl();
let token = localStorage.getItem('token');

// Auth Header Helper
const getHeaders = (contentType = 'application/json') => {
    const headers = {};
    if (contentType) {
        headers['Content-Type'] = contentType;
    }
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
};

// HTML Escape Helper for Safe Dynamic Attributes/Labels
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Format seconds into MM:SS tabular timer
function formatDuration(totalSec) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function startQuizTimer() {
    stopQuizTimer();
    quizStartTime = Date.now();
    quizElapsedSeconds = 0;
    quizTimerInterval = setInterval(() => {
        quizElapsedSeconds = Math.floor((Date.now() - quizStartTime) / 1000);
        const timerEl = document.getElementById('quizElapsedTimer');
        if (timerEl) {
            timerEl.textContent = formatDuration(quizElapsedSeconds);
        }
    }, 1000);
}

function stopQuizTimer() {
    if (quizTimerInterval) {
        clearInterval(quizTimerInterval);
        quizTimerInterval = null;
    }
}

// Format compact date badge from "YYYY-MM-DD HH:MM"
function formatShortDate(dateStr) {
    if (!dateStr) return '';
    const part = String(dateStr).split(' ')[0];
    const segments = part.split('-');
    if (segments.length === 3) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mIdx = parseInt(segments[1], 10) - 1;
        const day = segments[2];
        if (months[mIdx]) return `${months[mIdx]} ${day}`;
    }
    return part;
}

// Compute consecutive active day streak from history + attempts timestamps
function computeStudyStreak(timestamps) {
    if (!timestamps || timestamps.length === 0) return 0;
    const uniqueDays = Array.from(
        new Set(
            timestamps
                .map(ts => String(ts || '').split(' ')[0])
                .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
        )
    ).sort().reverse();

    if (uniqueDays.length === 0) return 0;

    const toDateKey = (d) => d.toISOString().slice(0, 10);
    const localNow = new Date();
    const localToday = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;
    const utcToday = toDateKey(localNow);

    const localYesterdayObj = new Date(localNow.getFullYear(), localNow.getMonth(), localNow.getDate() - 1);
    const localYesterday = `${localYesterdayObj.getFullYear()}-${String(localYesterdayObj.getMonth() + 1).padStart(2, '0')}-${String(localYesterdayObj.getDate()).padStart(2, '0')}`;
    const utcYesterday = toDateKey(new Date(Date.now() - 86400000));

    const latest = uniqueDays[0];
    if (latest !== localToday && latest !== utcToday && latest !== localYesterday && latest !== utcYesterday) {
        return 0;
    }

    let streak = 1;
    let cursor = new Date(`${latest}T00:00:00Z`);
    const daySet = new Set(uniqueDays);

    while (true) {
        cursor = new Date(cursor.getTime() - 86400000);
        const prevKey = toDateKey(cursor);
        if (daySet.has(prevKey)) {
            streak++;
        } else {
            break;
        }
    }
    return streak;
}

// Detect PDF page count in-memory without external dependencies
async function detectPdfPageCount(file) {
    try {
        if (!file || file.size > 12 * 1024 * 1024) return null;
        const buffer = await file.arrayBuffer();
        const raw = new TextDecoder('latin1').decode(new Uint8Array(buffer));
        const pageMatches = raw.match(/\/Type\s*\/Page\b/g);
        if (pageMatches && pageMatches.length > 0) {
            return pageMatches.length;
        }
        const countMatches = Array.from(raw.matchAll(/\/Count\s+(\d+)/g)).map(m => parseInt(m[1], 10)).filter(n => n > 0 && n < 5000);
        if (countMatches.length > 0) {
            return Math.max(...countMatches);
        }
    } catch (e) {
        // Silently ignore if encrypted/compressed streams hide page dictionary markers
    }
    return null;
}

// Answer Normalization
function normalizeAnswer(str) {
    if (!str) return '';
    return String(str)
        .trim()
        .toLowerCase()
        .replace(/^[a-d][\.\)\:]\s*/i, '')
        .replace(/\s+/g, ' ');
}

function isAnswerMatch(optionText, targetAnswer) {
    if (!optionText || !targetAnswer) return false;

    const normOpt = normalizeAnswer(optionText);
    const normTarget = normalizeAnswer(targetAnswer);

    if (normOpt === normTarget) return true;

    const optLetterMatch = String(optionText).trim().match(/^([A-D])[\.\)\:\s]/i);
    const targetLetterMatch = String(targetAnswer).trim().match(/^([A-D])[\.\)\:\s]/i);

    if (optLetterMatch && normTarget.length === 1 && optLetterMatch[1].toLowerCase() === normTarget) {
        return true;
    }
    if (optLetterMatch && targetLetterMatch && optLetterMatch[1].toLowerCase() === targetLetterMatch[1].toLowerCase()) {
        return true;
    }
    if (normOpt.length > 3 && normTarget.length > 3) {
        if (normOpt.includes(normTarget) || normTarget.includes(normOpt)) {
            return true;
        }
    }
    return false;
}

// Update source readiness & parameter pills
function updateSourceReadinessUI() {
    const pill = document.getElementById('sourceReadyPill');
    const configBadge = document.getElementById('activeConfigBadge');
    const numQ = document.getElementById('numQuestions')?.value || '10';
    const diff = (document.getElementById('difficultyLevel')?.value || 'Medium').toUpperCase();

    if (configBadge) {
        configBadge.innerHTML = `<span class="qv-dot-ember"></span><span>${numQ} QUESTIONS • ${diff}</span>`;
    }

    if (!pill) return;

    let isReady = false;
    if (activeInputTab === 'pdf') {
        const fileInput = document.getElementById('pdfFileInput');
        isReady = Boolean(fileInput && fileInput.files && fileInput.files.length > 0);
    } else if (activeInputTab === 'text') {
        const txt = document.getElementById('pastedText')?.value || '';
        isReady = txt.trim().length >= 10;
    } else if (activeInputTab === 'prompt') {
        const prm = document.getElementById('agentPromptInput')?.value || '';
        isReady = prm.trim().length >= 3;
    }

    if (isReady) {
        pill.className = 'qv-pill qv-pill-emerald hidden sm:inline-flex';
        pill.textContent = 'SOURCE READY';
    } else {
        pill.className = 'qv-pill qv-pill-slate hidden sm:inline-flex';
        pill.textContent = 'AWAITING INPUT';
    }
}

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    setupAuthUI();
    setupMobileSidebar();
    setupTabSwitcher();
    setupPDFInput();
    setupTextInput();
    setupPromptInputSuggestions();
    setupConfigListeners();
    setupCreationTriggers();
    setupSidebarHistoryLoader();
    setupSummaryActions();
    updateSourceReadinessUI();

    // Direct history item load when redirected from Analytics Dashboard (/history)
    const directLoadId = localStorage.getItem('activeHistoryItem');
    if (directLoadId) {
        localStorage.removeItem('activeHistoryItem');
        loadHistoryItem(directLoadId);
    }
});

// 1. Setup Auth and Session UI states
function setupAuthUI() {
    const guestBox = document.getElementById('userProfileGuest');
    const userBox = document.getElementById('userProfileUser');
    const profileLetter = document.getElementById('profileLetter');
    const profileUsername = document.getElementById('profileUsername');
    const logoutBtn = document.getElementById('logoutBtn');
    const telemetryAuthMode = document.getElementById('telemetryAuthMode');

    if (token) {
        const username = localStorage.getItem('username') || 'User';
        if (guestBox) guestBox.classList.add('hidden');
        if (userBox) userBox.classList.remove('hidden');
        if (profileUsername) profileUsername.textContent = username;
        if (profileLetter) profileLetter.textContent = username.charAt(0).toUpperCase();
        if (telemetryAuthMode) telemetryAuthMode.textContent = `JWT • ${username.toUpperCase()}`;

        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                localStorage.removeItem('token');
                localStorage.removeItem('username');
                localStorage.removeItem('activeHistoryItem');
                window.location.reload();
            });
        }
    } else {
        if (guestBox) guestBox.classList.remove('hidden');
        if (userBox) userBox.classList.add('hidden');
        if (telemetryAuthMode) telemetryAuthMode.textContent = 'GUEST MODE';
    }
}

// 2. Collapsible Mobile Drawer & Desktop Rail handlers
function setupMobileSidebar() {
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const closeSidebarBtn = document.getElementById('closeSidebarBtn');
    const railCollapseBtn = document.getElementById('railCollapseBtn');
    const topRailToggleBtn = document.getElementById('topRailToggleBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const newSessionBtn = document.getElementById('newSessionBtn');

    const toggleMobileSidebar = () => {
        if (!sidebar || !overlay) return;
        sidebar.classList.toggle('-translate-x-full');
        overlay.classList.toggle('hidden');
    };

    const toggleDesktopRail = () => {
        document.body.classList.toggle('rail-collapsed');
        const collapsed = document.body.classList.contains('rail-collapsed');
        localStorage.setItem('quizverse-rail', collapsed ? 'collapsed' : 'expanded');
    };

    if (hamburgerBtn) hamburgerBtn.addEventListener('click', toggleMobileSidebar);
    if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', toggleMobileSidebar);
    if (overlay) overlay.addEventListener('click', toggleMobileSidebar);
    if (railCollapseBtn) railCollapseBtn.addEventListener('click', toggleDesktopRail);
    if (topRailToggleBtn) topRailToggleBtn.addEventListener('click', toggleDesktopRail);

    // Reset workspace on clicking "+ New Study Session"
    if (newSessionBtn) {
        newSessionBtn.addEventListener('click', () => {
            stopQuizTimer();
            document.getElementById('quizPlayground')?.classList.add('hidden');
            document.getElementById('summaryPlayground')?.classList.add('hidden');

            const pdfInput = document.getElementById('pdfFileInput');
            if (pdfInput) pdfInput.value = '';
            document.getElementById('fileMetaBox')?.classList.add('hidden');
            document.getElementById('filePagesSpan')?.classList.add('hidden');
            document.getElementById('filePagesDivider')?.classList.add('hidden');

            const pastedText = document.getElementById('pastedText');
            if (pastedText) pastedText.value = '';

            const promptInput = document.getElementById('agentPromptInput');
            if (promptInput) promptInput.value = '';

            const charCounter = document.getElementById('textCharCounter');
            if (charCounter) charCounter.textContent = '0 / 50,000 chars';

            document.getElementById('creationPanel')?.classList.remove('hidden');
            updateSourceReadinessUI();

            if (window.innerWidth < 768 && sidebar && !sidebar.classList.contains('-translate-x-full')) {
                toggleMobileSidebar();
            }
        });
    }
}

// 3. Setup Tab selections
function setupTabSwitcher() {
    const tabPdfBtn = document.getElementById('tabPdfBtn');
    const tabTextBtn = document.getElementById('tabTextBtn');
    const tabPromptBtn = document.getElementById('tabPromptBtn');

    const panelPdf = document.getElementById('panelPdf');
    const panelText = document.getElementById('panelText');
    const panelPrompt = document.getElementById('panelPrompt');

    const tabs = [tabPdfBtn, tabTextBtn, tabPromptBtn];
    const panels = [panelPdf, panelText, panelPrompt];

    function activateTab(activeBtn, activePanel, tabName) {
        tabs.forEach(btn => {
            if (btn) btn.classList.remove('qv-tab-active');
        });
        panels.forEach(p => {
            if (p) p.classList.add('hidden');
        });

        if (activeBtn) activeBtn.classList.add('qv-tab-active');
        if (activePanel) activePanel.classList.remove('hidden');

        activeInputTab = tabName;
        updateSourceReadinessUI();
    }

    if (tabPdfBtn) tabPdfBtn.addEventListener('click', () => activateTab(tabPdfBtn, panelPdf, 'pdf'));
    if (tabTextBtn) tabTextBtn.addEventListener('click', () => activateTab(tabTextBtn, panelText, 'text'));
    if (tabPromptBtn) tabPromptBtn.addEventListener('click', () => activateTab(tabPromptBtn, panelPrompt, 'prompt'));
}

// 4. File Input Inline Preview Chip (Name, Size, Page Count when available)
function setupPDFInput() {
    const pdfFileInput = document.getElementById('pdfFileInput');
    const fileMetaBox = document.getElementById('fileMetaBox');
    const fileNameSpan = document.getElementById('fileNameSpan');
    const fileSizeSpan = document.getElementById('fileSizeSpan');
    const filePagesSpan = document.getElementById('filePagesSpan');
    const filePagesDivider = document.getElementById('filePagesDivider');
    const removeFileBtn = document.getElementById('removeFileBtn');

    if (pdfFileInput) {
        pdfFileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) {
                updateSourceReadinessUI();
                return;
            }

            if (fileNameSpan) fileNameSpan.textContent = file.name;
            if (fileSizeSpan) {
                const sizeMb = file.size / (1024 * 1024);
                fileSizeSpan.textContent = sizeMb >= 0.1
                    ? `${sizeMb.toFixed(2)} MB`
                    : `${Math.max(1, Math.round(file.size / 1024))} KB`;
            }
            if (filePagesSpan) filePagesSpan.classList.add('hidden');
            if (filePagesDivider) filePagesDivider.classList.add('hidden');
            if (fileMetaBox) fileMetaBox.classList.remove('hidden');

            updateSourceReadinessUI();

            const pageCount = await detectPdfPageCount(file);
            if (pageCount && filePagesSpan) {
                filePagesSpan.textContent = `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`;
                filePagesSpan.classList.remove('hidden');
                if (filePagesDivider) filePagesDivider.classList.remove('hidden');
            }
        });
    }

    if (removeFileBtn) {
        removeFileBtn.addEventListener('click', () => {
            if (pdfFileInput) pdfFileInput.value = '';
            if (fileMetaBox) fileMetaBox.classList.add('hidden');
            if (filePagesSpan) filePagesSpan.classList.add('hidden');
            if (filePagesDivider) filePagesDivider.classList.add('hidden');
            updateSourceReadinessUI();
        });
    }
}

// 5. Character counter for pasted text area
function setupTextInput() {
    const pastedText = document.getElementById('pastedText');
    const textCharCounter = document.getElementById('textCharCounter');

    if (pastedText) {
        pastedText.addEventListener('input', () => {
            if (textCharCounter) {
                textCharCounter.textContent = `${pastedText.value.length.toLocaleString()} / 50,000 chars`;
            }
            updateSourceReadinessUI();
        });
    }
}

// 6. Prompts suggestion actions
function setupPromptInputSuggestions() {
    const agentPromptInput = document.getElementById('agentPromptInput');
    const suggestionPills = document.querySelectorAll('.prompt-suggest-pill');

    if (agentPromptInput) {
        agentPromptInput.addEventListener('input', updateSourceReadinessUI);
    }

    suggestionPills.forEach(pill => {
        pill.addEventListener('click', () => {
            if (agentPromptInput) {
                agentPromptInput.value = pill.textContent.trim();
                agentPromptInput.focus();
                updateSourceReadinessUI();
            }
        });
    });
}

function setupConfigListeners() {
    document.getElementById('numQuestions')?.addEventListener('change', updateSourceReadinessUI);
    document.getElementById('difficultyLevel')?.addEventListener('change', updateSourceReadinessUI);
}

// 7. Sync Sidebar History Records (with date/score badges) & KPI Telemetry Strip
async function setupSidebarHistoryLoader() {
    const loading = document.getElementById('sidebarHistoryLoading');
    const empty = document.getElementById('sidebarHistoryEmpty');
    const list = document.getElementById('sidebarHistoryList');
    const recordCount = document.getElementById('sidebarRecordCount');

    const kpiQuizzesTaken = document.getElementById('kpiQuizzesTaken');
    const kpiTotalItems = document.getElementById('kpiTotalItems');
    const kpiLastScore = document.getElementById('kpiLastScore');
    const kpiAvgBadge = document.getElementById('kpiAvgBadge');
    const kpiStudyStreak = document.getElementById('kpiStudyStreak');
    const kpiStreakBadge = document.getElementById('kpiStreakBadge');

    if (!token) {
        if (empty) empty.classList.remove('hidden');
        if (list) list.classList.add('hidden');
        if (recordCount) recordCount.textContent = '0';
        if (kpiQuizzesTaken) kpiQuizzesTaken.textContent = '0';
        if (kpiTotalItems) kpiTotalItems.textContent = 'GUEST';
        if (kpiLastScore) kpiLastScore.textContent = '—';
        if (kpiAvgBadge) {
            kpiAvgBadge.className = 'qv-pill qv-pill-slate text-[10px] tabular-nums';
            kpiAvgBadge.textContent = 'SIGN IN';
        }
        if (kpiStudyStreak) kpiStudyStreak.textContent = '0d';
        if (kpiStreakBadge) {
            kpiStreakBadge.className = 'qv-pill qv-pill-slate text-[10px]';
            kpiStreakBadge.textContent = 'GUEST';
        }
        return;
    }

    if (loading) loading.classList.remove('hidden');
    if (empty) empty.classList.add('hidden');

    try {
        const [historyRes, attemptsRes] = await Promise.all([
            fetch(`${API_BASE_URL}/api/history/`, { headers: getHeaders() }),
            fetch(`${API_BASE_URL}/api/attempts/`, { headers: getHeaders() })
        ]);

        if (historyRes.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('username');
            token = null;
            setupAuthUI();
            if (loading) loading.classList.add('hidden');
            return setupSidebarHistoryLoader();
        }
        if (!historyRes.ok) throw new Error('Could not sync history');

        const historyItems = await historyRes.json();
        const attemptsItems = attemptsRes.ok ? await attemptsRes.json() : [];

        if (loading) loading.classList.add('hidden');
        if (recordCount) recordCount.textContent = String(historyItems.length);

        // Map latest attempt score per quiz_id
        const latestScoreByQuiz = {};
        attemptsItems.forEach(att => {
            if (latestScoreByQuiz[att.quiz_id] === undefined) {
                latestScoreByQuiz[att.quiz_id] = att.score;
            }
        });

        // Update KPI Telemetry Strip
        if (kpiQuizzesTaken) kpiQuizzesTaken.textContent = String(attemptsItems.length);
        if (kpiTotalItems) kpiTotalItems.textContent = `${historyItems.length} ${historyItems.length === 1 ? 'set' : 'sets'}`;

        if (attemptsItems.length > 0) {
            const latestScore = attemptsItems[0].score;
            const avgScore = Math.round(attemptsItems.reduce((acc, a) => acc + a.score, 0) / attemptsItems.length);
            if (kpiLastScore) kpiLastScore.textContent = `${latestScore}%`;
            if (kpiAvgBadge) {
                const pillTone = avgScore >= 70 ? 'qv-pill-emerald' : (avgScore >= 40 ? 'qv-pill-amber' : 'qv-pill-rose');
                kpiAvgBadge.className = `qv-pill ${pillTone} text-[10px] tabular-nums`;
                kpiAvgBadge.textContent = `AVG ${avgScore}%`;
            }
        } else {
            if (kpiLastScore) kpiLastScore.textContent = '—';
            if (kpiAvgBadge) {
                kpiAvgBadge.className = 'qv-pill qv-pill-slate text-[10px] tabular-nums';
                kpiAvgBadge.textContent = 'NO RUNS';
            }
        }

        const allTimestamps = [
            ...historyItems.map(h => h.created_at),
            ...attemptsItems.map(a => a.created_at)
        ];
        const streakDays = computeStudyStreak(allTimestamps);
        if (kpiStudyStreak) kpiStudyStreak.textContent = `${streakDays}d`;
        if (kpiStreakBadge) {
            if (streakDays > 0) {
                kpiStreakBadge.className = 'qv-pill qv-pill-amber text-[10px]';
                kpiStreakBadge.textContent = streakDays >= 3 ? 'ON FIRE' : 'ACTIVE';
            } else {
                kpiStreakBadge.className = 'qv-pill qv-pill-slate text-[10px]';
                kpiStreakBadge.textContent = 'READY';
            }
        }

        // Render Sidebar History Items with Date & Score Badges
        if (historyItems.length === 0) {
            if (empty) empty.classList.remove('hidden');
            if (list) list.classList.add('hidden');
        } else {
            if (empty) empty.classList.add('hidden');
            if (list) {
                list.classList.remove('hidden');
                list.innerHTML = historyItems.map(item => {
                    const isQuiz = item.mode === 'quiz';
                    const icon = isQuiz ? 'fa-bolt text-orange-400' : 'fa-book-open text-emerald-400';
                    const shortDate = formatShortDate(item.created_at);
                    const score = latestScoreByQuiz[item.id];

                    let badgeHtml = '';
                    if (isQuiz && score !== undefined) {
                        const tone = score >= 70 ? 'qv-pill-emerald' : (score >= 40 ? 'qv-pill-amber' : 'qv-pill-rose');
                        badgeHtml = `<span class="qv-pill ${tone} text-[10px] py-0 px-1.5 tabular-nums">${score}%</span>`;
                    } else if (isQuiz) {
                        badgeHtml = `<span class="qv-pill qv-pill-slate text-[10px] py-0 px-1.5">QUIZ</span>`;
                    } else {
                        badgeHtml = `<span class="qv-pill qv-pill-slate text-[10px] py-0 px-1.5">GUIDE</span>`;
                    }

                    const safeTitle = escapeHtml(item.title);
                    return `
                        <button type="button" onclick="loadHistoryItem(${item.id})" class="sidebar-history-item w-full text-left px-2.5 py-2 flex items-center gap-2.5 rail-center-collapsed" title="${safeTitle} (${shortDate})">
                            <i class="fas ${icon} text-[11px] flex-shrink-0"></i>
                            <div class="min-w-0 flex-1 rail-hide-collapsed">
                                <div class="text-xs font-medium qv-text-primary truncate">${safeTitle}</div>
                                <div class="flex items-center justify-between gap-1 mt-0.5">
                                    <span class="qv-mono text-[10px] qv-text-muted tabular-nums">${escapeHtml(shortDate)}</span>
                                    ${badgeHtml}
                                </div>
                            </div>
                        </button>
                    `;
                }).join('');
            }
        }
    } catch (err) {
        console.error(err);
        if (loading) loading.classList.add('hidden');
    }
}

// Load a specific historical item from the database on list click
async function loadHistoryItem(itemId) {
    stopQuizTimer();
    document.getElementById('creationPanel')?.classList.add('hidden');
    document.getElementById('quizPlayground')?.classList.add('hidden');
    document.getElementById('summaryPlayground')?.classList.add('hidden');

    try {
        const response = await fetch(`${API_BASE_URL}/api/history/${itemId}`, {
            headers: getHeaders()
        });

        if (!response.ok) throw new Error('Could not load item details');

        const item = await response.json();
        currentQuizId = item.id;

        // Close mobile drawer if active
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        if (window.innerWidth < 768 && sidebar && !sidebar.classList.contains('-translate-x-full')) {
            sidebar.classList.add('-translate-x-full');
            overlay?.classList.add('hidden');
        }

        if (item.mode === 'quiz') {
            currentQuiz = item.content;
            currentQuestionIndex = 0;
            userAnswers = [];
            startQuizTimer();
            displayQuestion();
        } else {
            displaySummary(item.content, item.title);
        }
    } catch (err) {
        alert(err.message || 'Failed to retrieve this item.');
        document.getElementById('creationPanel')?.classList.remove('hidden');
    }
}

// 8. Submit triggers to Backend generators
function setupCreationTriggers() {
    const generateQuizBtn = document.getElementById('generateQuizBtn');
    const generateSummaryBtn = document.getElementById('generateSummaryBtn');

    if (generateQuizBtn) {
        generateQuizBtn.addEventListener('click', () => triggerGeneration('quiz'));
    }
    if (generateSummaryBtn) {
        generateSummaryBtn.addEventListener('click', () => triggerGeneration('summary'));
    }
}

async function triggerGeneration(mode) {
    const numQuestions = document.getElementById('numQuestions').value;
    const difficulty = document.getElementById('difficultyLevel').value;
    const loader = document.getElementById('processingLoader');
    const loaderText = document.getElementById('loaderStatusText');

    const pdfFileInput = document.getElementById('pdfFileInput');
    const pastedText = document.getElementById('pastedText').value;
    const agentPrompt = document.getElementById('agentPromptInput').value;

    let url = '';
    let body = null;
    let headers = {};

    if (activeInputTab === 'pdf') {
        const file = pdfFileInput.files[0];
        if (!file) {
            alert('Please select a PDF document first.');
            return;
        }
        url = `${API_BASE_URL}/upload-pdf/`;
        const formData = new FormData();
        formData.append('file', file);
        formData.append('mode', mode);
        formData.append('num_questions', numQuestions);
        formData.append('difficulty', difficulty);

        body = formData;
        headers = getHeaders(null);
    } else if (activeInputTab === 'text') {
        if (!pastedText.trim()) {
            alert('Please paste study text notes first.');
            return;
        }
        url = `${API_BASE_URL}/api/generate-from-text/`;
        body = JSON.stringify({
            text: pastedText,
            mode: mode,
            num_questions: parseInt(numQuestions, 10),
            difficulty: difficulty
        });
        headers = getHeaders();
    } else if (activeInputTab === 'prompt') {
        if (!agentPrompt.trim()) {
            alert('Please type a topic prompt or choose a suggestion.');
            return;
        }
        url = `${API_BASE_URL}/api/generate-from-prompt/`;
        body = JSON.stringify({
            prompt: agentPrompt,
            mode: mode,
            num_questions: parseInt(numQuestions, 10),
            difficulty: difficulty
        });
        headers = getHeaders();
    }

    if (loader) loader.classList.remove('hidden');
    if (loaderText) {
        loaderText.textContent = mode === 'quiz'
            ? `Synthesizing ${numQuestions} ${difficulty} MCQs...`
            : 'Extracting concepts & structuring study summary...';
    }

    document.getElementById('generateQuizBtn').disabled = true;
    document.getElementById('generateSummaryBtn').disabled = true;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: body
        });

        const data = await response.json();

        if (!response.ok || data.status === 'error') {
            throw new Error(data.message || data.detail || `Server returned code ${response.status}`);
        }

        if (loader) loader.classList.add('hidden');
        document.getElementById('creationPanel').classList.add('hidden');

        currentQuizId = data.quiz_id;

        // Re-sync Sidebar History & KPI Strip
        setupSidebarHistoryLoader();

        if (mode === 'quiz') {
            currentQuiz = data.quiz;
            currentQuestionIndex = 0;
            userAnswers = [];
            startQuizTimer();
            displayQuestion();
        } else {
            const summaryTitle = activeInputTab === 'pdf'
                ? pdfFileInput.files[0].name
                : (activeInputTab === 'prompt' ? agentPrompt : 'Pasted Notes Guide');
            displaySummary(data.summary, summaryTitle);
        }
    } catch (err) {
        alert('Generation Error: ' + err.message);
        console.error(err);
        if (loader) loader.classList.add('hidden');
    } finally {
        document.getElementById('generateQuizBtn').disabled = false;
        document.getElementById('generateSummaryBtn').disabled = false;
    }
}

// 9. Render Study Summary Markdown view
let currentSummaryText = '';
let currentSummaryTitle = '';

function displaySummary(mdContent, title = 'Study Guide') {
    stopQuizTimer();
    currentSummaryText = mdContent;
    currentSummaryTitle = title;

    const summaryPlayground = document.getElementById('summaryPlayground');
    const titleText = document.getElementById('summaryTitleText');
    const mdContainer = document.getElementById('summaryMarkdownContent');

    if (titleText) titleText.textContent = title;

    if (mdContainer) {
        if (window.marked) {
            mdContainer.innerHTML = marked.parse(mdContent);
        } else {
            mdContainer.innerHTML = `<pre class="whitespace-pre-wrap text-xs">${escapeHtml(mdContent)}</pre>`;
        }
    }

    document.getElementById('creationPanel')?.classList.add('hidden');
    document.getElementById('quizPlayground')?.classList.add('hidden');
    if (summaryPlayground) summaryPlayground.classList.remove('hidden');
}

function setupSummaryActions() {
    const copyBtn = document.getElementById('copySummaryBtn');
    const downloadBtn = document.getElementById('downloadSummaryBtn');
    const closeBtn = document.getElementById('closeSummaryBtn');
    const convertToQuizBtn = document.getElementById('convertSummaryToQuizBtn');

    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(currentSummaryText)
                .then(() => {
                    const originalHTML = copyBtn.innerHTML;
                    copyBtn.innerHTML = '<i class="fas fa-check text-emerald-400 text-[11px]"></i><span>Copied</span>';
                    setTimeout(() => { copyBtn.innerHTML = originalHTML; }, 2000);
                })
                .catch(err => console.error('Clipboard copy failed', err));
        });
    }

    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const element = document.getElementById('summaryMarkdownContent');
            if (!element) return;

            const opt = {
                margin: 0.5,
                filename: `${currentSummaryTitle.replace(/[\s\.\:\/\\]+/g, '_')}_summary.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
            };

            // High-contrast light container for crisp print PDF export
            const tempContainer = document.createElement('div');
            tempContainer.style.padding = '24px';
            tempContainer.style.color = '#0f172a';
            tempContainer.style.backgroundColor = '#ffffff';
            tempContainer.style.fontFamily = 'Inter, sans-serif';
            tempContainer.style.fontSize = '13px';
            tempContainer.style.lineHeight = '1.65';

            const pdfTitle = document.createElement('h1');
            pdfTitle.textContent = currentSummaryTitle;
            pdfTitle.style.marginBottom = '16px';
            pdfTitle.style.borderBottom = '2px solid #e2e8f0';
            pdfTitle.style.paddingBottom = '10px';
            pdfTitle.style.fontSize = '20px';
            pdfTitle.style.fontWeight = '700';
            pdfTitle.style.color = '#c2410c';
            tempContainer.appendChild(pdfTitle);

            const contentDiv = document.createElement('div');
            contentDiv.innerHTML = element.innerHTML;
            contentDiv.querySelectorAll('*').forEach(node => {
                node.style.color = '#1e293b';
            });
            tempContainer.appendChild(contentDiv);

            if (window.html2pdf) {
                window.html2pdf().set(opt).from(tempContainer).save();
            } else {
                const blob = new Blob([currentSummaryText], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${currentSummaryTitle.replace(/[\s\.\:\/\\]+/g, '_')}_summary.txt`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            document.getElementById('summaryPlayground')?.classList.add('hidden');
            document.getElementById('creationPanel')?.classList.remove('hidden');
        });
    }

    if (convertToQuizBtn) {
        convertToQuizBtn.addEventListener('click', () => {
            document.getElementById('summaryPlayground')?.classList.add('hidden');
            activeInputTab = 'text';
            const pastedEl = document.getElementById('pastedText');
            if (pastedEl) pastedEl.value = currentSummaryText;
            updateSourceReadinessUI();
            triggerGeneration('quiz');
        });
    }
}

// 10. Render Active Quiz Question Playboard (High-Density Obsidian Telemetry Card)
function displayQuestion() {
    selectedOption = null;

    const quizCard = document.getElementById('quizPlayground');
    if (!quizCard) return;

    quizCard.classList.remove('hidden');

    const total = currentQuiz.length;
    const idx = currentQuestionIndex;
    const progressPct = Math.round(((idx + 1) / total) * 100);
    const isLastQuestion = idx === total - 1;
    const nextBtnText = isLastQuestion ? 'Finish Assessment' : 'Next Question →';

    quizCard.innerHTML = `
        <div class="qv-card overflow-hidden flex flex-col">
            <!-- Top Ember Progress Hairline -->
            <div class="w-full h-1 bg-white/5">
                <div class="h-full bg-gradient-to-r from-orange-600 to-amber-400 transition-all duration-300" style="width: ${progressPct}%"></div>
            </div>

            <div class="p-5 sm:p-6 flex flex-col">
                <!-- Telemetry Header Bar -->
                <div class="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b qv-divider">
                    <div class="flex items-center gap-2">
                        <span class="qv-pill qv-pill-ember"><span class="qv-dot-ember"></span><span>ACTIVE QUIZ</span></span>
                        <span id="questionTracker" class="qv-mono text-xs font-semibold qv-text-secondary tabular-nums"></span>
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="qv-pill qv-pill-slate tabular-nums">
                            <i class="far fa-clock text-[10px]"></i>
                            <span id="quizElapsedTimer" class="qv-mono">${formatDuration(quizElapsedSeconds)}</span>
                        </span>
                    </div>
                </div>

                <!-- Question Stem -->
                <h2 id="questionText" class="quiz-question text-base sm:text-lg font-bold mb-5 leading-snug"></h2>

                <!-- Option Rows -->
                <div id="optionsContainer" class="space-y-2.5 mb-5"></div>

                <!-- Action Controls -->
                <div class="flex flex-col sm:flex-row gap-2.5 pt-4 border-t qv-divider">
                    <button id="explainBtn" type="button" class="qv-btn-ghost flex-1 h-10 px-4 text-xs font-semibold flex items-center justify-center gap-2">
                        <i class="fas fa-wand-magic-sparkles text-orange-400 text-[11px]"></i>
                        <span>Explain Answer (SSE)</span>
                    </button>
                    <button id="nextBtn" type="button" class="qv-btn-primary flex-1 h-10 px-4 text-xs font-semibold hidden">
                        ${nextBtnText}
                    </button>
                </div>

                <!-- Streamed SSE Smart Tutor Panel -->
                <div id="explanationBox" class="p-4 mt-4 hidden">
                    <div class="flex items-center justify-between gap-2 mb-2">
                        <span class="qv-label flex items-center gap-1.5">
                            <i class="fas fa-terminal text-orange-400"></i>
                            <span>Smart Tutor • Explanation Stream</span>
                        </span>
                        <span id="sseExplainBadge" class="qv-pill qv-pill-emerald text-[10px]">SSE LIVE</span>
                    </div>
                    <p id="explanationText" class="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap"></p>
                </div>
            </div>
        </div>
    `;

    const trackerEl = document.getElementById('questionTracker');
    const questionEl = document.getElementById('questionText');
    const optionsContainer = document.getElementById('optionsContainer');
    const explainBtn = document.getElementById('explainBtn');
    const nextBtn = document.getElementById('nextBtn');

    explainBtn.disabled = true;

    const currentQuestion = currentQuiz[currentQuestionIndex];

    if (trackerEl) {
        trackerEl.textContent = `Q ${String(currentQuestionIndex + 1).padStart(2, '0')} / ${String(currentQuiz.length).padStart(2, '0')}`;
    }
    if (questionEl) questionEl.textContent = currentQuestion.question;

    const optionLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
    currentQuestion.options.forEach((option, optIdx) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'option-btn w-full text-left px-3.5 py-3 text-xs sm:text-sm font-medium flex justify-between items-center gap-3';

        const leftWrap = document.createElement('div');
        leftWrap.className = 'flex items-center gap-3 min-w-0';

        const keyBadge = document.createElement('kbd');
        keyBadge.className = 'qv-mono text-[11px] font-semibold w-6 h-6 rounded-md qv-well flex items-center justify-center flex-shrink-0 qv-text-muted';
        keyBadge.textContent = optionLetters[optIdx] || String(optIdx + 1);

        const textSpan = document.createElement('span');
        textSpan.className = 'option-label-text leading-snug';
        textSpan.textContent = option;

        leftWrap.appendChild(keyBadge);
        leftWrap.appendChild(textSpan);
        button.appendChild(leftWrap);

        button.addEventListener('click', () => handleOptionSelection(button, option, optionsContainer, explainBtn, nextBtn));
        optionsContainer.appendChild(button);
    });

    explainBtn.addEventListener('click', () => triggerExplanationStream());

    nextBtn.addEventListener('click', () => {
        const correctAnswer = currentQuestion.answer || currentQuestion.correct_answer;
        const isCorrect = isAnswerMatch(selectedOption, correctAnswer);

        userAnswers[currentQuestionIndex] = {
            question: currentQuestion.question,
            options: currentQuestion.options,
            selected: selectedOption,
            correct: correctAnswer,
            isCorrect: isCorrect
        };

        if (currentQuestionIndex < currentQuiz.length - 1) {
            currentQuestionIndex++;
            displayQuestion();
        } else {
            renderQuizSummary();
        }
    });
}

function handleOptionSelection(selectedButton, optionValue, optionsContainer, explainBtn, nextBtn) {
    if (selectedOption !== null) return;

    const currentQuestion = currentQuiz[currentQuestionIndex];
    selectedOption = optionValue;

    if (explainBtn) explainBtn.disabled = false;
    if (nextBtn) nextBtn.classList.remove('hidden');

    const correctAnswerValue = currentQuestion.answer || currentQuestion.correct_answer;

    const allButtons = optionsContainer.querySelectorAll('button');
    allButtons.forEach(btn => {
        const textElement = btn.querySelector('.option-label-text') || btn.querySelector('span');
        if (!textElement) return;
        const text = textElement.textContent.trim();

        const isThisCorrect = isAnswerMatch(text, correctAnswerValue);
        const isThisSelected = isAnswerMatch(text, selectedOption);

        const statusGlyph = document.createElement('span');
        statusGlyph.className = 'qv-mono text-xs font-bold flex-shrink-0';

        if (isThisCorrect) {
            btn.className = 'option-btn opt-correct w-full text-left px-3.5 py-3 text-xs sm:text-sm font-semibold flex justify-between items-center gap-3';
            statusGlyph.textContent = '✓ CORRECT';
            btn.appendChild(statusGlyph);
        } else if (isThisSelected) {
            btn.className = 'option-btn opt-incorrect w-full text-left px-3.5 py-3 text-xs sm:text-sm font-semibold flex justify-between items-center gap-3';
            statusGlyph.textContent = '✗ SELECTED';
            btn.appendChild(statusGlyph);
        } else {
            btn.className = 'option-btn opt-dimmed w-full text-left px-3.5 py-3 text-xs sm:text-sm font-normal flex justify-between items-center gap-3';
        }
        btn.disabled = true;
    });
}

// 11. Explanation stream connect (POST SSE via Fetch ReadableStream)
async function triggerExplanationStream() {
    const currentQuestion = currentQuiz[currentQuestionIndex];
    const explanationBox = document.getElementById('explanationBox');
    const explanationText = document.getElementById('explanationText');
    const sseExplainBadge = document.getElementById('sseExplainBadge');
    const topSseText = document.getElementById('sseStatusText');

    if (!selectedOption) return;

    if (explanationBox) explanationBox.classList.remove('hidden');
    if (explanationText) explanationText.textContent = 'Connecting to tutor stream...';
    if (sseExplainBadge) {
        sseExplainBadge.className = 'qv-pill qv-pill-amber text-[10px]';
        sseExplainBadge.textContent = 'STREAMING...';
    }
    if (topSseText) topSseText.textContent = 'SSE STREAMING';

    try {
        const response = await fetch(`${API_BASE_URL}/explain-answer/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question: currentQuestion.question,
                selected_answer: selectedOption
            })
        });

        if (!response.ok) throw new Error('Explanation network request failed');

        if (explanationText) explanationText.textContent = '';

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let leftoverBuffer = '';

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            leftoverBuffer += decoder.decode(value, { stream: true });
            const lines = leftoverBuffer.split('\n');
            leftoverBuffer = lines.pop();

            for (const line of lines) {
                const trimmedLine = line.trim();
                if (trimmedLine.startsWith('data:')) {
                    let tokenChunk = trimmedLine.slice(5);
                    if (tokenChunk.startsWith(' ')) {
                        tokenChunk = tokenChunk.slice(1);
                    }
                    if (tokenChunk && explanationText) {
                        explanationText.textContent += tokenChunk;
                    }
                }
            }
        }
        if (leftoverBuffer.trim().startsWith('data:')) {
            let tokenChunk = leftoverBuffer.trim().slice(5);
            if (tokenChunk.startsWith(' ')) tokenChunk = tokenChunk.slice(1);
            if (tokenChunk && explanationText) explanationText.textContent += tokenChunk;
        }

        if (sseExplainBadge) {
            sseExplainBadge.className = 'qv-pill qv-pill-emerald text-[10px]';
            sseExplainBadge.textContent = 'STREAM COMPLETE';
        }
    } catch (err) {
        if (explanationText) explanationText.textContent = 'Error loading streaming explanation.';
        if (sseExplainBadge) {
            sseExplainBadge.className = 'qv-pill qv-pill-rose text-[10px]';
            sseExplainBadge.textContent = 'STREAM ERROR';
        }
        console.error(err);
    } finally {
        if (topSseText) topSseText.textContent = 'SSE READY';
    }
}

// 12. Render summary results of finished quiz attempts
async function renderQuizSummary() {
    stopQuizTimer();
    const quizCard = document.getElementById('quizPlayground');
    if (!quizCard) return;

    const totalQuestions = currentQuiz.length;
    const correctCount = userAnswers.filter(ans => ans && ans.isCorrect).length;
    const incorrectCount = totalQuestions - correctCount;
    const percentage = Math.round((correctCount / totalQuestions) * 100);

    let feedbackTitle = 'Mastery Achieved';
    let feedbackSub = 'Every question in this assessment set was answered accurately.';
    let scorePillClass = 'qv-pill-emerald';

    if (percentage < 100 && percentage >= 70) {
        feedbackTitle = 'Strong Comprehension';
        feedbackSub = 'Solid accuracy across core concepts. Review any missed items below.';
        scorePillClass = 'qv-pill-emerald';
    } else if (percentage < 70 && percentage >= 40) {
        feedbackTitle = 'Developing Proficiency';
        feedbackSub = 'Inspect the question log below to reinforce missed concepts.';
        scorePillClass = 'qv-pill-amber';
    } else if (percentage < 40) {
        feedbackTitle = 'Needs Active Review';
        feedbackSub = 'Revisit the study summary and retake this set to build retention.';
        scorePillClass = 'qv-pill-rose';
    }

    // Save attempt results persistently in database if logged in
    if (token && currentQuizId) {
        try {
            await fetch(`${API_BASE_URL}/api/save-attempt/`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({
                    quiz_id: currentQuizId,
                    score: percentage,
                    correct_answers: correctCount,
                    total_questions: totalQuestions,
                    attempt_data: JSON.stringify(userAnswers)
                })
            });
            setupSidebarHistoryLoader();
        } catch (err) {
            console.error('Failed to save attempt results:', err);
        }
    }

    const questionsReviewHTML = userAnswers.map((ans, idx) => {
        const isCorrect = Boolean(ans && ans.isCorrect);
        const statusBadge = isCorrect
            ? `<span class="qv-pill qv-pill-emerald text-[10px]">✓ CORRECT</span>`
            : `<span class="qv-pill qv-pill-rose text-[10px]">✗ INCORRECT</span>`;

        return `
            <div class="qv-well p-3.5 text-left">
                <div class="flex justify-between items-start gap-3 mb-2">
                    <h4 class="font-semibold qv-text-primary text-xs sm:text-sm leading-snug">
                        <span class="qv-mono qv-text-muted mr-1.5 tabular-nums">Q${String(idx + 1).padStart(2, '0')}.</span>${escapeHtml(ans ? ans.question : 'Question')}
                    </h4>
                    ${statusBadge}
                </div>
                <div class="space-y-1 text-xs">
                    <p class="qv-text-secondary">
                        <span class="qv-text-muted">Selected:</span>
                        <span class="font-medium ${isCorrect ? 'text-emerald-400' : 'text-rose-400'} ml-1">${escapeHtml(ans && ans.selected ? ans.selected : 'Not Answered')}</span>
                    </p>
                    ${!isCorrect ? `
                        <p class="qv-text-secondary">
                            <span class="qv-text-muted">Correct:</span>
                            <span class="font-medium text-emerald-400 ml-1">${escapeHtml(ans ? ans.correct : '')}</span>
                        </p>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');

    quizCard.innerHTML = `
        <div class="qv-card p-5 sm:p-6 flex flex-col">
            <!-- Top Result Header -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b qv-divider">
                <div>
                    <div class="flex items-center gap-2 mb-1.5">
                        <span class="qv-pill ${scorePillClass}">ASSESSMENT COMPLETE</span>
                        <span class="qv-pill qv-pill-slate tabular-nums qv-mono">${formatDuration(quizElapsedSeconds)}</span>
                    </div>
                    <h2 class="qv-heading text-xl sm:text-2xl font-bold">${feedbackTitle}</h2>
                    <p class="qv-text-secondary text-xs mt-0.5">${feedbackSub}</p>
                </div>
                <div class="qv-well px-5 py-3 text-center flex-shrink-0">
                    <span class="qv-label block">Final Score</span>
                    <span class="text-3xl font-extrabold qv-text-primary tabular-nums">${percentage}%</span>
                </div>
            </div>

            <!-- Telemetry Metrics Strip -->
            <div class="grid grid-cols-3 gap-3 my-5">
                <div class="qv-well p-3 text-center">
                    <span class="qv-label block">Questions</span>
                    <span class="text-lg font-bold qv-text-primary tabular-nums mt-1 block">${totalQuestions}</span>
                </div>
                <div class="qv-well p-3 text-center">
                    <span class="qv-label block">Correct</span>
                    <span class="text-lg font-bold text-emerald-400 tabular-nums mt-1 block">${correctCount}</span>
                </div>
                <div class="qv-well p-3 text-center">
                    <span class="qv-label block">Incorrect</span>
                    <span class="text-lg font-bold text-rose-400 tabular-nums mt-1 block">${incorrectCount}</span>
                </div>
            </div>

            <!-- Itemized Breakdown -->
            <div class="flex items-center justify-between mb-2.5">
                <span class="qv-label">Itemized Response Telemetry</span>
                <span class="qv-mono text-[11px] qv-text-muted tabular-nums">${correctCount}/${totalQuestions} PASSED</span>
            </div>

            <div class="max-h-80 overflow-y-auto pr-1 space-y-2.5 mb-5">
                ${questionsReviewHTML}
            </div>

            <!-- Actions -->
            <div class="flex flex-col sm:flex-row gap-2.5 pt-4 border-t qv-divider">
                <button id="retryBtn" type="button" class="qv-btn-primary flex-1 h-10 px-4 text-xs flex items-center justify-center gap-2">
                    <i class="fas fa-rotate-right text-[11px]"></i>
                    <span>Retake Quiz</span>
                </button>
                <button id="newPdfBtn" type="button" class="qv-btn-ghost flex-1 h-10 px-4 text-xs flex items-center justify-center gap-2">
                    <i class="fas fa-plus text-[11px]"></i>
                    <span>New Study Material</span>
                </button>
            </div>
        </div>
    `;

    document.getElementById('retryBtn')?.addEventListener('click', () => {
        currentQuestionIndex = 0;
        userAnswers = [];
        startQuizTimer();
        displayQuestion();
    });

    document.getElementById('newPdfBtn')?.addEventListener('click', () => {
        currentQuiz = [];
        currentQuestionIndex = 0;
        userAnswers = [];
        currentQuizId = null;

        quizCard.classList.add('hidden');
        document.getElementById('creationPanel')?.classList.remove('hidden');
    });
}
