import { Command } from 'commander';
import { api, resolveDirectory } from '../utils/api.js';
import { printTable, printJson, printSuccess, printError } from '../utils/output.js';
import ora from 'ora';

const STATUSES = ['pending', 'approved', 'rejected'];

/** --status takes one of the three claim statuses. */
function parseStatus(value) {
  if (!STATUSES.includes(value)) {
    throw new Error(`Invalid --status "${value}". Use one of: ${STATUSES.join(', ')}.`);
  }
  return value;
}

/** A whole number of at least `min` (and at most `max`, when given). `name` is the option or argument shown in the error. */
function parseWholeNumber(value, name, { min = 1, max } = {}) {
  const number = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!(number >= min) || (max !== undefined && number > max)) {
    const range = max !== undefined ? `a whole number from ${min} to ${max}` : `a whole number, ${min} or more`;
    throw new Error(`Invalid ${name} "${value}". Use ${range}.`);
  }
  return number;
}

/** Shown after the help of `claims approve` and `claims reject`. */
const DECISION_HELP = `
Only a pending claim can be decided. Repeating the decision a claim already has
returns the claim unchanged and sends no second email, so a retry is safe. The
opposite decision on a decided claim fails with a 409 error. Needs edit access
(owner, manager or editor).`;

const claims = new Command('claims').description(
  "Manage listing claims (a visitor's request to take over a listing)"
);

claims
  .command('list')
  .alias('ls')
  .description('List claims, oldest first (paginated)')
  .option('-d, --directory <id>', 'Directory ID')
  .option('--status <status>', `Only claims with this status (${STATUSES.join(', ')})`)
  .option('--project-id <id>', 'Only the claims on this listing (listing ID)')
  .option('--per-page <n>', 'Claims per page, 1 to 500 (default: 100)')
  .option('--page <n>', 'Page number', '1')
  .option('--json', 'Output as JSON')
  .action(async (opts) => {
    const spinner = ora('Fetching claims...').start();
    try {
      const dir = resolveDirectory(opts);
      const query = new URLSearchParams();
      if (opts.status !== undefined) query.set('status', parseStatus(opts.status));
      if (opts.projectId !== undefined) query.set('project_id', parseWholeNumber(opts.projectId, '--project-id'));
      if (opts.perPage !== undefined) query.set('per_page', parseWholeNumber(opts.perPage, '--per-page', { max: 500 }));
      query.set('page', parseWholeNumber(opts.page, '--page'));
      const data = await api.get(`/directories/${dir}/claims?${query}`);
      spinner.stop();
      if (opts.json) {
        printJson(data);
      } else {
        const items = data.data || data;
        printTable(items, [
          { key: 'id', label: 'ID' },
          { key: 'status', label: 'Status' },
          { key: 'name', label: 'Claimant', maxWidth: 25 },
          { key: 'email', label: 'Email', maxWidth: 30 },
          { key: 'listing.name', label: 'Listing', maxWidth: 35 },
        ]);
        if (data.meta) {
          console.log(`\nPage ${data.meta.current_page} of ${data.meta.last_page} (${data.meta.total} total)`);
        }
      }
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

claims
  .command('get <id>')
  .description('Get a specific claim')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    try {
      const dir = resolveDirectory(opts);
      const claimId = parseWholeNumber(id, 'claim ID');
      const data = await api.get(`/directories/${dir}/claims/${claimId}`);
      printJson(data.data || data);
    } catch (err) {
      printError(err.message);
      process.exit(1);
    }
  });

claims
  .command('approve <id>')
  .description(
    "Approve a pending claim: the claimant becomes the listing's owner and is emailed their login details (the approval email, unless that notification is turned off in the directory's settings). Cannot be undone through the API"
  )
  .option('-d, --directory <id>', 'Directory ID')
  .option('--json', 'Output the claim as JSON')
  .addHelpText('after', DECISION_HELP)
  .action((id, opts) => decide(id, opts, 'approve', 'Approving claim...'));

claims
  .command('reject <id>')
  .description(
    'Reject a pending claim: the claimant receives the rejection email and the listing does not change. Cannot be undone through the API'
  )
  .option('-d, --directory <id>', 'Directory ID')
  .option('--json', 'Output the claim as JSON')
  .addHelpText('after', DECISION_HELP)
  .action((id, opts) => decide(id, opts, 'reject', 'Rejecting claim...'));

async function decide(id, opts, action, spinnerText) {
  const spinner = ora(spinnerText).start();
  try {
    const dir = resolveDirectory(opts);
    const claimId = parseWholeNumber(id, 'claim ID');
    const data = await api.post(`/directories/${dir}/claims/${claimId}/${action}`);
    spinner.stop();
    const claim = (data && data.data) || data || {};
    if (opts.json) {
      printJson(claim);
      return;
    }
    const listing = claim.listing && claim.listing.name ? ` on "${claim.listing.name}"` : '';
    const claimant = claim.email ? ` (${claim.email})` : '';
    printSuccess(`Claim ${claimId}${listing} is ${claim.status || (action === 'approve' ? 'approved' : 'rejected')}${claimant}.`);
  } catch (err) {
    spinner.stop();
    printError(err.message);
    process.exit(1);
  }
}

export default claims;
