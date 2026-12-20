# 🌌 Quizverse AI

> **Live Application (Render):** [https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com)  
> **GitHub Repository:** [https://github.com/ParthMore347/QUIZEVERSE_AI](https://github.com/ParthMore347/QUIZEVERSE_AI)  
> **Capstone Alignment:** **UN Sustainable Development Goal 4 (SDG 4) — Quality Education**

Quizverse AI is a full-stack, AI-powered study companion and interactive assessment platform designed to make self-directed learning active, personalized, and accessible. It transforms passive study materials—uploaded PDF textbooks, pasted lecture notes, or custom topic prompts—into interactive multiple-choice quizzes, structured study guides, and real-time streaming AI tutor explanations via Server-Sent Events (SSE).

---

## 🎯 UN SDG 4 Alignment — Quality Education

**UN SDG 4** aims to *"ensure inclusive and equitable quality education and promote lifelong learning opportunities for all."*

Across schools, universities, and self-paced learning environments, students frequently rely on passive study habits—re-reading dense PDFs, slides, and raw notes—because creating practice tests and personalized study guides manually is time-consuming and 1-on-1 tutoring is often unaffordable or unavailable.

**How Quizverse AI Advances SDG 4:**
- **Passive Material → Active Recall:** Instantly converts static PDFs, lecture notes, and curriculum topics into customizable multiple-choice assessments (`Easy`, `Medium`, `Hard`) that reinforce long-term retention.
- **Structured Study Guides:** Synthesizes lengthy reading material into scannable Markdown summaries with print-ready, high-contrast client-side PDF export for offline revision.
- **On-Demand AI Smart Tutor:** Streams real-time, step-by-step explanations via Server-Sent Events (`/explain-answer/`) whenever a learner selects an answer, narrowing feedback loops without requiring paid private tutoring.
- **Accessible Anywhere:** Deployed as a lightweight web application supporting both instant Guest Mode and authenticated progress tracking across devices.

---

## 🚀 Core Features

- **Multi-Source Content Generation**:
  - **In-Memory PDF Parser**: Upload study PDFs up to 10 MB with MIME/magic-byte validation and zero-disk-write extraction via `pypdf`.
  - **Pasted Notes Workspace**: Convert up to 50,000 characters of raw notes or textbook chapters into quizzes or summaries.
  - **Custom Topic Prompts**: Generate curriculum-aligned quizzes or study guides on the fly from any subject prompt.
- **Smart AI Tutor (Real-Time SSE Streaming)**:
  - Streams personalized, token-by-token reasoning explaining why a chosen option is correct or incorrect using `sse-starlette` and the Fetch `ReadableStream` API.
- **Study Summary Generator & PDF Export**:
  - Renders clean Markdown study guides via `marked.js` and exports high-contrast, print-friendly PDFs client-side using `html2pdf.js` (plus one-click conversion from any study summary into an interactive quiz).
- **Secure Authentication & Progress Analytics**:
  - JWT-based signup/login (`PyJWT`), `werkzeug` (`scrypt`) password hashing, strong password validation, and IP/account rate limiting.
  - Persistent history dashboard tracking generated quizzes, summaries, percentage scores, and per-question attempt breakdowns.
- **Responsive Glassmorphic UI & Dark Mode**:
  - Modern interface styled with TailwindCSS and custom CSS3 variables with persistent Dark/Light theme switching.

---

## 🛠️ Technology Stack

### Backend
- **Framework**: FastAPI (Python 3.11+)
- **ASGI Server**: Uvicorn
- **ORM & Database**: SQLAlchemy with SQLite (configurable via `DATABASE_URL`)
- **AI / LLM Integration**: Gemini via Google AI Studio OpenAI-compatible API (`AsyncOpenAI` SDK; also compatible with OpenRouter/OpenAI endpoints)
- **PDF Text Extraction**: `pypdf` (in-memory `BytesIO` parsing)
- **Authentication & Security**: `PyJWT` (JSON Web Tokens), `werkzeug` (`scrypt` password hashing), database-backed rate limiter
- **Real-Time Streaming**: `sse-starlette` (Server-Sent Events)

### Frontend
- **Markup & Styling**: HTML5, CSS3 (Glassmorphism & custom Dark Mode theme), TailwindCSS
- **Client Logic**: Vanilla JavaScript (ES6+, Fetch API, custom `ReadableStream` POST SSE parser, `localStorage` session & theme persistence)
- **Markdown & Export Libraries**: `marked.js` (live LLM Markdown rendering), `html2pdf.js` (client-side study guide PDF export)

### DevOps & Cloud Deployment
- **Containerization**: Docker (`python:3.11-slim`)
- **Cloud Hosting**: Render Web Service ([https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com))

---

## 📁 Project Structure

```text
QUIZEVERSE_AI/
│
├── backend/
│   ├── main.py           # FastAPI app, generation endpoints, SSE tutor, static serving
│   ├── auth.py           # JWT authentication, Werkzeug password hashing, user dependencies
│   ├── database.py       # SQLAlchemy ORM models (User, Quiz, QuizAttempt, RateLimitLog)
│   ├── rate_limiter.py   # IP and auth-attempt rate limiting
│   ├── requirements.txt  # Python package dependencies
│   └── .env              # Local environment variables (git-ignored)
│
├── frontend/
│   ├── index.html        # Main AI study & quiz generation workspace
│   ├── login.html        # User sign-in page
│   ├── signup.html       # User registration page
│   ├── history.html      # User progress analytics & quiz attempt history
│   └── static/
│       ├── app.js        # Client-side state, API integration, POST SSE reader, PDF export
│       ├── dark-mode.js  # Theme toggle & localStorage persistence
│       ├── dark-mode.css # Glassmorphic & dark-mode styling rules
│       └── logo.png      # Application brand icon
│
├── Dockerfile            # Production Docker container configuration
├── concept_note.md       # Project concept overview
├── project_report.md     # Full Capstone architecture & SDG 4 project report
├── .gitignore            # Excludes .env, SQLite .db files, virtualenvs, and cache files
└── README.md             # Repository documentation
```

---

## ⚙️ Environment Variables

Create a `.env` file inside the `backend/` directory (`backend/.env`). **Never commit real API keys or secrets.**

```env
# 🔑 Gemini (Google AI Studio) or OpenAI-compatible API Key
OPENAI_API_KEY=your-gemini-or-openai-compatible-api-key

# 🤖 AI Provider Base URL & Model (Google AI Studio OpenAI-compatible endpoint shown)
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
AI_MODEL=gemini-2.5-flash

# 🛡️ JWT Authentication Secret Key (use a long random string in production)
JWT_SECRET_KEY=replace-with-a-long-random-secret-string

# 💾 SQLite Database Connection URL (optional; defaults to backend/quizverse.db)
DATABASE_URL=sqlite:///./backend/quizverse.db
```

---

## 🏃 How to Run Locally

1. **Clone the repository** and navigate into the project root:
   ```bash
   git clone https://github.com/ParthMore347/QUIZEVERSE_AI.git
   cd QUIZEVERSE_AI
   ```

2. **Create and activate a Python virtual environment**:
   ```bash
   python -m venv venv
   # Windows (PowerShell):
   .\venv\Scripts\Activate.ps1
   # Windows (Git Bash):
   # source venv/Scripts/activate
   # macOS / Linux:
   # source venv/bin/activate
   ```

3. **Install backend dependencies**:
   ```bash
   pip install -r backend/requirements.txt
   ```

4. **Configure `backend/.env`** using the template in [Environment Variables](#️-environment-variables) above.

5. **Start the FastAPI + Uvicorn server**:
   ```bash
   uvicorn main:app --app-dir backend --reload --port 8000
   ```
   - **Web Application**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
   - **Interactive API Docs (Swagger UI)**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## 🐳 Running with Docker

Build and run the full-stack container identically to the live Render deployment:

```bash
# 1. Build the Docker image
docker build -t quizverse-ai .

# 2. Run the container on port 8080 using your local backend/.env file
docker run -p 8080:8080 --env-file backend/.env quizverse-ai
```

Open [http://localhost:8080](http://localhost:8080) in your browser.

---

## 🔌 API Endpoints Reference

### Authentication
- `POST /auth/signup/` — Register a new user account and issue a JWT access token.
- `POST /auth/login/` — Authenticate credentials and return a JWT bearer token.
- `GET /auth/me/` — Retrieve the currently authenticated user profile.

### Quiz & Study Summary Generation
- `POST /upload-pdf/` — Extract text from an uploaded PDF in-memory and generate a quiz or study summary.
- `POST /api/generate-from-text/` — Generate a quiz or study summary from pasted notes.
- `POST /api/generate-from-prompt/` — Generate a curriculum quiz or study guide from a custom topic prompt.

### Smart AI Tutor (Streaming)
- `POST /explain-answer/` — Stream real-time step-by-step answer explanations via Server-Sent Events (SSE).

### History & Progress Tracking
- `GET /api/history/` — List all saved quizzes and study summaries for the logged-in user.
- `GET /api/history/{item_id}` — Fetch a specific quiz or summary alongside its attempt history.
- `POST /api/save-attempt/` — Persist a completed quiz attempt score and per-question answers.
- `GET /api/attempts/` — List all historical quiz attempts for the authenticated user.

---

## 🔮 Future Scope

- **Multilingual Quiz & Study Guide Generation**: Support regional and international languages (e.g., Hindi, Marathi, Spanish, French) so learners can upload notes in one language and practice in their preferred medium of instruction.
- **Adaptive Difficulty Engine**: Dynamically adjust question complexity in real time based on a learner's historical topic accuracy and spaced-repetition intervals.
- **Mobile Companion Support**: Package Quizverse AI as an offline-capable Progressive Web App (PWA) / mobile companion with push study reminders and flashcard review decks.
- **Botpress Conversational Study Assistant**: Integrate an embedded Botpress Q&A helper allowing students to ask follow-up conceptual questions and navigate study topics interactively.

---

## 👥 Project Team & Credits

- **Parth Vikas More** — *Team Leader*
- **Hardik Prakash Kotawdekar** — *Team Member*
- **Atharva Dingorkar** — *Team Member*
- **Pratik Bhosale** — *Team Member*
