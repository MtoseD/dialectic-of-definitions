// Prints content problems. On GitHub Actions they become annotations, which
// show up on the run's summary page and next to the line in the file.

const onGitHub = () => process.env.GITHUB_ACTIONS === 'true';

const escapeData = (text) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escapeProperty = (text) => escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C');

export function formatProblem(problem) {
  const where = problem.line ? `${problem.file}:${problem.line}` : problem.file;
  if (onGitHub()) {
    const props = [`file=${escapeProperty(problem.file)}`];
    if (problem.line) props.push(`line=${problem.line}`);
    return `::${problem.level} ${props.join(',')}::${escapeData(problem.message)}`;
  }
  return `  ${problem.level === 'error' ? 'Error  ' : 'Warning'}  ${where}\n           ${problem.message}`;
}

export function printProblems(problems, { log = console.log } = {}) {
  const { errors, warnings } = problems;
  for (const problem of [...errors, ...warnings]) log(formatProblem(problem));
  if (!onGitHub() && (errors.length || warnings.length)) log('');
  return { errors: errors.length, warnings: warnings.length };
}

export function summary(problems) {
  const e = problems.errors.length;
  const w = problems.warnings.length;
  const part = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return `${part(e, 'error')}, ${part(w, 'warning')}`;
}
