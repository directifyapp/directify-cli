import { Command } from 'commander';
import { api, resolveDirectory } from '../utils/api.js';
import { printTable, printJson, printSuccess, printError } from '../utils/output.js';
import { localized, parseTranslations, translateHelp, LOCALE_HELP, TRANSLATIONS_JSON_HELP } from '../utils/translations.js';
import ora from 'ora';

const articles = new Command('articles').description('Manage blog articles');

/** The articles endpoint takes SEO as a nested object; the CLI exposes it as flat flags. */
const SEO_KEYS = {
  seoTitle: 'title',
  seoDescription: 'description',
  seoKeywords: 'keywords',
  ogTitle: 'og_title',
  ogDescription: 'og_description',
  ogImage: 'og_image',
  twitterTitle: 'twitter_title',
  twitterDescription: 'twitter_description',
  twitterImage: 'twitter_image',
  canonical: 'canonical',
};

function buildSeo(opts) {
  const seo = {};
  for (const [optKey, apiKey] of Object.entries(SEO_KEYS)) {
    if (opts[optKey]) seo[apiKey] = opts[optKey];
  }
  return Object.keys(seo).length > 0 ? seo : undefined;
}

/** --author-id takes an author ID; "null" (or an empty value) means no author. */
function parseAuthorId(value) {
  if (value === '' || value === 'null') return null;
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid --author-id "${value}". Use an author ID (a whole number) or null.`);
  }
  return Number(value);
}

articles
  .command('list')
  .alias('ls')
  .description('List all articles')
  .option('-d, --directory <id>', 'Directory ID')
  .option('--locale <code>', LOCALE_HELP)
  .option('--page <n>', 'Page number', '1')
  .option('--json', 'Output as JSON')
  .action(async (opts) => {
    const spinner = ora('Fetching articles...').start();
    try {
      const dir = resolveDirectory(opts);
      const data = await api.get(localized(`/directories/${dir}/articles?page=${opts.page}`, opts.locale));
      spinner.stop();
      if (opts.json) {
        printJson(data);
      } else {
        const items = data.data || data;
        printTable(items, [
          { key: 'id', label: 'ID' },
          { key: 'title', label: 'Title', maxWidth: 40 },
          { key: 'slug', label: 'Slug', maxWidth: 25 },
          { key: 'author.name', label: 'Author', maxWidth: 20 },
          { key: 'active', label: 'Active' },
          { key: 'published_at', label: 'Published' },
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

articles
  .command('get <id>')
  .description('Get a specific article')
  .option('-d, --directory <id>', 'Directory ID')
  .option('--locale <code>', LOCALE_HELP)
  .action(async (id, opts) => {
    try {
      const dir = resolveDirectory(opts);
      const data = await api.get(localized(`/directories/${dir}/articles/${id}`, opts.locale));
      printJson(data.data || data);
    } catch (err) {
      printError(err.message);
      process.exit(1);
    }
  });

articles
  .command('create')
  .description('Create a new article')
  .requiredOption('--title <title>', 'Article title')
  .option('--slug <slug>', 'URL slug (auto-generated from title if not set)')
  .option('--content <text>', 'HTML content')
  .option('--markdown <text>', 'Markdown content')
  .option('--thumbnail-url <url>', 'Thumbnail image URL')
  .option('--thumbnail-alt <text>', 'Alt text for the thumbnail image')
  .option('--published-at <date>', 'Publish date (defaults to now; pass a past date to backdate or a future one to schedule)')
  .option('--categories <names>', 'Category names (comma-separated)')
  .option('--author <name>', 'Author name (matched to an existing author ignoring letter case; created if new)')
  .option('--author-id <id>', "ID of one of this directory's authors (wins over --author)")
  .option('--seo-title <text>', 'SEO title')
  .option('--seo-description <text>', 'SEO description')
  .option('--seo-keywords <text>', 'SEO keywords (comma-separated)')
  .option('--og-title <text>', 'Open Graph title')
  .option('--og-description <text>', 'Open Graph description')
  .option('--og-image <url>', 'Open Graph image URL')
  .option('--twitter-title <text>', 'Twitter card title')
  .option('--twitter-description <text>', 'Twitter card description')
  .option('--twitter-image <url>', 'Twitter card image URL')
  .option('--canonical <url>', "Canonical URL (defaults to the article's own URL)")
  .option('--inactive', 'Create as inactive')
  .option('--translate <locale.field=value...>', translateHelp('articles'), collect, [])
  .option('--translations <json>', TRANSLATIONS_JSON_HELP)
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (opts) => {
    const spinner = ora('Creating article...').start();
    try {
      const dir = resolveDirectory(opts);
      const body = { title: opts.title };
      if (opts.slug) body.slug = opts.slug;
      if (opts.content) body.content = opts.content;
      if (opts.markdown) body.markdown = opts.markdown;
      if (opts.thumbnailUrl) body.thumbnail_url = opts.thumbnailUrl;
      if (opts.thumbnailAlt) body.thumbnail_alt_text = opts.thumbnailAlt;
      if (opts.publishedAt) body.published_at = opts.publishedAt;
      if (opts.categories) body.categories = opts.categories.split(',').map((s) => s.trim());
      if (opts.author) body.author = opts.author;
      if (opts.authorId !== undefined) body.author_id = parseAuthorId(opts.authorId);
      const seo = buildSeo(opts);
      if (seo) body.seo = seo;
      body.active = !opts.inactive;

      const translations = parseTranslations(opts);
      if (translations) body.translations = translations;
      const data = await api.post(`/directories/${dir}/articles`, body);
      spinner.stop();
      const result = data.data || data;
      printSuccess(`Article created: ${result.title} (ID: ${result.id})`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

articles
  .command('update <id>')
  .description('Update an article')
  .option('--title <title>', 'Article title')
  .option('--slug <slug>', 'URL slug')
  .option('--content <text>', 'HTML content')
  .option('--markdown <text>', 'Markdown content')
  .option('--thumbnail-url <url>', 'Thumbnail image URL')
  .option('--thumbnail-alt <text>', 'Alt text for the thumbnail image')
  .option('--published-at <date>', 'Publish date (pass a past date to backdate or a future one to schedule)')
  .option('--categories <names>', 'Category names (comma-separated)')
  .option('--author <name>', 'Author name (matched to an existing author ignoring letter case; created if new); pass "" to remove the author')
  .option('--author-id <id>', "ID of one of this directory's authors (wins over --author); pass null to remove the author")
  .option('--seo-title <text>', 'SEO title')
  .option('--seo-description <text>', 'SEO description')
  .option('--seo-keywords <text>', 'SEO keywords (comma-separated)')
  .option('--og-title <text>', 'Open Graph title')
  .option('--og-description <text>', 'Open Graph description')
  .option('--og-image <url>', 'Open Graph image URL')
  .option('--twitter-title <text>', 'Twitter card title')
  .option('--twitter-description <text>', 'Twitter card description')
  .option('--twitter-image <url>', 'Twitter card image URL')
  .option('--canonical <url>', "Canonical URL (defaults to the article's own URL)")
  .option('--active <bool>', 'Active status (true/false)')
  .option('--translate <locale.field=value...>', translateHelp('articles'), collect, [])
  .option('--translations <json>', TRANSLATIONS_JSON_HELP)
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    const spinner = ora('Updating article...').start();
    try {
      const dir = resolveDirectory(opts);
      const body = {};
      if (opts.title) body.title = opts.title;
      if (opts.slug) body.slug = opts.slug;
      if (opts.content) body.content = opts.content;
      if (opts.markdown) body.markdown = opts.markdown;
      if (opts.thumbnailUrl) body.thumbnail_url = opts.thumbnailUrl;
      if (opts.thumbnailAlt) body.thumbnail_alt_text = opts.thumbnailAlt;
      if (opts.publishedAt) body.published_at = opts.publishedAt;
      if (opts.categories) body.categories = opts.categories.split(',').map((s) => s.trim());
      // An empty --author is sent on purpose: it removes the author.
      if (opts.author !== undefined) body.author = opts.author;
      if (opts.authorId !== undefined) body.author_id = parseAuthorId(opts.authorId);
      if (opts.active !== undefined) body.active = opts.active === 'true';
      const seo = buildSeo(opts);
      if (seo) body.seo = seo;

      const translations = parseTranslations(opts);
      if (translations) body.translations = translations;
      const data = await api.put(`/directories/${dir}/articles/${id}`, body);
      spinner.stop();
      printSuccess(`Article updated: ${data.data?.title || data.title}`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

articles
  .command('delete <id>')
  .description('Delete an article')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    const spinner = ora('Deleting article...').start();
    try {
      const dir = resolveDirectory(opts);
      await api.delete(`/directories/${dir}/articles/${id}`);
      spinner.stop();
      printSuccess(`Article ${id} deleted.`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

articles
  .command('toggle <id>')
  .description('Toggle article active/inactive status')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    const spinner = ora('Toggling article...').start();
    try {
      const dir = resolveDirectory(opts);
      const data = await api.patch(`/directories/${dir}/articles/${id}/toggle`);
      spinner.stop();
      const result = data.data || data;
      printSuccess(`Article "${result.title}" is now ${result.active ? 'active' : 'inactive'}.`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

articles
  .command('exists')
  .description('Check if an article with a given slug exists')
  .requiredOption('--slug <slug>', 'Slug to check')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (opts) => {
    try {
      const dir = resolveDirectory(opts);
      const data = await api.post(`/directories/${dir}/articles/exists`, { slug: opts.slug });
      printSuccess(data.message);
    } catch (err) {
      printError(err.message);
      process.exit(1);
    }
  });

function collect(value, previous) {
  return previous.concat([value]);
}

export default articles;
