// node labs/1.4/check.mjs                  checks exercise.mjs
// node labs/1.4/check.mjs solution         checks solution.mjs
// node labs/1.4/check.mjs my-design.mjs    checks a file of your own
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const TYPES = ['person', 'application', 'store', 'external'];
const words = text => String(text ?? '').trim().split(/\s+/).filter(Boolean);

// Returns one sentence for each thing a reader would have to ask about.
export function review({ title, boxes = [], lines = [] }) {
  const faults = [], find = id => boxes.find(box => box.id === id), name = id => find(id)?.name ?? id;
  if (!/diagram/i.test(title ?? '')) faults.push('The title does not say what kind of diagram this is, such as "Encore: container diagram".');
  for (const box of boxes) {
    if (boxes.filter(other => other.id === box.id).length > 1) faults.push(`The id ${box.id} is used more than once.`);
    if (!TYPES.includes(box.type)) faults.push(`${box.name} has the type "${box.type}". Use one of: ${TYPES.join(', ')}.`);
    if (words(box.does).length < 2) faults.push(`${box.name} does not say what it does.`);
    if (['application', 'store'].includes(box.type) && !words(box.technology).length) faults.push(`${box.name} does not name its technology.`);
    if (!lines.some(line => line.from === box.id || line.to === box.id)) faults.push(`${box.name} is not connected to anything.`);
  }
  for (const line of lines) {
    const label = `The line from ${name(line.from)} to ${name(line.to)}`;
    for (const end of [line.from, line.to]) if (!find(end)) faults.push(`${label} ends at "${end}", which is not in the diagram.`);
    if (words(line.does).length < 2) faults.push(`${label} says only "${line.does ?? ''}". Say what happens there.`);
    const person = [line.from, line.to].some(id => find(id)?.type === 'person');
    if (!person && find(line.from) && find(line.to) && !words(line.how).length) faults.push(`${label} does not name its protocol.`);
  }
  return faults;
}

const named = process.argv[2] ?? 'exercise';
const file = ['exercise', 'solution'].includes(named) ? new URL(`./${named}.mjs`, import.meta.url) : pathToFileURL(resolve(named));
const faults = review((await import(file)).design);
faults.forEach(fault => console.log('FAULT  ' + fault));
console.log(faults.length ? `\n${faults.length} to go.` : 'No faults found. See it with: node labs/1.4/draw.mjs ' + named);
process.exitCode = faults.length ? 1 : 0;
