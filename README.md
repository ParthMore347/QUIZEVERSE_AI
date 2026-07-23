# 🌌 Quizverse AI

Quizverse AI is a full-stack, intelligent study companion and quiz generation platform. It enables users to convert their learning materials (PDF files, pasted notes, or custom topic prompts) into interactive multiple-choice quizzes and detailed study summaries. The application also provides real-time explanations streamed directly to the UI using Server-Sent Events (SSE).

---

## 🚀 Core Features

- **Multi-Source Generation**:
  - **PDF Parser**: Upload study materials in PDF format (handles text extraction in-memory using `pypdf`).
  - **Pasted Notes**: Input raw text directly to generate quizzes or study summaries.
  - **Topic Prompts**: Input a subject/topic and prompt the AI to generate a curriculum study guide or quiz on the fly.
- **Smart AI Tutor (SSE Streaming)**:
  - Real-time explanations for correct/incorrect answers using Server-Sent Events (`/explain-answer/`).
- **Interactive Dashboard & Authentication**:
  - Secure signup and login flow using JWT (JSON Web Tokens).
  - Multi-user data isolation with persistent session validation (stable across hot-reloads and restarts).
- **Study Guide Export**:
  - Export generated summaries as high-quality PDF files client-side, styled specifically for high-contrast printability.
- **Comprehensive Analytics & History**:
  - Persistent history log of all generated quizzes and study guides.
  - Detailed tracking of quiz attempts, showing scores, correct/incorrect selections, and timestamps.
- **Premium User Interface**:
  - A modern, responsive web application featuring a stunning Glassmorphism dark-mode theme.

---

## 🛠️ Tech Stack

### Backend
- **Framework**: FastAPI (Python 3.11+)
- **Server**: Uvicorn
- **ORM & DB**: SQLAlchemy with SQLite (configurable via environment variables)
- **AI Integration**: OpenAI SDK pointing to OpenRouter (`gpt-4o-mini` by default)
- **PDF Extraction**: `pypdf`
- **Security**: PyJWT, `werkzeug` (for password hashing)
- **Real-Time Streaming**: `sse-starlette` (Server-Sent Events)

### Frontend
- **Structure**: Vanilla HTML5 (semantic layout)
- **Styling**: Vanilla CSS (Premium Glassmorphism & Dark Mode, interactive hover effects, smooth transitions)
- **Logic**: Vanilla JavaScript (Modern Fetch API, EventSource for SSE streaming, `html2pdf.js` for PDF generation, dynamic DOM state management)

---

## 📁 Project Structure

```text
QUIZEVERSE_AI/
│
├── backend/
│   ├── main.py          # FastAPI application server, endpoints, and CORS config
│   ├── auth.py          # JWT authentication, password hashing, and user dependencies
│   ├── database.py      # SQLAlchemy models, SQLite engine init, and session yields
│   ├── requirements.txt # Python dependencies
│   └── .env             # Environment configuration file (Git-ignored)
│
├── frontend/
│   ├── index.html       # Primary application generation workspace dashboard
│   ├── login.html       # User sign-in interface
│   ├── signup.html      # User sign-up interface
│   ├── history.html     # User progress records, quizzes history, and attempt stats
│   └── static/
│       ├── app.js       # Client-side core logic and API calls
│       ├── dark-mode.js # Persistence of theme state
│       └── dark-mode.css# CSS styling rules (dark theme & glassmorphic cards)
│
├── Dockerfile           # Multi-layered Docker container configuration
├── .gitignore           # Git ignore patterns
└── README.md            # Project documentation (You are here!)
```

---

## ⚙️ Setup and Configuration

The application is configured using environment variables. Create a `.env` file in the `backend/` directory:

### Create `backend/.env`
```env
# 🔑 OpenAI/OpenRouter Authentication
OPENAI_API_KEY=your-api-key-here

# 🛡️ JWT Authentication Security Key
JWT_SECRET_KEY=generate-a-long-random-secret-string-here

# 💾 Database connection URL (defaults to local SQLite database)
DATABASE_URL=sqlite:///./quizverse.db

# 🤖 AI Provider Configurations
OPENAI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=openai/gpt-4o-mini
```

---

## 🏃 How to Run Locally

### 1. Backend Setup
1. Navigate to the root directory.
2. Create a Python virtual environment:
   ```bash
   python -m venv venv
   source venv/Scripts/activate  # On Windows
   # source venv/bin/activate    # On macOS/Linux
   ```
3. Install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
4. Start the development server:
   ```bash
   uvicorn backend.main:app --reload
   ```
   The backend API will run on `http://127.0.0.1:8000` with Swagger UI documentation available at `http://127.0.0.1:8000/docs`.

---

## 🐳 Running with Docker

You can package and run the application in a lightweight container:

### Build the Image
```bash
docker build -t quizverse-ai .
```

### Run the Container
```bash
docker run -p 8080:8080 --env-file backend/.env quizverse-ai
```
The application will be accessible at `http://localhost:8080`.

---

## 🔌 API Endpoints Reference

### Authentication
- `POST /auth/signup/` - Register a new user accounts.
- `POST /auth/login/` - Validate credentials and return JWT bearer token.
- `GET /auth/me/` - Retrieve current user session context.

### Quiz & Summary Generation
- `POST /upload-pdf/` - Process PDF upload and generate a quiz or summary.
- `POST /api/generate-from-text/` - Parse raw textual notes into a quiz or summary.
- `POST /api/generate-from-prompt/` - Run topic prompt to generate custom quizzes/summaries.

### History & User Progress
- `GET /api/history/` - List history of user generated study items.
- `GET /api/history/{item_id}` - Retrieve details of a quiz or summary with its attempts.
- `POST /api/save-attempt/` - Save score and correct answers after taking a quiz.
- `GET /api/attempts/` - Fetch all past quiz attempts for the logged-in user.

### Tutor Services
- `POST /explain-answer/` - Streams step-by-step explanations via SSE.