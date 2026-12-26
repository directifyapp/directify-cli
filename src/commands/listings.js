import { Command } from 'commander';
import { api, resolveDirectory } from '../utils/api.js';
import { printTable, printJson, printSuccess, printError } from '../utils/output.js';
import { localized, parseTranslations, translateHelp, LOCALE_HELP, TRANSLATIONS_JSON_HELP } from '../utils/translations.js';
import { readFileSync } from 'fs';
import ora from 'ora';

const listings = new Command('listings').description('Manage listings (projects)');

/** --per-page takes a whole number from 1 to 500. */
function parsePerPage(value) {
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 500) {
    throw new Error(`Invalid --per-page "${value}". Use a whole number from 1 to 500.`);
  }
  return Number(value);
}

listings
  .command('list')
  .alias('ls')
  .description('List all listings (paginated)')
  .option('-d, --directory <id>', 'Directory ID')
  .option('--locale <code>', LOCALE_HELP)
  .option('--page <n>', 'Page number', '1')
  .option('--per-page <n>', 'Listings per page, 1 to 500 (default: 100)')
  .option(
    '--updated-since <date>',
    'Only listings updated at or after this moment, inclusive (ISO 8601 date and time, e.g. 2026-12-26T14:20:00Z). A change to only a listing\'s SEO fields or only its translations does not count'
  )
  .option('--json', 'Output as JSON')
  .action(async (opts) => {
    const spinner = ora('Fetching listings...').start();
    try {
      const dir = resolveDirectory(opts);
      const query = new URLSearchParams({ page: opts.page });
      if (opts.perPage !== undefined) query.set('per_page', parsePerPage(opts.perPage));
      if (opts.updatedSince) query.set('updated_since', opts.updatedSince);
      const data = await api.get(localized(`/directories/${dir}/projects?${query}`, opts.locale));
      spinner.stop();
      if (opts.json) {
        printJson(data);
      } else {
        const items = data.data || data;
        printTable(items, [
          { key: 'id', label: 'ID' },
          { key: 'name', label: 'Name', maxWidth: 35 },
          { key: 'slug', label: 'Slug', maxWidth: 25 },
          { key: 'submitter.email', label: 'Submitter', maxWidth: 30 },
          { key: 'is_active', label: 'Active' },
          { key: 'is_featured', label: 'Featured' },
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

listings
  .command('get <id>')
  .description('Get a specific listing')
  .option('-d, --directory <id>', 'Directory ID')
  .option('--locale <code>', LOCALE_HELP)
  .action(async (id, opts) => {
    try {
      const dir = resolveDirectory(opts);
      const data = await api.get(localized(`/directories/${dir}/projects/${id}`, opts.locale));
      printJson(data.data || data);
    } catch (err) {
      printError(err.message);
      process.exit(1);
    }
  });

listings
  .command('create')
  .description('Create a new listing')
  .requiredOption('--name <name>', 'Listing name')
  .option('--url <url>', 'Website URL')
  .option('--slug <slug>', 'URL slug')
  .option('--description <text>', 'Short description')
  .option('--content <text>', 'Full content (markdown)')
  .option('--image-url <url>', 'Cover image URL')
  .option('--image-alt <text>', 'Alt text for the cover image')
  .option('--logo-url <url>', 'Logo URL')
  .option('--logo-alt <text>', 'Alt text for the logo')
  .option('--gallery <urls>', 'Extra gallery image URLs (comma-separated)')
  .option('--video-url <url>', 'Video URL (e.g. YouTube)')
  .option('--video-thumbnail-url <url>', 'Thumbnail image URL for the video')
  .option('--phone <number>', 'Phone number')
  .option('--email <email>', 'Email address')
  .option('--address <address>', 'Physical address')
  .option('--lat <n>', 'Latitude', parseFloat)
  .option('--lng <n>', 'Longitude', parseFloat)
  .option('--social <key=url...>', 'Social links (repeatable, e.g. --social twitter=https://x.com/acme)', collect, [])
  .option('--category-id <id>', 'Primary category ID', parseInt)
  .option('--categories <ids>', 'Category IDs (comma-separated)')
  .option('--tags <ids>', 'Tag IDs (comma-separated)')
  .option('--organizers <ids>', 'Organizer IDs to link (comma-separated)')
  .option('--starts-at <date>', 'Date the listing goes live (e.g. "2026-08-01 09:00:00")')
  .option('--ends-at <date>', 'Date the listing expires (e.g. "2026-09-01 09:00:00")')
  .option('--featured', 'Mark as featured')
  .option('--nofollow', 'Add rel=nofollow to the outbound link')
  .option('--inactive', 'Create as inactive')
  .option('--seo-title <text>', 'SEO title')
  .option('--seo-description <text>', 'SEO description')
  .option('--head-html <html>', 'Custom HTML for the <head> of the listing page')
  .option('--field <key=value...>', 'Custom field values (repeatable)', collect, [])
  .option('--source-locale <code>', 'Language the listing is written in (e.g. es)')
  .option('--translate <locale.field=value...>', translateHelp('listings'), collect, [])
  .option('--translations <json>', TRANSLATIONS_JSON_HELP)
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (opts) => {
    const spinner = ora('Creating listing...').start();
    try {
      const dir = resolveDirectory(opts);
      const body = { name: opts.name };
      if (opts.url) body.url = opts.url;
      if (opts.slug) body.slug = opts.slug;
      if (opts.description) body.description = opts.description;
      if (opts.content) body.content = opts.content;
      if (opts.imageUrl) body.image_url = opts.imageUrl;
      if (opts.imageAlt) body.image_alt_text = opts.imageAlt;
      if (opts.logoUrl) body.logo_url = opts.logoUrl;
      if (opts.logoAlt) body.logo_alt_text = opts.logoAlt;
      if (opts.gallery) body.additional_image_urls = splitList(opts.gallery);
      if (opts.videoUrl) body.video_url = opts.videoUrl;
      if (opts.videoThumbnailUrl) body.video_thumbnail_url = opts.videoThumbnailUrl;
      if (opts.phone) body.phone_number = opts.phone;
      if (opts.email) body.email = opts.email;
      if (opts.address) body.address = opts.address;
      if (opts.lat !== undefined) body.latitude = opts.lat;
      if (opts.lng !== undefined) body.longitude = opts.lng;
      if (opts.social.length) body.social_links = parsePairs(opts.social);
      if (opts.categoryId !== undefined) body.category_id = opts.categoryId;
      if (opts.categories) body.categories = splitList(opts.categories).map(Number);
      if (opts.tags) body.tags = splitList(opts.tags).map(Number);
      if (opts.organizers) body.organizers = splitList(opts.organizers).map(Number);
      if (opts.startsAt) body.starts_at = opts.startsAt;
      if (opts.endsAt) body.ends_at = opts.endsAt;
      if (opts.featured) body.is_featured = true;
      if (opts.nofollow) body.is_no_follow = true;
      if (opts.inactive) body.is_active = false;
      if (opts.seoTitle) body.seo_title = opts.seoTitle;
      if (opts.seoDescription) body.seo_description = opts.seoDescription;
      if (opts.headHtml) body.head_html = opts.headHtml;

      // Custom fields
      for (const field of opts.field) {
        const [key, ...rest] = field.split('=');
        body[key] = rest.join('=');
      }

      if (opts.sourceLocale) body.source_locale = opts.sourceLocale;
      const translations = parseTranslations(opts);
      if (translations) body.translations = translations;
      const data = await api.post(`/directories/${dir}/projects`, body);
      spinner.stop();
      const result = data.data || data;
      printSuccess(`Listing created: ${result.name} (ID: ${result.id})`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

listings
  .command('update <id>')
  .description('Update a listing')
  .option('--name <name>', 'Listing name')
  .option('--url <url>', 'Website URL')
  .option('--slug <slug>', 'URL slug')
  .option('--description <text>', 'Short description')
  .option('--content <text>', 'Full content (markdown)')
  .option('--image-url <url>', 'Cover image URL')
  .option('--image-alt <text>', 'Alt text for the cover image')
  .option('--logo-url <url>', 'Logo URL')
  .option('--logo-alt <text>', 'Alt text for the logo')
  .option('--gallery <urls>', 'Extra gallery image URLs, replaces current set (comma-separated)')
  .option('--video-url <url>', 'Video URL (e.g. YouTube)')
  .option('--video-thumbnail-url <url>', 'Thumbnail image URL for the video')
  .option('--phone <number>', 'Phone number')
  .option('--email <email>', 'Email address')
  .option('--address <address>', 'Physical address')
  .option('--lat <n>', 'Latitude', parseFloat)
  .option('--lng <n>', 'Longitude', parseFloat)
  .option('--social <key=url...>', 'Social links, replaces current set (repeatable, e.g. --social twitter=https://x.com/acme)', collect, [])
  .option('--category-id <id>', 'Primary category ID', parseInt)
  .option('--categories <ids>', 'Category IDs (comma-separated)')
  .option('--tags <ids>', 'Tag IDs (comma-separated)')
  .option('--organizers <ids>', 'Organizer IDs to link, replaces current set (comma-separated; out-of-directory IDs are ignored)')
  .option('--starts-at <date>', 'Date the listing goes live (e.g. "2026-08-01 09:00:00")')
  .option('--ends-at <date>', 'Date the listing expires (e.g. "2026-09-01 09:00:00")')
  .option('--featured <bool>', 'Featured status (true/false)')
  .option('--nofollow <bool>', 'Add rel=nofollow to the outbound link (true/false)')
  .option('--active <bool>', 'Active status (true/false)')
  .option('--seo-title <text>', 'SEO title')
  .option('--seo-description <text>', 'SEO description')
  .option('--head-html <html>', 'Custom HTML for the <head> of the listing page')
  .option('--field <key=value...>', 'Custom field values (repeatable)', collect, [])
  .option('--source-locale <code>', 'Language the listing is written in (e.g. es)')
  .option('--translate <locale.field=value...>', translateHelp('listings'), collect, [])
  .option('--translations <json>', TRANSLATIONS_JSON_HELP)
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    const spinner = ora('Updating listing...').start();
    try {
      const dir = resolveDirectory(opts);
      const body = {};
      if (opts.name) body.name = opts.name;
      if (opts.url) body.url = opts.url;
      if (opts.slug) body.slug = opts.slug;
      if (opts.description) body.description = opts.description;
      if (opts.content) body.content = opts.content;
      if (opts.imageUrl) body.image_url = opts.imageUrl;
      if (opts.imageAlt) body.image_alt_text = opts.imageAlt;
      if (opts.logoUrl) body.logo_url = opts.logoUrl;
      if (opts.logoAlt) body.logo_alt_text = opts.logoAlt;
      if (opts.gallery) body.additional_image_urls = splitList(opts.gallery);
      if (opts.videoUrl) body.video_url = opts.videoUrl;
      if (opts.videoThumbnailUrl) body.video_thumbnail_url = opts.videoThumbnailUrl;
      if (opts.phone) body.phone_number = opts.phone;
      if (opts.email) body.email = opts.email;
      if (opts.address) body.address = opts.address;
      if (opts.lat !== undefined) body.latitude = opts.lat;
      if (opts.lng !== undefined) body.longitude = opts.lng;
      if (opts.social.length) body.social_links = parsePairs(opts.social);
      if (opts.categoryId !== undefined) body.category_id = opts.categoryId;
      if (opts.categories) body.categories = splitList(opts.categories).map(Number);
      if (opts.tags) body.tags = splitList(opts.tags).map(Number);
      if (opts.organizers) body.organizers = splitList(opts.organizers).map(Number);
      if (opts.startsAt) body.starts_at = opts.startsAt;
      if (opts.endsAt) body.ends_at = opts.endsAt;
      if (opts.featured !== undefined) body.is_featured = opts.featured === 'true';
      if (opts.nofollow !== undefined) body.is_no_follow = opts.nofollow === 'true';
      if (opts.active !== undefined) body.is_active = opts.active === 'true';
      if (opts.seoTitle) body.seo_title = opts.seoTitle;
      if (opts.seoDescription) body.seo_description = opts.seoDescription;
      if (opts.headHtml) body.head_html = opts.headHtml;

      for (const field of opts.field) {
        const [key, ...rest] = field.split('=');
        body[key] = rest.join('=');
      }

      if (opts.sourceLocale) body.source_locale = opts.sourceLocale;
      const translations = parseTranslations(opts);
      if (translations) body.translations = translations;
      const data = await api.put(`/directories/${dir}/projects/${id}`, body);
      spinner.stop();
      printSuccess(`Listing updated: ${data.data?.name || data.name}`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

listings
  .command('delete <id>')
  .description('Delete a listing')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (id, opts) => {
    const spinner = ora('Deleting listing...').start();
    try {
      const dir = resolveDirectory(opts);
      await api.delete(`/directories/${dir}/projects/${id}`);
      spinner.stop();
      printSuccess(`Listing ${id} deleted.`);
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

listings
  .command('exists')
  .description('Check if a listing with a given URL exists')
  .requiredOption('--url <url>', 'URL to check')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (opts) => {
    try {
      const dir = resolveDirectory(opts);
      const data = await api.post(`/directories/${dir}/projects/exists`, { url: opts.url });
      printSuccess(data.message);
    } catch (err) {
      printError(err.message);
      process.exit(1);
    }
  });

listings
  .command('bulk-create')
  .description('Bulk create listings from a JSON file')
  .requiredOption('--file <path>', 'Path to JSON file with listings array')
  .option('-d, --directory <id>', 'Directory ID')
  .action(async (opts) => {
    const spinner = ora('Creating listings...').start();
    try {
      const dir = resolveDirectory(opts);
      const content = readFileSync(opts.file, 'utf-8');
      const listings = JSON.parse(content);
      const body = { listings: Array.isArray(listings) ? listings : listings.listings };

      const data = await api.post(`/directories/${dir}/projects/bulk`, body);
      spinner.stop();
      printSuccess(`Created: ${data.total_created}, Errors: ${data.total_errors}`);
      if (data.errors && data.errors.length > 0) {
        console.log('\nErrors:');
        for (const err of data.errors) {
          printError(`  [${err.index}] ${err.name}: ${err.error}`);
        }
      }
    } catch (err) {
      spinner.stop();
      printError(err.message);
      process.exit(1);
    }
  });

function collect(value, previous) {
  return previous.concat([value]);
}

function splitList(value) {
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Turn ["twitter=https://x.com/acme"] into { twitter: "https://x.com/acme" }. */
function parsePairs(pairs) {
  const out = {};
  for (const pair of pairs) {
    const [key, ...rest] = pair.split('=');
    out[key.trim()] = rest.join('=');
  }
  return out;
}

export default listings;
