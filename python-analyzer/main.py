
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pylint.lint import Run
from pylint.reporters import CollectingReporter
import tempfile
import os

app = FastAPI(title="Python Code Analyzer")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://ai-code-review-assistant-ruby.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CodeRequest(BaseModel):
    code: str


@app.get("/")
def home():
    return {"message": "Python Code Analyzer is running!"}


@app.post("/analyze")
def analyze_code(request: CodeRequest):
    if not request.code.strip():
        return {"success": False, "error": "Please provide Python code."}

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            suffix=".py",
            encoding="utf-8",
            delete=False
        ) as temp_file:
            temp_file.write(request.code)
            temp_path = temp_file.name

        reporter = CollectingReporter()

        Run(
            [temp_path, "--score=n", "--reports=n"],
            reporter=reporter,
            exit=False
        )

        issues = []

        for message in reporter.messages:
            issues.append({
                "rule": message.symbol,
                "message": message.msg,
                "line": message.line,
                "column": message.column,
                "severity": (
                    "error" if message.category == "error"
                    else "warning"
                )
            })

        return {
            "success": True,
            "totalIssues": len(issues),
            "errors": [
                issue for issue in issues
                if issue["severity"] == "error"
            ],
            "warnings": [
                issue for issue in issues
                if issue["severity"] == "warning"
            ],
            "issues": issues
        }

    except Exception as error:
        return {"success": False, "error": str(error)}

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
