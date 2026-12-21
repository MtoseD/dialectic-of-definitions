// Removes the previous build, so files of deleted terms don't linger.
import fs from 'node:fs';

fs.rmSync('upload', { recursive: true, force: true });
