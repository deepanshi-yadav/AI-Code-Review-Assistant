
import { Linter } from 'eslint'

const linter = new Linter({
  configType: 'flat',
})

const javascriptConfig = {
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    globals: {
      console: 'readonly',
      window: 'readonly',
      document: 'readonly',
      alert: 'readonly',
      prompt: 'readonly',
      fetch: 'readonly',
      localStorage: 'readonly',
      sessionStorage: 'readonly',
      setTimeout: 'readonly',
      setInterval: 'readonly',
      clearTimeout: 'readonly',
      clearInterval: 'readonly',
    },
  },
  rules: {
    'no-unused-vars': 'warn',
    'no-undef': 'error',
    'no-unreachable': 'warn',
    'no-constant-condition': 'warn',
    eqeqeq: 'warn',
    'prefer-const': 'warn',
    'no-var': 'warn',
    'no-dupe-keys': 'error',
    'no-duplicate-imports': 'warn',
  },
}

export function analyzeJavaScript(code) {
  try {
    const results = linter.verify(code, javascriptConfig)

    return {
      success: true,
      totalIssues: results.length,
      errors: results.filter(issue => issue.severity === 2),
      warnings: results.filter(issue => issue.severity === 1),
      issues: results.map(issue => ({
        rule: issue.ruleId,
        message: issue.message,
        line: issue.line,
        column: issue.column,
        severity: issue.severity === 2 ? 'error' : 'warning',
      })),
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
      totalIssues: 0,
      errors: [],
      warnings: [],
      issues: [],
    }
  }
}
