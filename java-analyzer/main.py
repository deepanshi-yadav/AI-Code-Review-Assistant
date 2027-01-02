
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pathlib import Path
import subprocess
import tempfile
import re
import os

app = FastAPI(title="Java Code Analyzer")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?|https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
CHECKSTYLE_JAR = BASE_DIR / "checkstyle-14.6.0-all.jar"
CONFIG_FILE = BASE_DIR / "checkstyle.xml"

# Render Docker image provides Java in PATH
JAVA_PATH = os.getenv("JAVA_PATH", "java")


class CodeRequest(BaseModel):
    code: str


@app.get("/")
def home():
    return {"message": "Java Code Analyzer is running!"}


@app.post("/analyze")
def analyze_code(request: CodeRequest):

    if not request.code.strip():
        return {
            "success": False,
            "error": "Please provide Java code."
        }

    if len(request.code.encode("utf-8")) > 1024 * 1024:
        return {
            "success": False,
            "error": "Code size must be less than 1 MB."
        }

    if not CHECKSTYLE_JAR.exists():
        return {
            "success": False,
            "error": "Checkstyle JAR file not found."
        }

    if not CONFIG_FILE.exists():
        return {
            "success": False,
            "error": "Checkstyle configuration file not found."
        }

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            suffix=".java",
            encoding="utf-8",
            delete=False
        ) as temp_file:
            temp_file.write(request.code)
            temp_path = temp_file.name

        command = [
            JAVA_PATH,
            "-jar",
            str(CHECKSTYLE_JAR),
            "-c",
            str(CONFIG_FILE),
            temp_path
        ]

        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30
        )

        output = result.stdout + "\n" + result.stderr

        if "cannot initialize module" in output.lower():
            return {
                "success": False,
                "error": "Checkstyle configuration is invalid."
            }

        issues = []

        pattern = re.compile(
            r"\[(WARN|ERROR)\]\s+.*?:(\d+):(\d+):\s+(.*?)\s+\[([^\]]+)\]"
        )

        for match in pattern.finditer(output):
            severity = (
                "error" if match.group(1) == "ERROR"
                else "warning"
            )

            issues.append({
                "rule": match.group(5),
                "message": match.group(4),
                "line": int(match.group(2)),
                "column": int(match.group(3)),
                "severity": severity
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

    except subprocess.TimeoutExpired:
        return {
            "success": False,
            "error": "Java analysis timed out."
        }

    except Exception as error:
        return {
            "success": False,
            "error": str(error)
        }

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
