// The installer also checks both system node and the host's bundled agy-node.
// Direct CLI and sidecar launches skip the installer and npm's engines check.
import path from 'node:path';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 24 || (major === 24 && minor < 12)) {
  throw new Error('Antigravity Lantern Fair requires Node.js >= 24.12.0. Found ' + process.version);
}

export const ROOT_DIR = path.resolve(import.meta.dirname, '..');

export function samePath(a: string, b: string) {
  if (!a || !b) return false;
  const ra = path.resolve(a);
  const rb = path.resolve(b);
  return process.platform === 'win32' ? ra.toLowerCase() === rb.toLowerCase() : ra === rb;
}
