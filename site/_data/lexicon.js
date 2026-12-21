// Reads and checks all entries on every build. A broken file stops the build
// with the list of problems, so the live site stays as it was.

import { buildSite, ContentError } from '../../lib/site.js';
import { printProblems, summary } from '../../lib/report.js';

export default function () {
  try {
    return buildSite(process.cwd(), {
      // On GitHub Actions "npm run check" has already reported everything.
      onProblems: (problems) => {
        if (process.env.GITHUB_ACTIONS !== 'true' && problems.list.length) printProblems(problems);
      },
    });
  } catch (error) {
    if (error instanceof ContentError) {
      throw new Error(`Content check failed (${summary(error.problems)}); see the list above.`);
    }
    throw error;
  }
}
