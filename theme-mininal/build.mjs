// Build the six-page edition from the full static theme.
// The generated site is self-contained; only regeneration needs ../theme.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@vue/compiler-dom';

const out = import.meta.dirname;
const source = path.resolve(out, '../theme');
const selected = [
  ['/', 'Home'],
  ['/patients', 'Listado de pacientes'],
  ['/patients/create', 'Nuevo paciente'],
  ['/appointments', 'Listado de citas'],
  ['/appointments/create', 'Nueva cita'],
  ['/calendar', 'Calendario'],
];
const fullManifest = JSON.parse(fs.readFileSync(path.join(source, 'pages.json'), 'utf8'));
const pages = selected.map(([route, title]) => {
  const page = fullManifest.find(page => page.route === route);
  if (!page) throw new Error(`Missing source page: ${route}`);
  return { ...page, title };
});
const allowed = new Set(pages.map(page => path.resolve(source, page.html)));
const copied = new Set();
const attributes = node => Object.fromEntries((node.props || []).filter(prop => prop.type === 6).map(prop => [prop.name, prop.value?.content || '']));
const hasClass = (node, name) => (attributes(node).class || '').split(/\s+/).includes(name);
const local = url => url && !/^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(url);
const destination = (file, url) => path.resolve(path.dirname(file), url.split(/[?#]/)[0]);

function copyAsset(file) {
  if (copied.has(file)) return;
  if (!file.startsWith(source + path.sep)) throw new Error(`Asset outside theme: ${file}`);
  if (!fs.existsSync(file)) throw new Error(`Missing asset: ${file}`);
  copied.add(file);
  const output = path.join(out, path.relative(source, file));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.copyFileSync(file, output);
  if (file.endsWith('.css')) {
    const css = fs.readFileSync(file, 'utf8');
    for (const match of css.matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/g)) {
      if (local(match[2])) copyAsset(destination(file, match[2]));
    }
  }
}

for (const page of pages) {
  const file = path.join(source, page.html);
  const html = fs.readFileSync(file, 'utf8');
  const edits = [];
  const replace = (node, text = '') => edits.push({ start: node.loc.start.offset, end: node.loc.end.offset, text });
  const omitted = node => {
    const href = attributes(node).href;
    return local(href) && href.split(/[?#]/)[0].endsWith('.html') && !allowed.has(destination(file, href));
  };
  const pageCSS = page.source.replace(/[^a-zA-Z0-9-]/g, '-') + '.css';

  function visit(node, inSidebar = false, inQuickActions = false) {
    if (node.type !== 1 && node.type !== 0) return;
    const attrs = attributes(node);
    inSidebar ||= attrs.id === 'sidebar-menu';
    inQuickActions ||= hasClass(node, 'quick-grid');
    if (node.tag === 'title') {
      replace(node, `<title>${page.title} | TherapyFlex CRM · Theme mininal</title>`);
      return;
    }
    if (node.tag === 'link' && attrs.rel === 'stylesheet') {
      const name = path.basename(attrs.href);
      const keep = ['bootstrap.min.css', 'icons.min.css', 'app.min.css', 'app-layouts-default-vue.css', 'sidebar.css', pageCSS];
      if (page.route === '/appointments/create') keep.push('app-components-PatientSearchSelect-vue.css');
      if (!keep.includes(name)) { replace(node); return; }
    }
    if (inSidebar && node.tag === 'li') {
      const link = node.children.find(child => child.type === 1 && child.tag === 'a');
      if (link && omitted(link)) { replace(node); return; }
    }
    if (node.tag === 'a' && omitted(node)) {
      if (inQuickActions) { replace(node); return; }
      // Preserve the visual content without linking to an excluded detail page.
      const opening = node.loc.source.match(/^<a\b[^>]*>/)[0];
      const staticOpening = opening.replace(/^<a\b/, '<span')
        .replace(/\s(?:href|target|rel|aria-current)="[^"]*"/g, '');
      replace(node, staticOpening + node.loc.source.slice(opening.length).replace(/<\/a>$/, '</span>'));
      return;
    }
    for (const child of node.children || []) visit(child, inSidebar, inQuickActions);
  }
  visit(parse(html));
  let result = html;
  for (const edit of edits.sort((a, b) => b.start - a.start)) result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  const output = path.join(out, page.html);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, result);
  for (const match of result.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = match[1];
    if (!local(url)) continue;
    const target = destination(file, url);
    if (!target.endsWith('.html')) copyAsset(target);
    else if (!allowed.has(target)) throw new Error(`Excluded page linked from ${page.html}: ${url}`);
  }
  console.log('OK', page.html);
}
fs.writeFileSync(path.join(out, 'pages.json'), JSON.stringify(pages, null, 2) + '\n');

// Validate all delivered local HTML, CSS, images, fonts and scripts.
for (const page of pages) {
  const file = path.join(out, page.html);
  for (const match of fs.readFileSync(file, 'utf8').matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (local(match[1]) && !fs.existsSync(destination(file, match[1]))) throw new Error(`Broken reference in ${page.html}: ${match[1]}`);
  }
}
console.log(`${pages.length} pages; ${copied.size} local assets; no broken references.`);
