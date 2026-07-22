import os
import io
import json
import asyncio
import datetime
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, status, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse
import pypdf
from openai import AsyncOpenAI
from dotenv import load_dotenv

# Database & Auth modules
from database import Base, engine, get_db, User, Quiz, QuizAttempt
from auth import (
    get_current_user,
    get_current_user_optional,
    hash_password,
    verify_password,
    create_access_token
)
from sqlalchemy.orm import Session

# 1. Initialize Database Tables
Base.metadata.create_all(bind=engine)

# 2. Load environment configurations right away
env_path = os.path.join(os.path.dirname(__file__), ".env")
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

api_key = os.environ.get('OPENAI_API_KEY') or "sk-dummy-key"
base_url = os.environ.get('OPENAI_BASE_URL') or "https://openrouter.ai/api/v1"
ai_model = os.environ.get('AI_MODEL') or "openai/gpt-4o-mini"

# 3. Initialize Async OpenAI Client pointing securely to OpenRouter backend
ai_client = AsyncOpenAI(
    base_url=base_url,
    api_key=api_key
)

# 4. Initialize FastAPI App
app = FastAPI(title="QUIZEVERSE_AI")

# 5. Directory paths for static file serving
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")
STATIC_DIR = os.path.join(FRONTEND_DIR, "static")

if os.path.exists(STATIC_DIR):
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# 6. CORS Middleware Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic schemas for requests
class UserAnswer(BaseModel):
    question: str
    selected_answer: str

class SignupRequest(BaseModel):
    username: str
    email: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

class TextGenerationRequest(BaseModel):
    text: str
    mode: str = "quiz"  # "quiz" or "summary"
    num_questions: int = 10
    difficulty: str = "Medium"

class PromptGenerationRequest(BaseModel):
    prompt: str
    mode: str = "quiz"  # "quiz" or "summary"
    num_questions: int = 10
    difficulty: str = "Medium"

class SaveAttemptRequest(BaseModel):
    quiz_id: int
    score: int
    correct_answers: int
    total_questions: int
    attempt_data: str  # JSON list of answers

# Helper function to clean AI output
def clean_ai_json_array(raw_content: str) -> str:
    raw_content = raw_content.strip()
    if "```json" in raw_content:
        raw_content = raw_content.split("```json")[1].split("```")[0].strip()
    elif "```" in raw_content:
        raw_content = raw_content.split("```")[1].split("```")[0].strip()

    start_idx = raw_content.find('[')
    end_idx = raw_content.rfind(']') + 1
    if start_idx == -1 or end_idx == 0:
        raise ValueError("The AI model failed to structure a valid JSON array.")
    
    cleaned = raw_content[start_idx:end_idx]
    
    # Try parsing standard JSON. If it fails (e.g. because of single quotes), use ast.literal_eval fallback
    try:
        json.loads(cleaned)
        return cleaned
    except json.JSONDecodeError:
        import ast
        try:
            parsed = ast.literal_eval(cleaned)
            return json.dumps(parsed)
        except Exception:
            return cleaned

# -------------------------------------------------------------------------
# 🏠 HTML Page Serving Routers
# -------------------------------------------------------------------------
@app.get("/")
async def read_index():
    index_path = os.path.join(FRONTEND_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "QUIZEVERSE_AI backend running."}

@app.get("/login")
async def read_login():
    login_path = os.path.join(FRONTEND_DIR, "login.html")
    if os.path.exists(login_path):
        return FileResponse(login_path)
    return {"message": "Login page not found."}

@app.get("/signup")
async def read_signup():
    signup_path = os.path.join(FRONTEND_DIR, "signup.html")
    if os.path.exists(signup_path):
        return FileResponse(signup_path)
    return {"message": "Signup page not found."}

@app.get("/history")
async def read_history():
    history_path = os.path.join(FRONTEND_DIR, "history.html")
    if os.path.exists(history_path):
        return FileResponse(history_path)
    return {"message": "History page not found."}

# -------------------------------------------------------------------------
# 🔑 Authentication Endpoints
# -------------------------------------------------------------------------
@app.post("/auth/signup/")
async def signup(req: SignupRequest, db: Session = Depends(get_db)):
    # Check if username exists
    existing_user = db.query(User).filter(User.username == req.username).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already taken"
        )
    
    # Check if email exists
    existing_email = db.query(User).filter(User.email == req.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Hash password and create user
    hashed_pwd = hash_password(req.password)
    new_user = User(username=req.username, email=req.email, hashed_password=hashed_pwd)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Create Access Token
    access_token = create_access_token(data={"sub": new_user.username})
    return {"status": "success", "access_token": access_token, "username": new_user.username}

@app.post("/auth/login/")
async def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    access_token = create_access_token(data={"sub": user.username})
    return {"status": "success", "access_token": access_token, "username": user.username}

@app.get("/auth/me/")
async def get_me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "username": current_user.username}

# -------------------------------------------------------------------------
# 📊 Generation Endpoints (PDF, Text, and prompt)
# -------------------------------------------------------------------------
@app.post("/upload-pdf/")
async def upload_pdf(
    file: UploadFile = File(...),
    mode: str = Form("quiz"),
    num_questions: int = Form(10),
    difficulty: str = Form("Medium"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    try:
        contents = await file.read()
        text = ""
        try:
            pdf_stream = io.BytesIO(contents)
            reader = pypdf.PdfReader(pdf_stream)
            for page in reader.pages:
                extracted = page.extract_text()
                if extracted:
                    text += extracted + "\n"
        except Exception:
            try:
                text = contents.decode('utf-8', errors='ignore')
            except Exception:
                text = ""
        
        if not text.strip():
            return {"status": "error", "message": "Could not extract any readable text from the file."}

        title = file.filename
        return await process_generation(text, title, mode, num_questions, difficulty, db, current_user)
        
    except Exception as e:
        return {
            "status": "error",
            "error_type": type(e).__name__,
            "message": str(e)
        }

@app.post("/api/generate-from-text/")
async def generate_from_text(
    req: TextGenerationRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    try:
        if not req.text.strip():
            return {"status": "error", "message": "Please enter some text notes to process."}
        
        # Determine title from first few words
        words = req.text.split()
        title = " ".join(words[:5]) + "..." if len(words) > 5 else "Pasted Notes"
        return await process_generation(req.text, title, req.mode, req.num_questions, req.difficulty, db, current_user)
    except Exception as e:
        return {
            "status": "error",
            "error_type": type(e).__name__,
            "message": str(e)
        }

@app.post("/api/generate-from-prompt/")
async def generate_from_prompt(
    req: PromptGenerationRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    try:
        if not req.prompt.strip():
            return {"status": "error", "message": "Please enter a topic prompt."}
        
        title = req.prompt[:40] + "..." if len(req.prompt) > 40 else req.prompt
        
        if req.mode == "quiz":
            system_instruction = (
                "You are an intelligent quiz generator. Create a multiple-choice quiz "
                f"specifically on the topic prompt provided. The quiz must have exactly {req.num_questions} questions "
                f"at a {req.difficulty} difficulty level. "
                "Return strictly a raw valid JSON array of objects, "
                "with no markdown code blocks or additional text wrappers. "
                'Expected Format: [{"question": "...", "options": ["A", "B", "C", "D"], "answer": "..."}]'
            )
            prompt_content = f"Create a quiz based on this topic prompt:\n\n{req.prompt}"
        else:
            system_instruction = (
                "You are a study guide generator. Create a detailed, beautiful study summary "
                f"about the requested topic. Explain core principles, key definitions, and "
                "main concepts clearly. Use Markdown headings, lists, and bold words for maximum legibility."
            )
            prompt_content = f"Generate a study guide on this topic:\n\n{req.prompt}"

        response = await ai_client.chat.completions.create(
            model=ai_model,
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": prompt_content}
            ],
            max_tokens=1200,
            temperature=0.7
        )

        raw_content = response.choices[0].message.content.strip()
        
        if req.mode == "quiz":
            clean_json_str = clean_ai_json_array(raw_content)
            quiz_json = json.loads(clean_json_str)
            db_content = clean_json_str
            result_payload = {"status": "success", "quiz": quiz_json}
        else:
            db_content = raw_content
            result_payload = {"status": "success", "summary": raw_content}

        # Save to DB if authenticated
        db_quiz = Quiz(
            user_id=current_user.id if current_user else None,
            title=title,
            mode=req.mode,
            content=db_content
        )
        db.add(db_quiz)
        db.commit()
        db.refresh(db_quiz)
        
        result_payload["quiz_id"] = db_quiz.id
        return result_payload

    except Exception as e:
        return {
            "status": "error",
            "error_type": type(e).__name__,
            "message": str(e)
        }

# Core function handling OpenRouter response generation from parsed text
async def process_generation(text: str, title: str, mode: str, num_questions: int, difficulty: str, db: Session, current_user: Optional[User]):
    if mode == "quiz":
        system_instruction = (
            "You are a quiz generation engine. Generate an interactive multiple-choice quiz "
            f"based on the text provided. The quiz must have exactly {num_questions} questions "
            f"at a {difficulty} difficulty level. "
            "Return strictly a raw valid JSON array of objects, "
            "with no markdown code blocks or additional text wrapper formatting. "
            'Expected Format: [{"question": "...", "options": ["A", "B", "C", "D"], "answer": "..."}]'
        )
        user_content = f"Create a quiz from this content:\n\n{text[:4000]}"
    else:
        system_instruction = (
            "You are a study guide generator. Create a structured, easy-to-read, and detailed "
            "summary of the provided study material. Use Markdown headings, bullet points, "
            "bold text, and sections. Highlight key terms, main concepts, and learnings. "
            "Do not return any conversational wrappers; start directly with the markdown content."
        )
        user_content = f"Summarize this material:\n\n{text[:4000]}"

    response = await ai_client.chat.completions.create(
        model=ai_model,
        messages=[
            {"role": "system", "content": system_instruction},
            {"role": "user", "content": user_content}
        ],
        max_tokens=1200,
        temperature=0.7
    )

    raw_content = response.choices[0].message.content.strip()

    if mode == "quiz":
        clean_json_str = clean_ai_json_array(raw_content)
        quiz_json = json.loads(clean_json_str)
        db_content = clean_json_str
        result_payload = {"status": "success", "quiz": quiz_json}
    else:
        db_content = raw_content
        result_payload = {"status": "success", "summary": raw_content}

    # Save to database
    db_quiz = Quiz(
        user_id=current_user.id if current_user else None,
        title=title,
        mode=mode,
        content=db_content
    )
    db.add(db_quiz)
    db.commit()
    db.refresh(db_quiz)
    
    result_payload["quiz_id"] = db_quiz.id
    return result_payload

# -------------------------------------------------------------------------
# 📚 History & Progress API Endpoints
# -------------------------------------------------------------------------
@app.get("/api/history/")
async def get_user_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    quizzes = db.query(Quiz).filter(Quiz.user_id == current_user.id).order_by(Quiz.created_at.desc()).all()
    history_list = []
    for q in quizzes:
        history_list.append({
            "id": q.id,
            "title": q.title,
            "mode": q.mode,
            "created_at": q.created_at.strftime("%Y-%m-%d %H:%M")
        })
    return history_list

@app.get("/api/history/{item_id}")
async def get_history_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    quiz = db.query(Quiz).filter(Quiz.id == item_id, Quiz.user_id == current_user.id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz or Summary not found")
    
    attempts = db.query(QuizAttempt).filter(QuizAttempt.quiz_id == quiz.id).order_by(QuizAttempt.created_at.desc()).all()
    attempts_list = []
    for a in attempts:
        attempts_list.append({
            "id": a.id,
            "score": a.score,
            "correct_answers": a.correct_answers,
            "total_questions": a.total_questions,
            "created_at": a.created_at.strftime("%Y-%m-%d %H:%M")
        })
        
    return {
        "id": quiz.id,
        "title": quiz.title,
        "mode": quiz.mode,
        "content": json.loads(quiz.content) if quiz.mode == "quiz" else quiz.content,
        "created_at": quiz.created_at.strftime("%Y-%m-%d %H:%M"),
        "attempts": attempts_list
    }

@app.post("/api/save-attempt/")
async def save_attempt(
    req: SaveAttemptRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    quiz = db.query(Quiz).filter(Quiz.id == req.quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
        
    db_attempt = QuizAttempt(
        user_id=current_user.id,
        quiz_id=req.quiz_id,
        score=req.score,
        correct_answers=req.correct_answers,
        total_questions=req.total_questions,
        attempt_data=req.attempt_data
    )
    db.add(db_attempt)
    db.commit()
    db.refresh(db_attempt)
    return {"status": "success", "attempt_id": db_attempt.id}

@app.get("/api/attempts/")
async def get_user_attempts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    attempts = db.query(QuizAttempt).filter(QuizAttempt.user_id == current_user.id).order_by(QuizAttempt.created_at.desc()).all()
    attempts_list = []
    for a in attempts:
        # fetch quiz title
        quiz = db.query(Quiz).filter(Quiz.id == a.quiz_id).first()
        title = quiz.title if quiz else "Deleted Quiz"
        attempts_list.append({
            "id": a.id,
            "quiz_id": a.quiz_id,
            "quiz_title": title,
            "score": a.score,
            "correct_answers": a.correct_answers,
            "total_questions": a.total_questions,
            "created_at": a.created_at.strftime("%Y-%m-%d %H:%M")
        })
    return attempts_list

# -------------------------------------------------------------------------
# 🔊 ENDPOINT 2: Streaming Explanations via Server-Sent Events (SSE)
# -------------------------------------------------------------------------
@app.post("/explain-answer/")
async def explain_answer(user_answer: UserAnswer):
    async def event_stream():
        try:
            # Generate real-time explanation token chunks asynchronously
            response = await ai_client.chat.completions.create(
                model=ai_model,
                messages=[
                    {
                        "role": "system", 
                        "content": "You are an expert tutor. Provide a concise, clear explanation of why the user's answer is correct or incorrect based on the question context."
                    },
                    {
                        "role": "user", 
                        "content": f"Question: {user_answer.question}\nUser's Chosen Answer: {user_answer.selected_answer}"
                    }
                ],
                stream=True,
                max_tokens=500
            )
            
            async for chunk in response:
                if chunk.choices and len(chunk.choices) > 0:
                    token = chunk.choices[0].delta.content
                    if token:
                        yield {"data": token}
                        
        except Exception as e:
            yield {"data": f"Error generating explanation stream: {str(e)}"}

    return EventSourceResponse(event_stream())

# -------------------------------------------------------------------------
# 🚀 LOCAL EXECUTION PORT
# -------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)