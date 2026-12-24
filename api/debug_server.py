import uvicorn
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from main import app

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8001, reload=False)