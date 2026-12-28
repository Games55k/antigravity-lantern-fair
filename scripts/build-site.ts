// Export the browser preview as a self-contained static site that works at any base path.
import fs from 'node:fs';
import path from 'node:path';
import { ASSETS } from '../src/shared/assets.ts';
import { ROOT_DIR } from '../src/node-runtime.ts';

const DEFAULT_OUT_DIR = path.join(ROOT_DIR, 'dist', 'site');
const ROOT_RUNTIME_RE = /(?<!\.)\/src\/runtime\//;
const ROOT_PREVIEW_JS_RE = /(?<!\.)\/preview\.js/;
const ROOT_RUNTIME_GLOBAL_RE = /(?<!\.)\/src\/runtime\//g;
const ROOT_PREVIEW_JS_GLOBAL_RE = /(?<!\.)\/preview\.js/g;

function readRequired(filePath: string) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing ${path.relative(ROOT_DIR, filePath)}. Run "npm run build" first.`);
  }
  return fs.readFileSync(filePath, 'utf8');
}

function toRelativePaths(source: string) {
  return source
    .replaceAll(ROOT_PREVIEW_JS_GLOBAL_RE, './preview.js')
    .replaceAll(ROOT_RUNTIME_GLOBAL_RE, './src/runtime/');
}

export function buildSite(outDir = DEFAULT_OUT_DIR) {
  const previewDir = path.join(ROOT_DIR, 'preview');
  const runtimeDir = path.join(ROOT_DIR, 'src', 'runtime');
  const logoPath = path.join(ROOT_DIR, 'assets', 'logo.svg');

  const rawHtml = readRequired(path.join(previewDir, 'index.html'));
  const rawPreviewJs = readRequired(path.join(previewDir, 'preview.js'));
  const rawRuntimeJs = readRequired(path.join(runtimeDir, 'lantern-composer.js'));
  const rawCss = readRequired(path.join(runtimeDir, 'composer-skin.css'));

  const indexHtml = toRelativePaths(rawHtml).replace(
    '<link rel="icon" href="data:,">',
    '<link rel="icon" type="image/svg+xml" href="./favicon.svg">'
  );
  const previewJs = toRelativePaths(rawPreviewJs);
  const runtimeJs = toRelativePaths(rawRuntimeJs);
  const composerCss = toRelativePaths(rawCss);

  const exportedTextFiles: ReadonlyArray<[string, string]> = [
    ['index.html', indexHtml],
    ['preview.js', previewJs],
    ['src/runtime/lantern-composer.js', runtimeJs],
    ['src/runtime/composer-skin.css', composerCss],
  ];

  for (const [relPath, content] of exportedTextFiles) {
    if (ROOT_RUNTIME_RE.test(content)) {
      throw new Error(`Root-absolute /src/runtime/ path leaked into exported ${relPath}`);
    }
    if (ROOT_PREVIEW_JS_RE.test(content)) {
      throw new Error(`Root-absolute /preview.js path leaked into exported ${relPath}`);
    }
  }
  if (!indexHtml.includes('src="./preview.js"') || !indexHtml.includes('src="./src/runtime/lantern-composer.js"')) {
    throw new Error('Exported index.html is missing expected relative script references');
  }
  if (!previewJs.includes('./src/runtime/composer-skin.css')) {
    throw new Error('Exported preview.js is missing relative composer-skin.css reference');
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'src', 'runtime'), { recursive: true });
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

  for (const [relPath, content] of exportedTextFiles) {
    fs.writeFileSync(path.join(outDir, relPath), content, 'utf8');
  }

  fs.copyFileSync(logoPath, path.join(outDir, 'favicon.svg'));
  for (const asset of ASSETS) {
    fs.copyFileSync(path.join(runtimeDir, asset), path.join(outDir, 'src', 'runtime', asset));
  }

  return {
    outDir,
    files: [
      '.nojekyll',
      'favicon.svg',
      ...exportedTextFiles.map(([relPath]) => relPath),
      ...ASSETS.map(asset => `src/runtime/${asset}`),
    ],
  };
}

if (import.meta.main) {
  const { outDir, files } = buildSite();
  console.log(`Built static preview site (${files.length} files) in ${path.relative(ROOT_DIR, outDir) || outDir}`);
}
