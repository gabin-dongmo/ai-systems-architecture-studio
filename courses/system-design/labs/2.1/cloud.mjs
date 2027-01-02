// Your first steps in a real AWS account. Each step prints the AWS command it runs.
// Sign in first with: aws login
//
//   node labs/2.1/cloud.mjs look              who you are, your region and its zones. Changes nothing
//   node labs/2.1/cloud.mjs alarm you@x.org   email when a month's usage passes $1, $5 and $10. Free
//   node labs/2.1/cloud.mjs store             one private bucket with one small file. Far below one cent
//   node labs/2.1/cloud.mjs clean             deletes the bucket and its file
//   node labs/2.1/cloud.mjs clean alarm       deletes the alarm too. Better keep it
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BUDGET = 'course-alarm', FILE = 'hello.txt';

// Run one AWS command and return its JSON. Set quiet to hide an expected failure.
function aws(args, { quiet = false } = {}) {
  if (!quiet) console.log('$ aws ' + args.map(a => /^[\w./:=@-]+$/.test(a) ? a : `'${a}'`).join(' '));
  try {
    const text = execFileSync('aws', [...args, '--output', 'json'], {
      encoding: 'utf8', env: { ...process.env, AWS_PAGER: '' }, stdio: ['ignore', 'pipe', quiet ? 'ignore' : 'inherit'],
    });
    return text.trim() ? JSON.parse(text) : {};
  } catch (error) {
    if (quiet) return null;
    if (error.code === 'ENOENT') console.error('The AWS CLI is not installed. Lesson 2.1 has the link.');
    else console.error('\nThat command failed. If you are not signed in, run: aws login');
    process.exit(1);
  }
}

function account() {
  const { Account: id, Arn: who } = aws(['sts', 'get-caller-identity']);
  return { id, who };
}
function currentRegion() {
  // `aws configure get` prints plain text, so it does not go through aws().
  let name = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || '';
  if (!name) {
    try { name = execFileSync('aws', ['configure', 'get', 'region'], { encoding: 'utf8' }).trim(); } catch { /* none set */ }
  }
  if (!name) {
    console.error('No region is set. Find yours in AWS Settings, then run: aws configure set region <code>');
    process.exit(1);
  }
  return name;
}
// Only your account can create names with this ending.
const bucketName = (id, region) => `encore-lab-${id}-${region}-an`;

function look() {
  const { id, who } = account(), region = currentRegion();
  const zones = aws(['ec2', 'describe-availability-zones', '--region', region, '--filters', 'Name=zone-type,Values=availability-zone']).AvailabilityZones;
  console.log(`\nAccount  ${id}\nYou are  ${who}\nRegion   ${region}\nZones    ${zones.map(z => z.ZoneName).join(', ')}`);
  if (who.endsWith(':root')) console.log('\nYou are signed in as the root user. Lesson 2.1 explains why to avoid that.');
}

function alarm(email) {
  if (!/^[^\s@,=]+@[^\s@,=]+\.[^\s@,=]+$/.test(email ?? '')) {
    console.error('Add your email address: node labs/2.1/cloud.mjs alarm you@example.org');
    process.exit(1);
  }
  const { id } = account();
  if (aws(['budgets', 'describe-budget', '--account-id', id, '--budget-name', BUDGET], { quiet: true })) {
    console.log(`\nThe alarm ${BUDGET} already exists. Nothing was changed.`);
    return;
  }
  const budget = {
    BudgetName: BUDGET, BudgetType: 'COST', TimeUnit: 'MONTHLY', BudgetLimit: { Amount: '10', Unit: 'USD' },
    // Without this line, free credits would hide what you use until they are gone.
    CostTypes: { IncludeCredit: false },
  };
  const notifications = [10, 50, 100].map(percent => ({
    Notification: { NotificationType: 'ACTUAL', ComparisonOperator: 'GREATER_THAN', Threshold: percent, ThresholdType: 'PERCENTAGE' },
    Subscribers: [{ SubscriptionType: 'EMAIL', Address: email }],
  }));
  aws(['budgets', 'create-budget', '--account-id', id, '--budget', JSON.stringify(budget), '--notifications-with-subscribers', JSON.stringify(notifications)]);
  console.log(`\nDone. AWS will write to ${email} when a month's usage passes $1, $5 and $10.\nThe figures can be half a day old. This alarm informs you. It stops nothing.`);
}

async function store() {
  const { id } = account(), region = currentRegion(), bucket = bucketName(id, region);
  if (!aws(['s3api', 'head-bucket', '--bucket', bucket, '--region', region], { quiet: true })) {
    aws(['s3api', 'create-bucket', '--bucket', bucket, '--bucket-namespace', 'account-regional', '--region', region,
      // us-east-1 is the one region that does not accept its own name here.
      ...(region === 'us-east-1' ? [] : ['--create-bucket-configuration', `LocationConstraint=${region}`])]);
  }
  const folder = mkdtempSync(join(tmpdir(), 'encore-'));
  try {
    writeFileSync(join(folder, FILE), 'Doors open at 19:00.\n');
    aws(['s3api', 'put-object', '--bucket', bucket, '--key', FILE, '--body', join(folder, FILE), '--content-type', 'text/plain', '--region', region]);
  } finally { rmSync(folder, { recursive: true }); }
  const files = aws(['s3api', 'list-objects-v2', '--bucket', bucket, '--region', region]).Contents ?? [];
  console.log(`\nYou can see: ${files.map(f => `${f.Key} (${f.Size} bytes)`).join(', ')}`);
  const address = `https://${bucket}.s3.${region}.amazonaws.com/${FILE}`;
  try {
    const { status } = await fetch(address);
    console.log(`A stranger asks for ${address}\nand receives: ${status}${status === 403 ? ' Forbidden. New buckets are private.' : ''}`);
  } catch { console.log(`Open ${address} in a private browser window. You should be refused.`); }
  console.log('\nWhen you have looked around, run: node labs/2.1/cloud.mjs clean');
}

function clean(what) {
  const { id } = account(), region = currentRegion(), bucket = bucketName(id, region);
  if (aws(['s3api', 'head-bucket', '--bucket', bucket, '--region', region], { quiet: true })) {
    aws(['s3api', 'delete-object', '--bucket', bucket, '--key', FILE, '--region', region]);
    // AWS refuses to delete a bucket that still holds other files, so nothing of yours is lost.
    aws(['s3api', 'delete-bucket', '--bucket', bucket, '--region', region]);
    console.log(`\nDeleted ${bucket}.`);
  } else console.log(`\nThere is no bucket named ${bucket} that you can reach in ${region}.`);
  if (what === 'alarm') {
    aws(['budgets', 'delete-budget', '--account-id', id, '--budget-name', BUDGET]);
    console.log('Deleted the alarm. Nobody will tell you about costs now.');
  } else console.log('The spending alarm stays. It is free.');
}

const [step, value] = process.argv.slice(2);
const steps = { look, alarm, store, clean };
if (!Object.hasOwn(steps, step ?? '')) {
  console.log('Usage: node labs/2.1/cloud.mjs look | alarm <email> | store | clean [alarm]');
  process.exit(step ? 1 : 0);
}
await steps[step](value);
