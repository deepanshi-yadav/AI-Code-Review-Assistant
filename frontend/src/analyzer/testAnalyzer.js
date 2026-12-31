
import { analyzeJavaScript } from './codeAnalyzer.js'

const sampleCode = `
var name = "Deepanshi";
let age = 22;

console.log(unknownVariable);

function add(a, b) {
  return a + b;
}
`

const result = analyzeJavaScript(sampleCode)

console.log('Analysis Result:', result)
console.log('Total Issues:', result.totalIssues)
console.log('Detected Issues:', result.issues)
