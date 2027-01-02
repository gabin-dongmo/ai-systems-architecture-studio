// Print a design as Mermaid text. GitHub and many editors draw it when you put it in a mermaid code block.
//   node labs/1.4/draw.mjs solution
//   node labs/1.4/draw.mjs my-design.mjs
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const named = process.argv[2] ?? 'exercise';
const file = ['exercise', 'solution'].includes(named) ? new URL(`./${named}.mjs`, import.meta.url) : pathToFileURL(resolve(named));
const { title, boxes, lines } = (await import(file)).design;

const safe = text => String(text ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const shape = { person: ['([', '])'], application: ['[', ']'], store: ['[(', ')]'], external: ['[[', ']]'] };
console.log(`---\ntitle: ${JSON.stringify(title)}\n---\nflowchart LR`);
for (const box of boxes) {
  const [open, close] = shape[box.type] ?? shape.application;
  const type = [box.type, box.technology].filter(Boolean).join(': ');
  console.log(`  ${box.id}${open}"<b>${safe(box.name)}</b><br>${safe(type)}<br>${safe(box.does)}"${close}`);
}
for (const line of lines) console.log(`  ${line.from} -->|"${safe(line.does)}${line.how ? '<br>' + safe(line.how) : ''}"| ${line.to}`);
