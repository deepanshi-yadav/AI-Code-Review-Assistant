
# AI Code Review Assistant

An AI-powered code review platform that analyzes source code using static analysis tools and AI to identify bugs, code quality issues, security risks, and possible improvements.

## Features

- User Signup, Login and Logout
- Forgot and Reset Password
- Code submission through paste or file upload
- Support for six programming languages:
  - JavaScript
  - TypeScript
  - Python
  - Java
  - C
  - C++
- Static code analysis
- AI-powered code review using Groq
- Bug and security issue detection
- Code optimization suggestions
- Time and space complexity estimation
- Improved code suggestions
- Review history and detailed reports
- Supabase database and file storage

## Technology Stack

### Frontend
- React.js
- Vite
- Tailwind CSS

### Backend and Database
- Supabase
- PostgreSQL
- Supabase Authentication
- Supabase Storage
- Supabase Edge Functions

### AI Integration
- Groq API

### Static Analysis Tools
- ESLint – JavaScript and TypeScript
- Pylint – Python
- Checkstyle – Java
- Cppcheck – C and C++

### Analyzer Services
- Python
- FastAPI
- Uvicorn

## Project Structure

```text
ai-code-review-assistant/
├── backend/
├── cpp-analyzer/
├── frontend/
├── java-analyzer/
├── python-analyzer/
├── supabase/
├── .vscode/
├── deno.lock
├── package.json
├── package-lock.json
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
cd ai-code-review-assistant
```

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 3. Configure Environment Variables

Create a `.env` file inside the frontend folder and add the required Supabase configuration.

Keep API keys and secrets private. Do not upload secret keys to GitHub.

### 4. Start the Frontend

```bash
npm run dev
```

### 5. Start Python Analyzer

Open a separate terminal:

```bash
cd python-analyzer
pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 6. Start Java Analyzer

Open another terminal:

```bash
cd java-analyzer
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8001
```

### 7. Start C/C++ Analyzer

Open another terminal:

```bash
cd cpp-analyzer
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8002
```

## How It Works

1. User logs into the application.
2. User selects a programming language.
3. User pastes code or uploads a source file.
4. Static analysis tools inspect the submitted code.
5. Groq AI generates code review suggestions.
6. The application displays issues, complexity estimates and improved code.
7. Review results are saved in Supabase.
8. Users can access their previous reviews through Review History.


