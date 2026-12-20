# 🌌 Project Concept Note: Quizverse AI

**UN SDG Alignment:** UN Sustainable Development Goal 4 (SDG 4) — Quality Education  
**Internship Program:** AICTE | IBM SkillsBuild Gen AI & Cloud Computing Internship | BharatCares  
**Project Title:** Quizverse AI – Full-Stack Study Companion & Interactive Quiz Generator  
**Live Application URL:** `https://quizverse-ai-no16.onrender.com`  
**Open Source Repository:** `https://github.com/ParthMore347/QUIZEVERSE_AI`  
**Project Team:** Parth Vikas More (Leader), Hardik Prakash Kotawdekar, Atharva Dingorkar, Pratik Bhosale

---

## 1. Project Title & Application Name
* **Application Name:** Quizverse AI
* **Concept:** An intelligent, full-stack personal study tutor and interactive knowledge assessment platform that transforms static learning documents into active recall learning hubs.

---

## 2. Problem Statement & Objective
In modern education and professional training, learners are overwhelmed by vast volumes of written materials (lecture slides, textbook PDFs, raw notes). Reading and highlighting text are passive learning methods that lead to low retention rates. Active recall (testing yourself) and spaced repetition are scientifically proven to improve long-term memory retention, yet generating personalized quizzes manually is highly time-consuming.

**Objective:**  
Quizverse AI solves this by automating the creation of interactive study materials. It enables users to instantly ingest learning materials and generate:
1. **Interactive Multiple-Choice Quizzes** tailored by count and difficulty.
2. **Beautifully Formatted Study Guides/Summaries** that isolate core definitions and concepts.
3. **Instant, Server-Sent Event (SSE) Streaming Explanations** acting as an on-demand virtual tutor when a student attempts a question.

---

## 3. Target User & Use Cases
* **College & High School Students:** Ingesting lecture slide decks, syllabus outlines, and reading assignments to quickly self-test before exams.
* **Lifelong Learners & Professionals:** pasting technical documentation, articles, or books and receiving concise summary study guides, allowing quick upskilling.
* **Educators & Content Creators:** Inputting high-level topic prompts to generate curricula guides or test questions for classroom use.

---

## 4. LLM Model & API Used
* **Model:** `gemini-3.5-flash-lite` (via Google AI Studio / Gemini API for low latency, zero cost on the free tier, and large context windows).
* **Connection Security:** All communication with the Gemini API (using Google's OpenAI compatibility endpoint) is done strictly server-side through the FastAPI backend (`backend/main.py`) using the `openai.AsyncOpenAI` client. 
* **Key Protection:** Sensitive API keys are never exposed to the frontend browser client and are kept secure through environment variables (`.env` locally and Render Environment Variables in production).

---

## 5. Key Features of the Application
1. **Multi-Source Generation Hub:**
   * **In-Memory PDF Parser:** Direct upload of PDF materials, parsing text contents dynamically in-memory using `pypdf` without writing files to local disk.
   * **Pasted Notes Workspace:** Copy-paste raw study notes up to 50,000 characters.
   * **Custom Topic Prompts:** Generate curriculum study guides and quizzes from a simple topic query (e.g., "Quantum Mechanics Basics").
2. **Smart AI Streaming Tutor:**
   * Uses **Server-Sent Events (SSE)** to stream step-by-step reasoning on why the student's selected answer was correct or incorrect, updating the UI word-by-word with zero latency.
3. **Secure Authentication & Multi-User Isolation:**
   * Complete sign-up/login flow secured by password hashing (`werkzeug.security`) and JSON Web Tokens (`PyJWT`).
   * Dynamic history tracking that isolated quizzes/summaries by user ID.
4. **Interactive Analytics & Progress Tracking:**
   * Log attempt metrics (correct/incorrect ratios, percentages, timestamped logs) and review individual question details post-quiz.
5. **High-Contrast Study Guide Export:**
   * Client-side PDF generation engine using `html2pdf.js`, generating high-contrast print-ready documents with customized headers and typography.
6. **Robust Rate Limiting & Security Filters:**
   * Restricts brute-force authentication attempts and prevents database exhaustion via database-backed IP-based rate limiting (`backend/rate_limiter.py`).

---

## 6. Expected User Experience & Outcomes
* **Zero-Wait Ingestion:** Simple, intuitive Glassmorphism dark-themed dashboard that doesn't overwhelm the user.
* **Micro-Animations & Visual Cues:** Beautiful transition states, responsive loaders, clean typography (Poppins), and instantly recognizable color codes (correct/incorrect highlights).
* **Enhanced Learning Speed:** Instead of waiting 10-15 seconds for a complete answer explanation, the SSE text streams instantly, simulating a natural conversation with a human tutor.
* **Active Learning Loop:** Ingest $\rightarrow$ Generate Quiz $\rightarrow$ Attempt Quiz $\rightarrow$ Get Streaming Tutoring $\rightarrow$ Download Summary $\rightarrow$ Repeat.
