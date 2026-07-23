// Global State Tracker
let currentQuiz = [];
let currentQuestionIndex = 0;
let selectedOption = null;
let userAnswers = []; // Records user performance per question
let currentQuizId = null; // Holds active DB quiz ID
let activeInputTab = 'pdf'; // 'pdf', 'text', or 'prompt'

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
const token = localStorage.getItem('token');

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

// Answer Normalization
function normalizeAnswer(str) {
    if (!str) return '';
    return String(str)
        .trim()
        .toLowerCase()
        .replace(/^[a-d][\.\)\:]\s*/i, '') // Strips prefixes like "A. ", "A) ", "A: "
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

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    setupAuthUI();
    setupMobileSidebar();
    setupTabSwitcher();
    setupPDFInput();
    setupTextInput();
    setupPromptInputSuggestions();
    setupCreationTriggers();
    setupSidebarHistoryLoader();
    setupSummaryActions();

    // Check if redirecting from history analytics page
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

    if (token) {
        const username = localStorage.getItem('username') || 'User';
        if (guestBox) guestBox.classList.add('hidden');
        if (userBox) userBox.classList.remove('hidden');
        if (profileUsername) profileUsername.textContent = username;
        if (profileLetter) profileLetter.textContent = username.charAt(0).toUpperCase();

        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                localStorage.clear();
                window.location.reload();
            });
        }
    } else {
        if (guestBox) guestBox.classList.remove('hidden');
        if (userBox) userBox.classList.add('hidden');
    }
}

// 2. Collapsible Mobile Sidebar handlers
function setupMobileSidebar() {
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const closeSidebarBtn = document.getElementById('closeSidebarBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const newSessionBtn = document.getElementById('newSessionBtn');

    const toggleSidebar = () => {
        sidebar.classList.toggle('-translate-x-full');
        overlay.classList.toggle('hidden');
    };

    if (hamburgerBtn) hamburgerBtn.addEventListener('click', toggleSidebar);
    if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', toggleSidebar);
    if (overlay) overlay.addEventListener('click', toggleSidebar);

    // Reset workspace on clicking "New Session"
    if (newSessionBtn) {
        newSessionBtn.addEventListener('click', () => {
            // Hide Playgrounds
            document.getElementById('quizPlayground').classList.add('hidden');
            document.getElementById('summaryPlayground').classList.add('hidden');
            
            // Clear inputs
            document.getElementById('pdfFileInput').value = '';
            document.getElementById('fileMetaBox').classList.add('hidden');
            document.getElementById('pastedText').value = '';
            document.getElementById('agentPromptInput').value = '';
            document.getElementById('textCharCounter').textContent = '0 characters';
            
            // Show creation hub
            document.getElementById('creationPanel').classList.remove('hidden');

            // If mobile view, close sidebar
            if (!sidebar.classList.contains('-translate-x-full')) {
                toggleSidebar();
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
            if (btn) {
                btn.classList.remove('border-b-2', 'border-purple-600', 'text-purple-600', 'dark:text-purple-400');
                btn.classList.add('text-gray-400');
            }
        });
        panels.forEach(p => {
            if (p) p.classList.add('hidden');
        });

        if (activeBtn) {
            activeBtn.classList.add('border-b-2', 'border-purple-600', 'text-purple-600', 'dark:text-purple-400');
            activeBtn.classList.remove('text-gray-400');
        }
        if (activePanel) {
            activePanel.classList.remove('hidden');
        }
        activeInputTab = tabName;
    }

    if (tabPdfBtn) tabPdfBtn.addEventListener('click', () => activateTab(tabPdfBtn, panelPdf, 'pdf'));
    if (tabTextBtn) tabTextBtn.addEventListener('click', () => activateTab(tabTextBtn, panelText, 'text'));
    if (tabPromptBtn) tabPromptBtn.addEventListener('click', () => activateTab(tabPromptBtn, panelPrompt, 'prompt'));
}

// 4. File Input Details Renderer
function setupPDFInput() {
    const pdfFileInput = document.getElementById('pdfFileInput');
    const fileMetaBox = document.getElementById('fileMetaBox');
    const fileNameSpan = document.getElementById('fileNameSpan');
    const fileSizeSpan = document.getElementById('fileSizeSpan');
    const removeFileBtn = document.getElementById('removeFileBtn');

    if (pdfFileInput) {
        pdfFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            if (fileNameSpan) fileNameSpan.textContent = file.name;
            if (fileSizeSpan) fileSizeSpan.textContent = (file.size / (1024 * 1024)).toFixed(2) + ' MB';
            if (fileMetaBox) fileMetaBox.classList.remove('hidden');
        });
    }

    if (removeFileBtn) {
        removeFileBtn.addEventListener('click', () => {
            if (pdfFileInput) pdfFileInput.value = '';
            if (fileMetaBox) fileMetaBox.classList.add('hidden');
        });
    }
}

// 5. Character counter for pasted text area
function setupTextInput() {
    const pastedText = document.getElementById('pastedText');
    const textCharCounter = document.getElementById('textCharCounter');

    if (pastedText && textCharCounter) {
        pastedText.addEventListener('input', () => {
            textCharCounter.textContent = `${pastedText.value.length} characters`;
        });
    }
}

// 6. Prompts suggestion actions
function setupPromptInputSuggestions() {
    const agentPromptInput = document.getElementById('agentPromptInput');
    const suggestionPills = document.querySelectorAll('.prompt-suggest-pill');

    suggestionPills.forEach(pill => {
        pill.addEventListener('click', () => {
            if (agentPromptInput) {
                agentPromptInput.value = pill.textContent.trim();
                agentPromptInput.focus();
            }
        });
    });
}

// 7. Sync and fetch sidebar history records
async function setupSidebarHistoryLoader() {
    const loading = document.getElementById('sidebarHistoryLoading');
    const empty = document.getElementById('sidebarHistoryEmpty');
    const list = document.getElementById('sidebarHistoryList');

    if (!token) {
        // Guest mode sidebar settings
        if (empty) empty.classList.remove('hidden');
        if (list) list.classList.add('hidden');
        return;
    }

    if (loading) loading.classList.remove('hidden');
    if (empty) empty.classList.add('hidden');

    try {
        const response = await fetch(`${API_BASE_URL}/api/history/`, {
            headers: getHeaders()
        });

        if (!response.ok) throw new Error("Could not sync history");

        const historyItems = await response.json();

        if (loading) loading.classList.add('hidden');

        if (historyItems.length === 0) {
            if (empty) empty.classList.remove('hidden');
            if (list) list.classList.add('hidden');
        } else {
            if (empty) empty.classList.add('hidden');
            if (list) {
                list.classList.remove('hidden');
                list.innerHTML = historyItems.map(item => {
                    const icon = item.mode === 'quiz' ? 'fa-trophy' : 'fa-book-open';
                    return `
                        <button onclick="loadHistoryItem(${item.id})" class="sidebar-history-item w-full text-left px-3 py-2 rounded-xl text-xs flex items-center gap-2 text-gray-700 dark:text-gray-300 font-medium">
                            <i class="fas ${icon} text-purple-500"></i>
                            <span class="truncate flex-1" title="${item.title}">${item.title}</span>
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
    // Hide UI cards
    document.getElementById('creationPanel').classList.add('hidden');
    document.getElementById('quizPlayground').classList.add('hidden');
    document.getElementById('summaryPlayground').classList.add('hidden');

    // Loader status
    const list = document.getElementById('sidebarHistoryList');
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/history/${itemId}`, {
            headers: getHeaders()
        });

        if (!response.ok) throw new Error("Could not load item details");

        const item = await response.json();
        currentQuizId = item.id;

        // Close mobile drawer if active
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        if (sidebar && !sidebar.classList.contains('-translate-x-full')) {
            sidebar.classList.add('-translate-x-full');
            overlay.classList.add('hidden');
        }

        if (item.mode === 'quiz') {
            currentQuiz = item.content;
            currentQuestionIndex = 0;
            userAnswers = [];
            displayQuestion();
        } else {
            displaySummary(item.content, item.title);
        }

    } catch (err) {
        alert(err.message || "Failed to retrieve this item.");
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

    // Input values
    const pdfFileInput = document.getElementById('pdfFileInput');
    const pastedText = document.getElementById('pastedText').value;
    const agentPrompt = document.getElementById('agentPromptInput').value;

    let url = '';
    let body = null;
    let headers = {};

    if (activeInputTab === 'pdf') {
        const file = pdfFileInput.files[0];
        if (!file) {
            alert("Please select a PDF document first.");
            return;
        }
        url = `${API_BASE_URL}/upload-pdf/`;
        const formData = new FormData();
        formData.append('file', file);
        formData.append('mode', mode);
        formData.append('num_questions', numQuestions);
        formData.append('difficulty', difficulty);
        
        body = formData;
        headers = getHeaders(null); // Let browser boundary set multipart header
    } else if (activeInputTab === 'text') {
        if (!pastedText.trim()) {
            alert("Please paste study text notes first.");
            return;
        }
        url = `${API_BASE_URL}/api/generate-from-text/`;
        body = JSON.stringify({
            text: pastedText,
            mode: mode,
            num_questions: parseInt(numQuestions),
            difficulty: difficulty
        });
        headers = getHeaders();
    } else if (activeInputTab === 'prompt') {
        if (!agentPrompt.trim()) {
            alert("Please type a topic prompt or choose a suggestion.");
            return;
        }
        url = `${API_BASE_URL}/api/generate-from-prompt/`;
        body = JSON.stringify({
            prompt: agentPrompt,
            mode: mode,
            num_questions: parseInt(numQuestions),
            difficulty: difficulty
        });
        headers = getHeaders();
    }

    // Toggle loader
    if (loader) loader.classList.remove('hidden');
    if (loaderText) {
        loaderText.textContent = mode === 'quiz' 
            ? "Extracting concepts & formatting AI quiz..." 
            : "Synthesizing material & drafting structured summary...";
    }
    
    // Disable action buttons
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
            throw new Error(data.message || `Server returned code ${response.status}`);
        }

        // Hide loader & creation panel
        if (loader) loader.classList.add('hidden');
        document.getElementById('creationPanel').classList.add('hidden');

        // Save global quiz database identifier
        currentQuizId = data.quiz_id;

        // Re-sync Sidebar History
        setupSidebarHistoryLoader();

        if (mode === 'quiz') {
            currentQuiz = data.quiz;
            currentQuestionIndex = 0;
            userAnswers = [];
            displayQuestion();
        } else {
            // Study summary guide mode
            const summaryTitle = activeInputTab === 'pdf' ? pdfFileInput.files[0].name : (activeInputTab === 'prompt' ? agentPrompt : "Pasted Notes Guide");
            displaySummary(data.summary, summaryTitle);
        }

    } catch (err) {
        alert("Generation Error: " + err.message);
        console.error(err);
        if (loader) loader.classList.add('hidden');
    } finally {
        document.getElementById('generateQuizBtn').disabled = false;
        document.getElementById('generateSummaryBtn').disabled = false;
    }
}

// 9. Render Study summary Markdown view
let currentSummaryText = ''; // Keep track of text content
let currentSummaryTitle = '';

function displaySummary(mdContent, title = "Study Guide") {
    currentSummaryText = mdContent;
    currentSummaryTitle = title;

    const summaryPlayground = document.getElementById('summaryPlayground');
    const titleText = document.getElementById('summaryTitleText');
    const mdContainer = document.getElementById('summaryMarkdownContent');

    if (titleText) titleText.textContent = title;
    
    // Parse Markdown using marked.js library safely
    if (mdContainer) {
        if (window.marked) {
            mdContainer.innerHTML = marked.parse(mdContent);
        } else {
            // Fallback if marked library fails to resolve CDN
            mdContainer.innerHTML = `<pre class="whitespace-pre-wrap">${mdContent}</pre>`;
        }
    }

    document.getElementById('creationPanel').classList.add('hidden');
    document.getElementById('quizPlayground').classList.add('hidden');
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
                    copyBtn.innerHTML = '<i class="fas fa-check text-green-500"></i> Copied!';
                    setTimeout(() => copyBtn.innerHTML = originalHTML, 2000);
                })
                .catch(err => console.error("Clipboard copy failed", err));
        });
    }

    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const element = document.getElementById('summaryMarkdownContent');
            if (!element) return;

            // Set options for PDF generation
            const opt = {
                margin:       0.5,
                filename:     `${currentSummaryTitle.replace(/[\s\.\:\/\\]+/g, '_')}_summary.pdf`,
                image:        { type: 'jpeg', quality: 0.98 },
                html2canvas:  { scale: 2, useCORS: true },
                jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
            };

            // Create temporary container styled for PDF (light theme, high contrast)
            const tempContainer = document.createElement('div');
            tempContainer.style.padding = '20px';
            tempContainer.style.color = '#111827'; // Dark gray text
            tempContainer.style.backgroundColor = '#ffffff'; // White background
            tempContainer.className = 'prose prose-purple max-w-none text-sm leading-relaxed';

            // Add a title header to the PDF
            const pdfTitle = document.createElement('h1');
            pdfTitle.textContent = currentSummaryTitle;
            pdfTitle.style.marginBottom = '20px';
            pdfTitle.style.borderBottom = '2px solid #e5e7eb';
            pdfTitle.style.paddingBottom = '10px';
            pdfTitle.style.color = '#5b21b6'; // Purple-800 for the header
            tempContainer.appendChild(pdfTitle);

            // Add the summary content
            const contentDiv = document.createElement('div');
            contentDiv.innerHTML = element.innerHTML;
            tempContainer.appendChild(contentDiv);

            // Trigger html2pdf generation
            if (window.html2pdf) {
                window.html2pdf().set(opt).from(tempContainer).save();
            } else {
                // Fallback to text file download if the CDN library failed to load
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
            document.getElementById('summaryPlayground').classList.add('hidden');
            document.getElementById('creationPanel').classList.remove('hidden');
        });
    }

    if (convertToQuizBtn) {
        convertToQuizBtn.addEventListener('click', () => {
            // Hide summary card
            document.getElementById('summaryPlayground').classList.add('hidden');
            
            // Set input values to target pasting text and submit as a quiz
            activeInputTab = 'text';
            document.getElementById('pastedText').value = currentSummaryText;
            
            triggerGeneration('quiz');
        });
    }
}

// 10. Render Active Quiz Question Playboard
function displayQuestion() {
    selectedOption = null;
    
    const quizCard = document.getElementById('quizPlayground');
    if (!quizCard) return;

    quizCard.classList.remove('hidden');

    const isLastQuestion = currentQuestionIndex === currentQuiz.length - 1;
    const nextBtnText = isLastQuestion ? "Finish Quiz 🏆" : "Next Question →";

    quizCard.innerHTML = `
        <div class="bg-white dark:bg-gray-900 rounded-2xl shadow-md p-8 border border-gray-150 dark:border-gray-800 flex flex-col">
            <div class="flex justify-between items-center mb-6">
                <span class="text-xs font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-3 py-1 rounded-full border border-purple-100 dark:border-purple-800">
                    Active Quiz
                </span>
                <span id="questionTracker" class="text-sm font-medium text-gray-500 dark:text-gray-400"></span>
            </div>

            <h2 id="questionText" class="quiz-question text-xl font-bold mb-6 leading-relaxed"></h2>
            
            <div id="optionsContainer" class="space-y-3 mb-6"></div>

            <div class="flex flex-col sm:flex-row gap-3 mt-8 pt-6 border-t border-gray-100 dark:border-gray-850">
                <button id="explainBtn" class="flex-1 bg-purple-100 dark:bg-purple-900/40 hover:bg-purple-200 dark:hover:bg-purple-800/60 text-purple-700 dark:text-purple-300 font-semibold py-3 px-4 rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed">
                    Explain Answer ✨
                </button>
                <button id="nextBtn" class="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-4 rounded-xl transition hidden">
                    ${nextBtnText}
                </button>
            </div>

            <div id="explanationBox" class="bg-purple-50 dark:bg-indigo-950/40 border border-purple-100 dark:border-indigo-900 p-5 rounded-xl mt-6 hidden">
                <h4 class="text-sm font-bold text-purple-900 dark:text-purple-300 mb-2 flex items-center gap-2">
                    <i class="fas fa-robot"></i> AI Explanation
                </h4>
                <p id="explanationText" class="text-sm text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap"></p>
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
    
    if (trackerEl) trackerEl.textContent = `Question ${currentQuestionIndex + 1} of ${currentQuiz.length}`;
    if (questionEl) questionEl.textContent = currentQuestion.question;

    currentQuestion.options.forEach((option) => {
        const button = document.createElement('button');
        button.className = "option-btn w-full text-left p-4 rounded-xl font-medium flex justify-between items-center mb-2";
        button.innerHTML = `<span>${option}</span>`;
        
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
    if (selectedOption !== null) return; // Prevent changing choices

    const currentQuestion = currentQuiz[currentQuestionIndex];
    selectedOption = optionValue;
    
    if (explainBtn) explainBtn.disabled = false;
    if (nextBtn) nextBtn.classList.remove('hidden');

    const correctAnswerValue = currentQuestion.answer || currentQuestion.correct_answer;

    const allButtons = optionsContainer.querySelectorAll('button');
    allButtons.forEach(btn => {
        const textElement = btn.querySelector('span');
        if (!textElement) return;
        const text = textElement.textContent.trim();
        
        const isThisCorrect = isAnswerMatch(text, correctAnswerValue);
        const isThisSelected = isAnswerMatch(text, selectedOption);

        if (isThisCorrect) {
            btn.className = "option-btn opt-correct w-full text-left p-4 rounded-xl font-semibold flex justify-between items-center mb-2";
            btn.innerHTML = `<span>${text}</span><span class="font-bold text-lg">✓</span>`;
        } else if (isThisSelected) {
            btn.className = "option-btn opt-incorrect w-full text-left p-4 rounded-xl font-semibold flex justify-between items-center mb-2";
            btn.innerHTML = `<span>${text}</span><span class="font-bold text-lg">✗</span>`;
        } else {
            btn.className = "option-btn opt-dimmed w-full text-left p-4 rounded-xl font-normal flex justify-between items-center mb-2";
        }
        btn.disabled = true;
    });
}

// 11. Explanation stream connect (SSE)
async function triggerExplanationStream() {
    const currentQuestion = currentQuiz[currentQuestionIndex];
    const explanationBox = document.getElementById('explanationBox');
    const explanationText = document.getElementById('explanationText');

    if (!selectedOption) return;

    if (explanationBox) explanationBox.classList.remove('hidden');
    if (explanationText) explanationText.textContent = 'Generating AI explanation...';

    try {
        const response = await fetch(`${API_BASE_URL}/explain-answer/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question: currentQuestion.question,
                selected_answer: selectedOption
            })
        });

        if (!response.ok) throw new Error("Explanation network request failed");

        if (explanationText) explanationText.textContent = ''; // Clear loading text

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
                    let token = trimmedLine.slice(5);
                    if (token.startsWith(' ')) {
                        token = token.slice(1);
                    }
                    if (token && explanationText) {
                        explanationText.textContent += token;
                    }
                }
            }
        }
        if (leftoverBuffer.trim().startsWith('data:')) {
            let token = leftoverBuffer.trim().slice(5);
            if (token.startsWith(' ')) token = token.slice(1);
            if (token && explanationText) explanationText.textContent += token;
        }
    } catch (err) {
        if (explanationText) explanationText.textContent = "Error loading streaming explanation.";
        console.error(err);
    }
}

// 12. Render summary results of finished quiz attempts
async function renderQuizSummary() {
    const quizCard = document.getElementById('quizPlayground');
    if (!quizCard) return;

    const totalQuestions = currentQuiz.length;
    const correctCount = userAnswers.filter(ans => ans && ans.isCorrect).length;
    const incorrectCount = totalQuestions - correctCount;
    const percentage = Math.round((correctCount / totalQuestions) * 100);

    let feedbackTitle = "🎉 Perfect Score!";
    let feedbackSub = "You mastered all questions in this study set.";
    
    if (percentage < 100 && percentage >= 70) {
        feedbackTitle = "🌟 Great Job!";
        feedbackSub = "You passed with a strong understanding of the material.";
    } else if (percentage < 70) {
        feedbackTitle = "📚 Keep Practicing!";
        feedbackSub = "Review the incorrect questions below to sharpen your knowledge.";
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
            // Update sidebar attempts count indicator
            setupSidebarHistoryLoader();
        } catch (err) {
            console.error("Failed to save attempt results:", err);
        }
    }

    let questionsReviewHTML = userAnswers.map((ans, idx) => {
        const isCorrect = ans && ans.isCorrect;
        const statusBadge = isCorrect 
            ? `<span class="bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-300 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-green-200 dark:border-green-800"><i class="fas fa-check-circle"></i> Correct</span>`
            : `<span class="bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-red-200 dark:border-red-800"><i class="fas fa-times-circle"></i> Incorrect</span>`;

        return `
            <div class="border ${isCorrect ? 'border-green-200 dark:border-green-900/60 bg-green-50/40 dark:bg-green-950/20' : 'border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20'} rounded-xl p-5 mb-4 text-left">
                <div class="flex justify-between items-start gap-4 mb-3">
                    <h4 class="font-bold text-gray-900 dark:text-gray-100 text-base">Q${idx + 1}: ${ans ? ans.question : 'Question'}</h4>
                    ${statusBadge}
                </div>
                
                <div class="space-y-1 text-sm">
                    <p class="${isCorrect ? 'text-green-700 dark:text-green-400 font-semibold' : 'text-red-700 dark:text-red-400 font-semibold'}">
                        Your Answer: <span class="font-medium">${ans && ans.selected ? ans.selected : 'Not Answered'}</span>
                    </p>
                    ${!isCorrect ? `
                        <p class="text-green-700 dark:text-green-400 font-semibold">
                            Correct Answer: <span class="font-medium">${ans ? ans.correct : ''}</span>
                        </p>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');

    quizCard.innerHTML = `
      <div class="bg-white dark:bg-gray-900 rounded-2xl shadow-md p-8 border border-gray-150 dark:border-gray-800 flex flex-col text-center">
            <div class="py-4">
                <div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400 mb-4 text-2xl font-bold border border-purple-200 dark:border-purple-900">
                    ${percentage}%
                </div>

                <h2 class="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">${feedbackTitle}</h2>
                <p class="text-gray-500 dark:text-gray-400 mb-6">${feedbackSub}</p>

                <div class="grid grid-cols-3 gap-4 max-w-md mx-auto mb-8 bg-gray-50 dark:bg-gray-800/60 p-4 rounded-xl border border-gray-150 dark:border-gray-850">
                    <div>
                        <span class="block text-2xl font-bold text-gray-850 dark:text-white">${totalQuestions}</span>
                        <span class="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Questions</span>
                    </div>
                    <div>
                        <span class="block text-2xl font-bold text-green-600 dark:text-green-400">${correctCount}</span>
                        <span class="text-[10px] font-semibold text-green-500 uppercase tracking-wider">Correct</span>
                    </div>
                    <div>
                        <span class="block text-2xl font-bold text-red-600 dark:text-red-400">${incorrectCount}</span>
                        <span class="text-[10px] font-semibold text-red-500 uppercase tracking-wider">Incorrect</span>
                    </div>
                </div>

                <h3 class="text-lg font-bold text-gray-805 dark:text-white text-left mb-4 flex items-center gap-2">
                    <i class="fas fa-list-check text-purple-600"></i> Performance Breakdown
                </h3>

                <div class="max-h-96 overflow-y-auto pr-2 mb-8">
                    ${questionsReviewHTML}
                </div>

                <div class="flex flex-col sm:flex-row gap-4 justify-center">
                    <button id="retryBtn" class="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-6 rounded-xl transition flex-1">
                        Retake Quiz 🔄
                    </button>
                    <button id="newPdfBtn" class="bg-gray-100 dark:bg-gray-850 hover:bg-gray-250 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 font-semibold py-3 px-6 rounded-xl transition flex-1">
                        Upload New Material 📄
                    </button>
                </div>
            </div>
        </div>
    `;

    document.getElementById('retryBtn')?.addEventListener('click', () => {
        currentQuestionIndex = 0;
        userAnswers = [];
        displayQuestion();
    });

    document.getElementById('newPdfBtn')?.addEventListener('click', () => {
        currentQuiz = [];
        currentQuestionIndex = 0;
        userAnswers = [];
        currentQuizId = null;
        
        quizCard.classList.add('hidden');
        document.getElementById('creationPanel').classList.remove('hidden');
    });
}