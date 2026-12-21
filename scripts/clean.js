// Removes the previous build, so files of deleted terms don't linger.
import fs from 'node:fs';

fs.rmSync('_site', { recursive: true, force: true });
