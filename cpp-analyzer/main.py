
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pathlib import Path
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import os
import shutil

app = FastAPI(title="C and C++ Code Analyzer")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?|https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CPPCHECK_PATH = os.getenv("CPPCHECK_PATH", "cppcheck")


class CodeRequest(BaseModel):
    code: str
    language: str


@app.get("/")
def home():
    return {"message": "C/C++ Code Analyzer is running!"}


@app.post("/analyze")
def analyze_code(request: CodeRequest):

    language = request.language.strip()

    if language not in ["C", "C++"]:
        return {
            "success": False,
            "error": "Language must be C or C++."
        }

    if not request.code.strip():
        return {
            "success": False,
            "error": "Please provide code."
        }

    if len(request.code.encode("utf-8")) > 1024 * 1024:
        return {
            "success": False,
            "error": "Code size must be less than 1 MB."
        }

    cppcheck_executable = shutil.which(CPPCHECK_PATH)

    if not cppcheck_executable:
        return {
            "success": False,
            "error": "Cppcheck executable not found."
        }

    suffix = ".c" if language == "C" else ".cpp"
    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            suffix=suffix,
            encoding="utf-8",
            delete=False
        ) as temp_file:
            temp_file.write(request.code)
            temp_path = temp_file.name

        command = [
            cppcheck_executable,
            "--enable=all",
            "--xml",
            "--xml-version=2",
            "--error-exitcode=0",
            "--suppress=missingIncludeSystem",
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

        root = ET.fromstring(result.stderr)
        issues = []

        for error in root.findall(".//error"):
            location = error.find("location")

            severity = error.get("severity", "warning")
            issue_severity = (
                "error" if severity == "error" else "warning"
            )

            issues.append({
                "rule": error.get("id", "unknown"),
                "message": error.get("msg", "Code issue detected."),
                "line": int(location.get("line", 0))
                if location is not None else 0,
                "column": int(location.get("column", 0))
                if location is not None else 0,
                "severity": issue_severity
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
            "error": "Code analysis timed out."
        }

    except ET.ParseError:
        return {
            "success": False,
            "error": "Could not read Cppcheck analysis results."
        }

    except Exception as error:
        return {
            "success": False,
            "error": str(error)
        }

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
