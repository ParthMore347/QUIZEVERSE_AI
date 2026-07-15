import os
from dotenv import load_dotenv
import asyncio
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse  # FIXED: Correct import path
import PyPDF2
from openai import OpenAI  # Added for OpenRouter connection

# Load API key from environment variables
load_dotenv()
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

# Initialize OpenAI Client pointing securely to OpenRouter
# FIXED: Re-routed client requests away from direct OpenAI servers
# Initialize OpenAI Client pointing securely to OpenRouter
# DO NOT paste your real key here! Keep it exactly like this:
ai_client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=os.environ.get('OPENAI_API_KEY')
)
# Initialize FastAPI app
app = FastAPI()

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic schema for user answers
class UserAnswer(BaseModel):
    question: str
    selected_answer: str

# Route for uploading PDF files and extracting text
# Route for uploading PDF files and extracting text
@app.post("/upload-pdf/")
async def upload_pdf(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        
        import io
        pdf_stream = io.BytesIO(contents)
        reader = PyPDF2.PdfReader(pdf_stream)
        
        text = ""
        for page in reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted + "\n"
                
        return {"text": text.strip()}
        
    except Exception as e:
        # This sends the exact error straight back to your browser screen!
        return {
            "status": "error",
            "error_type": type(e).__name__,
            "message": str(e)
        }
# Route for user answer explanations with SSE
@app.post("/explain-answer/")
async def explain_answer(user_answer: UserAnswer):
    async def event_stream():
        try:
            # Connect real-time chunks back from gpt-4o-mini via OpenRouter
            response = ai_client.chat.completions.create(
                model="openai/gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "You are an expert tutor. Provide a concise, clear explanation of why the user's answer is correct or incorrect based on the question context."},
                    {"role": "user", "content": f"Question: {user_answer.question}\nUser's Chosen Answer: {user_answer.selected_answer}"}
                ],
                stream=True # Activates streaming tokens
            )
            
            for chunk in response:
                token = chunk.choices[0].delta.content
                if token:
                    yield f"data: {token}\n\n"
                    
        except Exception as e:
            yield f"data: Error generating explanation: {str(e)}\n\n"

    return EventSourceResponse(event_stream())

# Run the application
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)