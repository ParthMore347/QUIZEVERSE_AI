# 📑 Quizverse AI — Capstone Project Report

**UN SDG Alignment:** UN Sustainable Development Goal 4 (SDG 4) — Quality Education  
**Project Title:** Quizverse AI – Full-Stack AI Study Companion & Interactive Quiz Generator  
**Program:** AICTE | IBM SkillsBuild Gen AI & Cloud Computing Capstone | BharatCares  
**Project Team:** Parth Vikas More (Leader), Hardik Prakash Kotawdekar, Atharva Dingorkar, Pratik Bhosale  
**Live Application URL (Render):** [https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com)  
**Open Source GitHub Repository:** [https://github.com/ParthMore347/QUIZEVERSE_AI](https://github.com/ParthMore347/QUIZEVERSE_AI)

---

## 1. Selected SDG & Reason

### UN SDG 4: Quality Education
United Nations Sustainable Development Goal 4 (**SDG 4: Quality Education**) focuses on *"ensuring inclusive and equitable quality education and promoting lifelong learning opportunities for all."* Beyond basic classroom enrollment, SDG 4 emphasizes effective learning outcomes, digital literacy, equitable access to personalized academic support, and scalable tools for continuous self-education.

**Why SDG 4 Matters:**  
Millions of high school students, university learners, and self-taught professionals have access to raw digital documents (PDF textbooks, lecture slides, and class notes) yet lack affordable 1-on-1 tutoring and personalized assessment tools. Bridging the gap between passive reading material and active, feedback-driven mastery directly improves comprehension, exam readiness, and educational equity regardless of a learner's geographic or financial background.

---

## 2. Problem Statement

Across high schools, universities, competitive-exam preparation centers, and self-directed online learning, students must digest large volumes of dense PDFs, textbooks, and raw lecture notes under tight deadlines. Most learners default to passive study methods—re-reading and highlighting—because manually crafting practice questions, structured revision guides, and answer keys takes hours of effort, while private human tutors remain unaffordable or unavailable on demand.

**Who Is Affected & Why It Is Serious:**
- **Students & Self-Learners** struggle with low knowledge retention, delayed feedback on misconceptions, and heightened exam anxiety.
- **Educators** spend disproportionate time writing formative quizzes across varying difficulty levels rather than mentoring students.
- **Consequences If Unsolved:** Without accessible active-recall practice and immediate conceptual feedback, learning gaps compound over semesters, widening achievement disparities between students who can afford private coaching and those studying independently.

---

## 3. Proposed Solution

**Quizverse AI** is a containerized, full-stack web platform that converts passive study materials into interactive assessments, structured summaries, and real-time AI tutoring within seconds.

### End-to-End System Workflow
1. **Ingest Learning Material:** A user uploads a PDF document (parsed securely in memory), pastes raw lecture notes, or enters a curriculum topic prompt, then chooses question count (`5`–`20`) and difficulty (`Easy`, `Medium`, `Hard`).
2. **AI Synthesis & Validation:** The FastAPI backend sends structured system prompts to Gemini (via Google AI Studio's OpenAI-compatible endpoint), sanitizes and validates the returned JSON or Markdown output, and stores the generated resource in SQLite via SQLAlchemy.
3. **Active Recall & Real-Time Tutoring:** As the learner answers each multiple-choice question, the UI gives instant visual feedback and—on clicking **Explain Answer**—streams a personalized step-by-step explanation word-by-word over **Server-Sent Events (SSE)**.
4. **Revision & Progress Tracking:** Learners can export study guides as high-contrast print-ready PDFs and track historical quiz scores and per-question breakdowns across sessions.

### Target Users
- **Students (School & Higher Education):** Turn lecture PDFs and syllabus chapters into instant mock quizzes and revision sheets before exams.
- **Self-Learners & Working Professionals:** Summarize technical documentation or articles and test comprehension on the go.
- **Educators & Mentors:** Rapidly draft topic-specific formative assessments across Easy, Medium, and Hard difficulty tiers.

---

## 4. Project Features

1. **Multi-Source Content Ingestion (PDF, Notes, & Topic Prompts)**  
   Accepts PDF uploads up to 10 MB (validated via MIME type and `%PDF` magic bytes and parsed in-memory with `pypdf`), raw pasted notes up to 50,000 characters, or free-form topic prompts to generate tailored quizzes and study materials.
2. **Customizable Interactive Quiz Engine**  
   Generates multiple-choice assessments calibrated by question count and difficulty level (`Easy`, `Medium`, `Hard`), featuring instant option validation, answer normalization, and post-quiz performance breakdowns.
3. **Structured Study Summary Generator & Client-Side PDF Export**  
   Synthesizes dense source material into clean Markdown study guides rendered with `marked.js`, with one-click conversion into an interactive quiz or high-contrast PDF download powered by `html2pdf.js`.
4. **Real-Time SSE Smart AI Tutor**  
   Streams step-by-step explanations for correct and incorrect choices token-by-token via `sse-starlette` and a custom client-side `ReadableStream` reader, delivering near-zero-latency tutoring feedback.
5. **Secure JWT Authentication & Rate Limiting**  
   Protects user accounts with `werkzeug` (`scrypt`) password hashing, strong password policies, `PyJWT` bearer sessions, and a database-backed IP/account rate limiter (`rate_limiter.py`) while still supporting frictionless Guest Mode.
6. **Persistent History & Analytics Dashboard & Dark Mode UI**  
   Logs every generated quiz, summary, percentage score, and question-level attempt for signed-in users inside a responsive Glassmorphic interface with persistent Dark/Light mode switching.

---

## 5. Technology Stack & System Architecture

### 5.1 Technology Stack
- **Backend API Server:**
  - **FastAPI (Python 3.11+):** Asynchronous, high-performance REST and streaming web framework.
  - **Uvicorn:** Lightning-fast ASGI application server.
  - **SQLAlchemy & SQLite:** ORM and relational storage for `User`, `Quiz`, `QuizAttempt`, and `RateLimitLog` models.
  - **PyJWT & Werkzeug:** Stateless JSON Web Token session handling and `scrypt` cryptographic password hashing.
  - **pypdf:** In-memory PDF text extraction without temporary disk writes.
  - **sse-starlette:** Server-Sent Events streaming responses for real-time AI tutoring.
- **AI / LLM Layer:**
  - **Gemini (Google AI Studio OpenAI-Compatible API):** Accessed server-side via `AsyncOpenAI` SDK (configurable via `OPENAI_BASE_URL` and `AI_MODEL`, also compatible with OpenRouter/OpenAI endpoints).
- **Frontend Web Application:**
  - **HTML5, CSS3, & TailwindCSS:** Responsive semantic layout, Glassmorphic cards, and persistent Dark Mode styling.
  - **Vanilla JavaScript (ES6+):** Async Fetch workflows, custom POST `ReadableStream` SSE parser, dynamic DOM state, and `localStorage` session management.
  - **marked.js & html2pdf.js:** Secure Markdown rendering and high-contrast client-side PDF study guide export.
- **DevOps & Cloud Hosting:**
  - **Docker:** Reproducible `python:3.11-slim` container packaging both backend API and static frontend.
  - **Render:** Managed HTTPS cloud deployment ([https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com)).

### 5.2 Repository Folder Structure
```text
QUIZEVERSE_AI/
├── Dockerfile              # Production container image serving FastAPI + frontend
├── README.md               # Open-source setup, SDG 4 overview, and API reference
├── concept_note.md         # Concise project concept note
├── project_report.md       # Capstone engineering & SDG 4 report
├── backend/
│   ├── main.py             # FastAPI routes, AI generation logic, SSE tutor, static serving
│   ├── auth.py             # Password hashing, JWT creation/verification, auth dependencies
│   ├── database.py         # SQLAlchemy engine and ORM models
│   ├── rate_limiter.py     # IP and authentication brute-force rate limiting
│   └── requirements.txt    # Python package dependencies
└── frontend/
    ├── index.html          # Main quiz & study summary playground
    ├── login.html          # Sign-in interface
    ├── signup.html         # Account registration interface
    ├── history.html        # User analytics and past attempts dashboard
    └── static/
        ├── app.js          # Core client state, POST SSE stream reader, PDF export
        ├── dark-mode.js    # Dark/Light theme persistence
        ├── dark-mode.css   # Glassmorphic & dark-mode styling rules
        └── logo.png        # Quizverse AI brand emblem
```

### 5.3 Sequence Flow: Real-Time Answer Explanation Streaming (SSE)
```mermaid
sequenceDiagram
    autonumber
    actor User as Student
    participant Browser as Vanilla JS Client
    participant Server as FastAPI Backend
    participant LLM as Gemini (Google AI Studio)

    User->>Browser: Selects option & clicks "Explain Answer"
    Note over Browser: Builds JSON payload (question + selected_answer)
    Browser->>Server: POST /explain-answer/
    activate Server
    Server->>LLM: Chat completion request (stream=True)
    activate LLM
    LLM-->>Server: Yields token chunk 1
    Server-->>Browser: SSE data: token chunk 1
    LLM-->>Server: Yields token chunk 2
    Server-->>Browser: SSE data: token chunk 2
    Note over Browser: Decodes byte stream & appends tokens live in UI
    deactivate LLM
    deactivate Server
    Note over User: Reads personalized tutor reasoning with near-zero wait
```

### 5.4 Prompt Engineering Strategy & Sanitization
- **Role & Schema Enforcement:** Dedicated system prompts in `backend/main.py` instruct the model to act as a quiz generation engine (lines 418–425 and 492–499), a structured Markdown study guide generator (lines 428–432 and 502–507), or an expert tutor (lines 669–672).
- **Strict JSON Output Constraints:** Quiz generation prompts require a raw JSON array of `{ "question", "options", "answer" }` objects without surrounding Markdown `json` code fences and use `temperature=0.7` to balance question variety with structural reliability.
- **Defensive Output Cleaning (`clean_ai_json_array`):** Because LLMs occasionally wrap JSON arrays in Markdown code fences or emit single-quoted literals, `clean_ai_json_array()` in `backend/main.py` strips any code-block wrappers, isolates the `[...]` payload, validates via `json.loads()`, and falls back safely to `ast.literal_eval()` re-serialization before storing in SQLite.

### 5.5 Key Engineering Challenges & Resolutions
1. **LLM JSON Formatting Variance:** Resolved via `clean_ai_json_array()` with fence stripping and `ast.literal_eval()` fallback, preventing malformed model output from breaking quiz sessions.
2. **SSE Streaming Over HTTP POST:** Browser `EventSource` only supports `GET` requests without JSON bodies. Replaced `EventSource` in `frontend/static/app.js` with `fetch()` (`POST`) + `response.body.getReader()` and a line-buffered `TextDecoder` parser for `data:` frames.
3. **Container & Cloud Filesystem Safety:** Configured `backend/database.py` to resolve SQLite paths deterministically and processed uploaded PDFs strictly in-memory via `io.BytesIO` rather than writing temporary files to container disk.

### 5.6 Cloud Deployment on Render (Dockerized)
Quizverse AI is deployed on **Render** as a Docker Web Service directly connected to GitHub:
1. **Container Build:** Render builds the root `Dockerfile` (`python:3.11-slim`), sets `PYTHONPATH=/app/backend`, and launches `uvicorn backend.main:app --host 0.0.0.0 --port 8080`.
2. **Environment Configuration:** Production secrets (`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `AI_MODEL`, `JWT_SECRET_KEY`, `DATABASE_URL`) are injected exclusively through Render Environment Variables—never stored in source control.
3. **Live Production Endpoint:** Accessible publicly over managed HTTPS at [https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com).

---

## 6. Application Screenshots

> *Proof-of-work screenshots captured from the live deployed application ([https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com)):*

### 6.1 Login & Main Study Workspace Dashboard
*[Insert Screenshot 1: Quizverse AI Playground / Authentication & Multi-Source Input Tabs (Upload PDF, Paste Text, AI Prompt)]*

### 6.2 PDF / Topic Interactive Quiz & Study Guide Generation
*[Insert Screenshot 2: Generated Multiple-Choice Quiz or Markdown Study Guide with Question Counter & Difficulty Controls]*

### 6.3 Live SSE "Explain Answer" Smart AI Tutor Streaming
*[Insert Screenshot 3: Active Quiz Question Showing Instant Option Feedback and Real-Time Streamed AI Explanation]*

### 6.4 Quiz History, Analytics Breakdown & Dark Mode View
*[Insert Screenshot 4: User History & Score Breakdown Dashboard in Glassmorphic Dark Mode]*

---

## 7. Open Source Repository & Live Links

- **Public GitHub Repository:** [https://github.com/ParthMore347/QUIZEVERSE_AI](https://github.com/ParthMore347/QUIZEVERSE_AI)
  - Includes complete FastAPI backend source code, Vanilla JS/TailwindCSS frontend, `Dockerfile`, `.gitignore` hygiene rules, API reference, and local/Docker setup documentation in `README.md`.
- **Live Cloud Deployment (Render):** [https://quizverse-ai-no16.onrender.com](https://quizverse-ai-no16.onrender.com)

---

## 8. Future Scope & Conclusion

### 8.1 Future Scope
- **Multilingual Quiz & Summary Support:** Enable learners to upload notes or request quizzes in regional and global languages (such as Hindi, Marathi, Spanish, and French) to expand inclusive learning under UN SDG 4.
- **Adaptive Difficulty & Spaced Repetition:** Dynamically adjust question difficulty based on a student's past topic accuracy and schedule automated spaced-repetition review sessions for missed concepts.
- **Mobile Companion App (PWA / Native):** Offer an installable mobile experience with offline flashcard caching, camera OCR note scanning, and daily revision reminders.
- **Botpress Conversational Q&A Study Assistant:** Embed an interactive Botpress study helper so students can ask follow-up conceptual doubts alongside generated summaries and quizzes.

### 8.2 Conclusion & Key Learnings
Quizverse AI demonstrates how modern generative AI, asynchronous backend engineering, and lightweight web design can advance **UN SDG 4 (Quality Education)** in a practical, deployable product. By turning static PDFs, lecture notes, and topic prompts into instant quizzes, exportable study guides, and real-time SSE tutor explanations, the platform lowers the barrier to active recall and personalized academic feedback.

**Key Engineering Learnings:**
- **Streaming Transforms Educational UX:** Delivering tutor explanations token-by-token via Server-Sent Events eliminates multi-second waiting screens and keeps learners engaged right at the moment of curiosity.
- **Defensive AI Integration Is Essential:** Pairing strict system prompts with server-side sanitization (`clean_ai_json_array`), input validation, and database-backed rate limiting turns probabilistic LLM outputs into a dependable application.
- **Simplicity & Portability Scale Cleanly:** Combining FastAPI, SQLite/SQLAlchemy, Vanilla JS, and Docker yielded a fast, maintainable full-stack codebase that runs identically on a student's laptop and in production on Render.
