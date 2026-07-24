# 📑 Quizverse AI: Development & Architecture Project Report

**Internship Program:** AICTE | IBM SkillsBuild Gen AI & Cloud Computing Internship | BharatCares  
**Project Title:** Quizverse AI – Full-Stack Study Companion & Interactive Quiz Generator  
**Project Team:** Parth Vikas More (Leader), Hardik Prakash Kotawdekar, Atharva Dingorkar, Pratik Bhosale  
**Live Render Application URL:** `https://quizverse-ai.onrender.com`

---

## 1. Executive Summary & Application Overview
Quizverse AI is a full-stack, AI-powered study companion that helps students convert passive materials (PDF textbooks, lecture notes, custom prompt topics) into active learning resources. The platform generates interactive multiple-choice assessments (MCQs) and detailed study guides. When students attempt quiz questions, Quizverse AI leverages real-time Server-Sent Events (SSE) to stream personalized reasoning explaining correct and incorrect selections.

### Tech Stack Details
* **Backend API Server:** 
  * **FastAPI (Python 3.11+):** An asynchronous, high-performance web framework.
  * **Uvicorn:** ASGI web server.
  * **SQLAlchemy & SQLite:** Lightweight database layer that stores user accounts, quiz attempts, logs, and generated items.
  * **PyJWT:** Standard JSON Web Tokens for authentication and session persistence.
  * **Werkzeug:** Cryptographically secure password hashing (`scrypt`).
  * **pypdf:** In-memory PDF text extraction.
  * **sse-starlette:** Starlette integration for streaming Server-Sent Events.
* **Frontend Web Application:**
  * **HTML5:** Semantic architecture.
  * **CSS3:** Premium Glassmorphism styling, theme variables (supporting Dark Mode), dynamic hovers, and focus-state indicators.
  * **Vanilla JavaScript (ES6+):** Async Fetch API requests, custom SSE stream parser (`response.body.getReader()`), DOM generation, state tracking, and local storage token management.
  * **TailwindCSS:** Rapid interface grid layouts and utility styling.
  * **marked.js (CDN):** For rendering markdown output from LLMs securely on the fly.
  * **html2pdf.js (CDN):** For client-side high-contrast PDF generation.

---

## 2. Prompt Engineering Strategy & System Prompts
Quizverse AI employs structured role-playing and precise schema definitions to ensure LLM outputs are clean, reliable, and parseable.

### 2.1 Prompting Principles Used
* **Role Prompting:** Instructing the model to act as a "quiz generation engine" or an "expert tutor" to establish appropriate tone and domain expertise.
* **Output Constraint (Strict JSON):** Forcing the model to return ONLY a raw JSON array of objects without markdown fences (` ```json `) to prevent JSON decoding errors.
* **Temperature Tuning:** Utilizing `temperature: 0.7` to balance creativity in explanation formulation with strict formatting adherence.
* **Error Mitigation Handlers:** Developing a sanitization wrapper (`clean_ai_json_array`) on the backend to strip any markdown fences if the LLM defaults to wrapping its output in code blocks.

### 2.2 System Prompts Utilized in the Codebase

#### A. Quiz Generation System Prompt
> Located in [main.py](file:///d:/QUIZEVERSE_AI/backend/main.py#L418-L425) & [main.py](file:///d:/QUIZEVERSE_AI/backend/main.py#L492-L499)
```text
You are a quiz generation engine. Generate an interactive multiple-choice quiz based on the text provided. The quiz must have exactly {num_questions} questions at a {difficulty} difficulty level. Return strictly a raw valid JSON array of objects, with no markdown code blocks or additional text wrapper formatting. 
Expected Format: [{"question": "...", "options": ["A", "B", "C", "D"], "answer": "..."}]
```

#### B. Study Summary Generation System Prompt
> Located in [main.py](file:///d:/QUIZEVERSE_AI/backend/main.py#L429-L432) & [main.py](file:///d:/QUIZEVERSE_AI/backend/main.py#L502-L506)
```text
You are a study guide generator. Create a structured, easy-to-read, and detailed summary of the provided study material. Use Markdown headings, bullet points, bold text, and sections. Highlight key terms, main concepts, and learnings. Do not return any conversational wrappers; start directly with the markdown content.
```

#### C. Smart Tutor (SSE Streaming Explanations) System Prompt
> Located in [main.py](file:///d:/QUIZEVERSE_AI/backend/main.py#L669-L672)
```text
You are an expert tutor. Provide a concise, clear explanation of why the user's answer is correct or incorrect based on the question context.
```
* **User prompt fed to tutor:**
  ```text
  Question: {user_answer.question}
  User's Chosen Answer: {user_answer.selected_answer}
  ```

---

## 3. Phase-by-Phase Development Summary
The development of Quizverse AI followed a modular, iterative "Vibe Coding" workflow:

1. **Phase 1: Database Setup & ORM Modeling**
   * Configured SQLAlchemy relationships between `User`, `Quiz`, and `QuizAttempt`.
   * Created a database-backed rate-limiter table `RateLimitLog` to log IP addresses and request rates.
2. **Phase 2: Authentication & Security Logic**
   * Implemented `/auth/signup/` and `/auth/login/` endpoints.
   * Coded password validation algorithms matching high-security rules (requiring capitals, special characters, and digits).
   * Configured JWT encoding and decoding processes to secure private dashboards.
3. **Phase 3: LLM Integration & Generation Utilities**
   * Connected the `AsyncOpenAI` SDK to Google AI Studio's OpenAI compatibility endpoint.
   * Built `clean_ai_json_array` containing ast fallback parsing (`ast.literal_eval`) to secure the database from broken JSON.
   * Integrated `pypdf` to run text extractions in-memory from dynamic uploads.
4. **Phase 4: Streaming Implementations (SSE)**
   * Built the `/explain-answer/` endpoint yielding asynchronous SSE data packets.
   * Configured the JavaScript client-side handler using raw reader bytes instead of generic `EventSource` which lacks body payload capabilities.
5. **Phase 5: Responsive Glassmorphic UI/UX**
   * Drafted HTML layouts including a collapsible vertical sidebar for history.
   * Coded theme-mode rules (dark/light) matching state persistence.
   * Styled CSS using gradients, blurred backdrops (`backdrop-filter: blur()`), and subtle animations.
6. **Phase 6: Multi-Stage Containerization & Documentation**
   * Engineered the `Dockerfile` leveraging Python base images.
   * Structured setup guides inside the `README.md`.

---

## 4. Application Architecture & Data Flow
Quizverse AI operates as a containerized client-server system communicating over REST and Server-Sent Events.

### 4.1 Folder Structures
```text
QUIZEVERSE_AI/
├── Dockerfile           # Packages FastAPI backend and frontend server
├── backend/
│   ├── main.py          # Fast API routing, core generation, and server endpoints
│   ├── auth.py          # Session handling, password hashing, and JWT creation
│   ├── database.py      # SQLAlchemy SQLite DB configurations and database tables
│   ├── rate_limiter.py  # Rate limiter, logging auth attempts
│   └── requirements.txt # Python environment package installations
└── frontend/
    ├── index.html       # Primary workspaces dashboard
    ├── login.html       # Authentication interface
    ├── signup.html      # Account creation page
    ├── history.html     # User progress records, quizzes history
    └── static/
        ├── app.js       # Client logic, POST SSE handler, DOM rendering
        ├── dark-mode.js # Persistence of theme state
        └── dark-mode.css# CSS styling rules (dark theme & glassmorphic cards)
```

### 4.2 Sequence Flow: Answer Explanation Streaming
```mermaid
sequenceDiagram
    autonumber
    actor User as Student
    participant Browser as JavaScript (Client)
    participant Server as FastAPI Backend
    participant LLM as Gemini (Google AI Studio)

    User->>Browser: Selects Option & clicks "Explain Answer"
    Note over Browser: Prepares JSON payload with Question and Selected Answer
    Browser->>Server: POST /explain-answer/ (HTTP Body)
    activate Server
    Server->>LLM: Requests streaming completions (stream=True)
    activate LLM
    LLM-->>Server: Yields text chunk (token)
    Server-->>Browser: SSE data chunk: token 1
    LLM-->>Server: Yields text chunk (token)
    Server-->>Browser: SSE data chunk: token 2
    Note over Browser: Parses byte stream & appends token to UI in real-time
    deactivate LLM
    deactivate Server
    Note over User: Reads response typed out word-by-word with zero delay
```

---

## 5. Challenges Encountered & Resolutions

### 5.1 Challenge: LLM JSON Formatting Failures
* **Problem:** Even with explicit system prompts, models occasionally wrapper responses inside markdown fences (` ```json ... ``` `) or used single quotes, causing standard Python `json.loads` to crash.
* **Resolution:** Developed `clean_ai_json_array()` in `backend/main.py`. This function filters out the markdown fences using regex/string operations. If the cleaned string still fails standard JSON decoder validation, it triggers a fallback using Python's abstract syntax tree literal evaluator (`ast.literal_eval`) which safely deserializes single-quoted literals, before re-serializing into clean JSON.

### 5.2 Challenge: SSE Streaming on POST Requests
* **Problem:** Standard browser `EventSource` API only supports HTTP `GET` requests without headers or request bodies. However, explaining a quiz question requires sending the question text and user's selected choice in the body.
* **Resolution:** Replaced `EventSource` on the client side with standard `fetch` using a POST request. Read the response stream using `response.body.getReader()`. Built a dynamic TextDecoder chunk buffer to reconstruct tokens split across packet frames, parsing prefixes starting with `data:` manually.

### 5.3 Challenge: Database Permissions in Containerized Hosts
* **Problem:** Writing files or caching databases to arbitrary root directories can cause containerized applications to crash on read-only environments or during scale-down phases on cloud providers.
* **Resolution:** Programmed SQLAlchemy to initialize the SQLite database using an absolute path relative to the active backend folder ([database.py](file:///d:/QUIZEVERSE_AI/backend/database.py#L17)). PDF parsing processes were handled in-memory using byte-streams rather than writing files to local disk storage.

---

## 6. Render Web Service Deployment Walkthrough (Containerized)
Quizverse AI is packaged into a Docker container. Render is selected for hosting due to its direct GitHub integration, fully managed SSL/HTTPS endpoints, automatic build tracking, and ease of use.

### Step-by-Step Render Deployment Instructions

1. **Push Workspace to GitHub:**
   * Create a new GitHub repository named `quizverse-ai`.
   * Initialize git and push your workspace files (the `.gitignore` file already prevents local credentials like `.env` and SQLite database cache files from leaking to public repositories).
2. **Configure Web Service on Render:**
   * Log into your account at [Render.com](https://render.com/).
   * Click **New +** and select **Web Service**.
   * Connect your GitHub account and select your `quizverse-ai` repository.
3. **Configure Build Settings:**
   * **Name:** `quizverse-ai`
   * **Region:** Choose the region closest to you.
   * **Branch:** `main` (or your primary branch).
   * **Runtime:** Select **Docker** (Render will automatically locate the root `Dockerfile`, build it, and configure port binding).
   * **Instance Type:** Select **Free** tier.
4. **Configure Environment Variables:**
   * Click **Advanced** and add the following Environment Variables to keep credentials secure:
     * `OPENAI_API_KEY`: `your-gemini-api-key`
     * `OPENAI_BASE_URL`: `https://generativelanguage.googleapis.com/v1beta/openai/`
     * `AI_MODEL`: `gemini-3.5-flash-lite`
     * `JWT_SECRET_KEY`: `quizverse-super-secret-key-change-in-production`
     * `DATABASE_URL`: `sqlite:///./backend/quizverse.db`
5. **Deploy & Access:**
   * Click **Create Web Service**.
   * Render will spin up a build environment, run your `Dockerfile` steps, compile dependencies, and boot the uvicorn server.
   * Once deployed, copy the secure HTTPS endpoint (e.g., `https://quizverse-ai-xxxx.onrender.com`) and paste it at the top of this report.


---

## 7. Reflections & Key Learnings
* **The Power of Vibe Coding:** Writing the entire stack with the aid of AI allowed a rapid prototype transition to production-ready status. Focus remained on architectural design, UI aesthetics, security patterns, and user experience, rather than debugging standard syntax.
* **Separation of Concerns:** Writing pure vanilla components for the frontend kept the codebase highly maintainable without incurring the dependency overhead of heavy frontend frameworks.
* **Streaming as a Core UX:** Traditional HTTP endpoints that block for LLM responses lead to poor user engagement. Utilizing Server-Sent Events guarantees responsive feedback loops, lowering user bounce rates.
