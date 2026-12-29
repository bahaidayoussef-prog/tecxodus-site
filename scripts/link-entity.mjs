// Ties every article's author/publisher to the company entity declared on the home page (idempotent).
import fs from 'node:fs';
let n = 0;
for (const f of fs.globSync('blog/**/index.html')) {
  const html = fs.readFileSync(f, 'utf8');
  const out = html.replace(/(<script\b[^>]*ld\+json[^>]*>)([\s\S]*?)(<\/script>)/g, (_, a, j, z) => a + j.replace(/\{"@type":\s*"Organization",\s*"name":\s*"Tecxodus"(,\s*"url":\s*"https:\/\/www\.tecxodus\.com\/")?/g, '{"@type":"Organization","@id":"https://www.tecxodus.com/#business","name":"Tecxodus","url":"https://www.tecxodus.com/"') + z);
  if (out !== html) { fs.writeFileSync(f, out); n += 1; }
}
console.log(`${n} files updated`);
