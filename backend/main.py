from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import uvicorn
import shutil
import os
from pypdf import PdfReader
# Use absolute imports when running from root via uvicorn
try:
    from backend.nlp_engine import nlp_engine
    from backend.ollama_client import ollama_client
except ImportError:
    # Fallback for local debugging in directory
    from nlp_engine import nlp_engine
    from ollama_client import ollama_client

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)



def extract_text_from_file(file_path: str, filename: str) -> str:
    text = ""
    if filename.endswith(".pdf"):
        try:
            reader = PdfReader(file_path)
            for page in reader.pages:
                text += page.extract_text() + "\n"
        except Exception as e:
            print(f"Error reading PDF: {e}")
            return ""
    else:
        # Assume text
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                text = f.read()
        except UnicodeDecodeError:
             # Try latin-1 fallback
            with open(file_path, "r", encoding="latin-1") as f:
                text = f.read()
    
    # Clean BOM and common artifacts
    text = text.replace('\ufeff', '')
    return text

@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.post("/analyze")
async def analyze_text(file: UploadFile = File(...)):
    temp_filename = f"temp_{file.filename}"
    try:
        with open(temp_filename, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        text = extract_text_from_file(temp_filename, file.filename)
        
        if not text:
             raise HTTPException(status_code=400, detail="Could not extract text from file.")
        
        # Run Local Algo
        characters = nlp_engine.extract_characters(text)
        
        return {"filename": file.filename, "characters": characters}

    except Exception as e:
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(temp_filename):
            os.remove(temp_filename)

@app.post("/refine")
async def refine_results(data: dict):
    characters = data.get("characters", [])
    if not characters:
        raise HTTPException(status_code=400, detail="No characters provided")
    
    refined_characters = ollama_client.refine_characters(characters)
    
    if "error" in refined_characters:
         raise HTTPException(status_code=500, detail=refined_characters["error"])

    return {"characters": refined_characters}

from fastapi.responses import FileResponse

# ... (imports)

# ... (app = FastAPI)

@app.get("/")
async def read_index():
    return FileResponse("static/index.html")

# Mount static files at /static
app.mount("/static", StaticFiles(directory="static"), name="static")

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
