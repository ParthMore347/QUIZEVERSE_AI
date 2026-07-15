# 🌌 QUIZEVERSE_AI

QUIZEVERSE_AI is an intelligent quiz-generation backend. It allows users to upload study materials in PDF format, automatically extracts raw text contents, and leverages AI models to generate highly structured, interactive multiple-choice quizzes with real-time streaming explanations.

---

## 🚀 Core Features

* **Instant PDF Parser:** Fast, in-memory text extraction from uploaded PDF documents using `PyPDF2`.
* **AI Quiz Generator (`/generate-quiz/`):** Converts the extracted study materials into a clean, structured JSON array of multiple-choice questions using OpenRouter (`gpt-4o-mini`).
* **Streaming Explanations (`/explain-answer/`):** Utilizes Server-Sent Events (SSE) to stream detailed step-by-step explanations back to the client in real-time.
* **Interactive API Playground:** Integrated Swagger UI documentation for seamless endpoint testing.

---

## 🛠️ Tech Stack

* **Backend Framework:** FastAPI (Python 3.11+)
* **Asynchronous Server Gateway:** Uvicorn
* **AI Provider API:** OpenRouter (OpenAI SDK Wrapper)
* **Libraries Used:**
  * `PyPDF2` (PDF handling)
  * `python-dotenv` (Secure environment variables)
  * `sse-starlette` (Server-Sent Events streaming)
  * `pydantic` (Data validation)

---

## 📁 Directory Structure

```text
QUIZEVERSE_AI/
│
├── backend/
│   ├── main.py          # FastAPI application server & routing
│   └── .env             # Private Local API keys (Git ignored)
│
├── .gitignore           # Specifies files for Git to ignore
└── README.md            # Project documentation (You are here!)