import { Command } from 'commander';
import { readFileSync } from 'fs';
import { api, resolveDirectory } from '../utils/api.js';
import { printTable, printJson, printSuccess, printError } from '../utils/output.js';
import ora from 'ora';

const PLACEMENTS = ['all', 'home', 'listings', 'blog', 'articles', 'custom_pages', 'categories', 'submit'];

/** --placement takes one of the page groups the API knows. */
function parsePlacement(value) {
  if (!PLACEMENTS.includes(value)) {
    throw new Error(`Invalid --placement "${value}". Use one of: ${PLACEMENTS.join(', ')}.`);
  }
  return value;
}

/** The CSS from --css or --css-file; undefined when neither was passed. */
function readCss(opts) {
  if (opts.css !== undefined && opts.cssFile !== undefined) {
    throw new Error('Pass either --css or --css-file, not both.');
  }
  return opts.cssFile !== undefined ? readFileSync(opts.cssFile, 'utf-8') : opts.css;
}

/** Shown after the help of `custom-css create` and `custom-css update`. */
const CSS_HELP = `
CSS only: plain CSS without <style> tags, up to 100000 characters. JavaScript and
HTML are managed in the dashboard (Settings > Custom Codes). Changes are live at
once.`;

const UPDATE_HELP = `${CSS_HELP}

The CSS you pass replaces the entry's whole CSS. To add a rule, save the current
CSS first, edit it and send all of it back:

  directify custom-css get 7 | jq -r '.css // ""' > custom.css
  directify custom-css update 7 --css-file custom.css

The placement of an entry that also holds JavaScript or HTML can only be changed
in the dashboard.`;

const customCss = new Command('custom-css').description(
  'Manage custom CSS (the CSS of the entries under Settings > Custom Codes)'
);

customCss
  .command('list')
  .alias('ls')
  .description('List all custom CSS entries, oldest first')
  .option('-d, --directory <id>', 'Directory ID')
  .option('--json', 'Output as JSON')
  .action(async (opts) => {
    const spinner = ora('Fetching custom CSS...').start();
    try {
      const dir = resolveDirectory(opts);
      const data = await api.get(`/directories/${dir}/custom-codes`);
      spinner.stop();
      const items = data.data || data;
      if (opts.json) {
        printJson(items);
      } else {
        printTable(
          items.map((item) => ({
            ...item,
            css_length: (item.css || '').length,
            other_sections: (item.other_sections || []).join(', '),
          })),
          [
            { key: 'id', label: 'ID' },
            { key: 'name', label: 'Name', maxWidth: 40 },
            { key: 'placement', label: 'Placement' },
            { key: 'css_length', label: 'CSS chars' },
            { key: 'other_sections', label: 'Other sections', maxWidth: 40 },
          ]
        );
      }
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

customCss
  .command('get <id>')
  .description('Get a specific custom CSS entry with its full CSS')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    try {
      const dir = resolveDirectory(opts);
      const data = await api.get(`/directories/${dir}/custom-codes/${id}`);
      printJson(data.data || data);
    } catch (err) {
      printError(err.message);
      process.exit(1);
    }
  });

customCss
  .command('create')
  .description('Create a custom CSS entry (pass the CSS with --css or --css-file)')
  .requiredOption('--name <name>', 'Name shown in the dashboard (max 255 characters)')
  .option('--css <css>', 'The CSS')
  .option('--css-file <path>', 'Read the CSS from this file')
  .option('--placement <placement>', `Pages the CSS applies to (${PLACEMENTS.join(', ')}; default: all)`)
  .option('-d, --directory <id>', 'Directory ID')
  .addHelpText('after', CSS_HELP)
  .action(async (opts) => {
    const spinner = ora('Creating custom CSS...').start();
    try {
      const dir = resolveDirectory(opts);
      const css = readCss(opts);
      if (css === undefined) throw new Error('Pass the CSS with --css or --css-file.');
      const body = { name: opts.name, css };
      if (opts.placement !== undefined) body.placement = parsePlacement(opts.placement);
      const data = await api.post(`/directories/${dir}/custom-codes`, body);
      spinner.stop();
      printSuccess(`Custom CSS created: ${data.data?.name || data.name} (ID: ${data.data?.id || data.id})`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

customCss
  .command('update <id>')
  .description("Update a custom CSS entry (--css and --css-file replace the entry's whole CSS)")
  .option('--name <name>', 'Name shown in the dashboard (max 255 characters)')
  .option('--css <css>', 'The complete new CSS')
  .option('--css-file <path>', 'Read the complete new CSS from this file')
  .option('--placement <placement>', `Pages the CSS applies to (${PLACEMENTS.join(', ')})`)
  .option('-d, --directory <id>', 'Directory ID')
  .addHelpText('after', UPDATE_HELP)
  .action(async (id, opts) => {
    const spinner = ora('Updating custom CSS...').start();
    try {
      const dir = resolveDirectory(opts);
      const css = readCss(opts);
      const body = {};
      if (opts.name !== undefined) body.name = opts.name;
      if (css !== undefined) body.css = css;
      if (opts.placement !== undefined) body.placement = parsePlacement(opts.placement);
      if (Object.keys(body).length === 0) {
        throw new Error('Nothing to change. Pass at least one option (see --help).');
      }
      const data = await api.put(`/directories/${dir}/custom-codes/${id}`, body);
      spinner.stop();
      printSuccess(`Custom CSS updated: ${data.data?.name || data.name}`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

customCss
  .command('delete <id>')
  .description('Delete a custom CSS entry (an entry that also holds JavaScript or HTML can only be deleted in the dashboard)')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    const spinner = ora('Deleting custom CSS...').start();
    try {
      const dir = resolveDirectory(opts);
      await api.delete(`/directories/${dir}/custom-codes/${id}`);
      spinner.stop();
      printSuccess(`Custom CSS ${id} deleted.`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

export default customCss;
