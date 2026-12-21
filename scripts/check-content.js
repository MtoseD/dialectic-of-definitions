// npm run check: reads every entry and page and reports all problems with
// file and line. Errors stop the build (exit code 1); warnings don't.

import { loadContent } from '../lib/content.js';
import { printProblems, summary } from '../lib/report.js';

const { terms, problems } = loadContent(process.cwd());
printProblems(problems);

if (problems.errors.length) {
  console.log(`Content check failed: ${summary(problems)}. Nothing was built or uploaded.`);
  process.exit(1);
}
console.log(`Content check passed: ${terms.length} terms, ${summary(problems)}.`);
