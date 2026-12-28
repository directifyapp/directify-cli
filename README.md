# Directify CLI

Official command-line tool for [Directify](https://directify.app) - manage your directory websites, listings, categories, tags, and articles from the terminal.

## Installation

```bash
npm install -g directify-cli
```

Or run directly with npx:

```bash
npx directify-cli --help
```

## Quick Start

### 1. Get your API token

Go to your Directify dashboard: **Settings > API** and generate a new token.

### 2. Authenticate

```bash
directify auth login YOUR_API_TOKEN
```

### 3. Set your default directory

```bash
# List your directories to find the ID
directify directories list

# Set the default so you don't need --directory on every command
directify config set-directory 123
```

### 4. Start managing

```bash
# List listings
directify listings list

# Create a listing
directify listings create --name "Bella Trattoria" --description "Authentic Italian cuisine" --address "123 Main St"

# Create a category
directify categories create --title "Italian" --icon "🍝"
```

## Commands

### Authentication

```bash
directify auth login <token>    # Authenticate with your API token
directify auth logout           # Remove stored token
directify auth status           # Check authentication status
```

### Configuration

```bash
directify config set-directory <id>   # Set default directory
directify config get-directory        # Show default directory
```

### Directories

```bash
directify directories list            # List all your directories
directify dirs ls                     # Short alias
directify dirs ls --json              # Output as JSON
```

### Languages

For multi-language directories, see which languages a directory is published in (code, tag, name, default, RTL, URL) plus its auto-translate and do-not-translate lists:

```bash
directify languages list
directify langs ls --json
```

### Categories

```bash
# List
directify categories list
directify cats ls --json

# Create
directify categories create --title "Italian" --icon "🍝" --description "Italian restaurants"
directify categories create --title "Japanese" --parent-id 5 --order 2

# Update
directify categories update 42 --title "Italian Cuisine" --order 1

# Use an image instead of an emoji as the icon (settable on create and update)
directify categories update 42 --custom-icon-url "https://cdn.example.com/pasta.png"

# Delete
directify categories delete 42

# Get details
directify categories get 42
```

### Tags

```bash
# List
directify tags list
directify tags ls --json

# Create
directify tags create --title "Featured" --color "#f59e0b" --text-color "#ffffff"
directify tags create --title "New" --heroicon "heroicon-o-sparkles"

# Update
directify tags update 10 --title "Hot" --color "#ef4444"

# Delete
directify tags delete 10
```

### Custom Fields

```bash
# List / get
directify fields list                 # List all custom fields
directify fields ls --json            # Output as JSON
directify fields get 12

# Create (label + type required)
directify fields create \
  --label "Price Range" \
  --type select \
  --options "$,$$,$$$" \
  --filterable \
  --on-card

directify fields create --label "Founded Year" --type number

# Update / delete
directify fields update 12 --label "Pricing Tier" --required true
directify fields delete 12
```

Field types: `text`, `number`, `date`, `file_upload`, `url`, `email`, `rich_editor`, `markdown`, `textarea`, `checkbox`, `rating`, `select`, `list`, `multi_select`, `button`, `javascript`, `html`. The `--name` (machine key) is auto-derived from `--label` if omitted. Set a field's value on a listing via `listings create/update --field "name=value"`.

### Listings

```bash
# List (paginated)
directify listings list
directify listings list --page 2
directify listings ls --json

# 1 to 500 per page (default 100), and only what changed since a point in time
directify listings list --per-page 500
directify listings list --updated-since 2026-12-26T14:20:00Z --per-page 500 --json

# Get a specific listing
directify listings get 456

# Create
directify listings create \
  --name "Bella Trattoria" \
  --url "https://bellatrattoria.com" \
  --description "Authentic Italian cuisine" \
  --address "123 Main Street, New York" \
  --phone "+1-212-555-1234" \
  --email "info@bellatrattoria.com" \
  --categories 1,5,12 \
  --tags 3,7 \
  --organizers 5,8 \
  --featured \
  --field "price_range=2" \
  --field "cuisine_type=Italian, Pasta"

# Update (--organizers replaces the listing's current organizer links)
directify listings update 456 \
  --name "Bella Trattoria NYC" \
  --organizers 5 \
  --featured true \
  --field "hours_of_operation=Mon | 11:00 - 22:00"

# Expiring listings: hidden until --starts-at, expired after --ends-at
directify listings update 456 \
  --starts-at "2026-08-01 09:00:00" \
  --ends-at "2026-09-01 09:00:00"

# Media, social links and SEO
directify listings update 456 \
  --video-url "https://youtube.com/embed/abc" \
  --gallery "https://cdn.example.com/1.jpg,https://cdn.example.com/2.jpg" \
  --social "twitter=https://x.com/bella" \
  --social "instagram=https://instagram.com/bella" \
  --seo-title "Bella Trattoria — Italian in NYC"

# Delete
directify listings delete 456

# Check if URL exists
directify listings exists --url "https://example.com"

# Bulk create from JSON file
directify listings bulk-create --file ./listings.json
```

#### Bulk Create JSON Format

Create a JSON file with an array of listings:

```json
{
  "listings": [
    {
      "name": "Restaurant One",
      "url": "https://restaurant-one.com",
      "description": "Great food",
      "categories": [1, 2],
      "tags": [3],
      "organizers": [5],
      "price_range": "2",
      "cuisine_type": "Italian"
    },
    {
      "name": "Restaurant Two",
      "url": "https://restaurant-two.com",
      "description": "Amazing sushi",
      "categories": [3],
      "cuisine_type": "Japanese"
    }
  ]
}
```

Then run:

```bash
directify listings bulk-create --file ./listings.json
```

> **Linking organizers:** `--organizers` (and the `organizers` array in the bulk JSON) takes a comma-separated list of organizer IDs to associate the listing with. Only organizers in the same directory are linked; out-of-directory IDs are ignored. On `update`, the list replaces the listing's current organizers. Use `directify organizers list` to find the IDs.

> **Submitter:** every listing has a read-only `submitter` (`id`, `name`, `email`): the account that submitted or claimed it. For listings added from the dashboard, an import or the API it is the directory owner (or the team member who added it). `listings list` shows the submitter's email; `listings get` and `--json` return the whole object. It is not the listing's own contact email (`--email`), and it cannot be set.

> **Only what changed:** `listings list --updated-since <date>` returns only the listings whose `updated_at` is at or after that moment (an ISO 8601 date and time, with or without a UTC offset). The order stays by ID and it combines with `--per-page` and `--page`. The comparison is inclusive, so for a sync store the time your run started and pass it on the next run. `updated_at` moves when a listing's own fields or custom field values change, when a claim on it is approved, and when its categories, tags or organizers change through the API. It does not move when only the listing's SEO fields change (`seo_title`, `seo_description`, `og_image`, `schema`, `head_html`) or when only its translations change, so a sync that relies on `--updated-since` will not see those two kinds of change. Deleted listings are not reported. A page of 500 listings is a large response (around 3 MB for listings with a few kilobytes of text and 14 custom fields).

### Claims

A claim is a visitor's request to take over a listing.

```bash
# List (oldest first), or only the ones waiting for a decision
directify claims list
directify claims list --status pending
directify claims ls --json

# The claims on one listing, 50 per page
directify claims list --project-id 9 --per-page 50 --page 2

# Get a specific claim
directify claims get 42

# Approve: the claimant becomes the listing's owner and is emailed their login details
# (the approval email, unless that notification is turned off in the directory's settings)
directify claims approve 42

# Reject: the claimant receives the rejection email; the listing does not change
directify claims reject 42
```

`claims list` shows the claim ID, its status (`pending`, `approved` or `rejected`), the claimant's name and email, and the listing's name; `--json` returns everything, including `proof`, `via_invite`, `admin_notes` and the listing's `submitter`. `--status` takes `pending`, `approved` or `rejected`, `--project-id` a listing ID, `--per-page` a whole number from 1 to 500 (default 100).

> **Approve and reject** do exactly what the Approve and Reject buttons in the dashboard do, including the `claim.approved` / `claim.rejected` webhook, and neither can be undone through the API. Only a pending claim can be decided. Repeating the decision a claim already has returns the claim unchanged and sends no second email, so a retried command is safe; the opposite decision on a decided claim fails with a 409 error. Listing and getting claims works for every role that can use the API; approving and rejecting need edit access (owner, manager or editor), and a viewer gets an "Access denied" error.

### Organizers

Organizers (agencies, studios, event hosts, etc.) can be linked to multiple listings.

```bash
# List / get
directify organizers list
directify organizers get 5

# Create
directify organizers create --name "Acme Events" --website "https://acme-events.com"

# Update / delete
directify organizers update 5 --name "Acme Events Co."
directify organizers delete 5
```

To link an organizer to a listing, pass its ID via `--organizers` on `listings create`/`update` (see above).

### Articles

```bash
# List
directify articles list
directify articles list --page 2 --json

# Get
directify articles get 789

# Create
directify articles create \
  --title "Best Italian Restaurants in NYC" \
  --markdown "# Top Picks\n\nHere are our favorites..." \
  --categories "Reviews,Italian" \
  --author "Ada Writer" \
  --thumbnail-url "https://example.com/image.jpg" \
  --seo-title "Best Italian Restaurants" \
  --seo-description "Discover the top Italian restaurants in New York City"

# Update
directify articles update 789 --title "Updated Title" --active true

# Set the author by name or by ID, or remove it
directify articles update 789 --author "Ada Writer"
directify articles update 789 --author-id 3
directify articles update 789 --author-id null

# Toggle active/inactive
directify articles toggle 789

# Delete
directify articles delete 789

# Check if slug exists
directify articles exists --slug "best-italian-restaurants"
```

> **Authors:** `--author` takes a name. It is matched against the directory's authors without regard to letter case; if no author has that name, one is created. `--author-id` takes the ID of one of the directory's authors and wins when both are given. On `update`, `--author-id null` (or `--author ""`) removes the author, and leaving both out keeps the current one. `articles list` shows the author's name; `articles get` and `--json` return the whole `author` object (`id`, `name`, `bio`, `url`, `avatar_url`), or `null`.

### Custom Pages

```bash
# List (paginated, in menu order then by ID)
directify pages list
directify pages list --page 2
directify pages ls --json

# 1 to 500 per page (default 100)
directify pages list --per-page 500 --json

# Get
directify pages get 12

# Create a page in the navbar
directify pages create \
  --title "About Us" \
  --markdown "# About Us\n\nWe are a directory of the best restaurants..." \
  --placement navbar \
  --seo-title "About Us" \
  --seo-description "Learn about our restaurant directory"

# Create a programmatic SEO page (unlisted by default)
directify pages create \
  --title "NYC vs Chicago Pizza" \
  --markdown "# NYC vs Chicago Pizza\n\nA detailed comparison..." \
  --seo-title "Best Pizza: NYC vs Chicago Compared" \
  --seo-description "Compare pizza styles between New York and Chicago"

# Create a footer link
directify pages create \
  --title "Terms of Service" \
  --markdown "# Terms of Service\n\n..." \
  --placement footer \
  --order 1

# Create an external link in the navbar
directify pages create \
  --title "Submit a Listing" \
  --external-url "https://forms.google.com/your-form" \
  --placement navbar \
  --new-tab

# Update
directify pages update 12 --title "Updated Title" --placement footer

# Toggle published/unpublished
directify pages toggle 12

# Delete
directify pages delete 12
```

> **More than 100 custom pages:** `pages list` returns 100 per page, in menu order and then by ID. The line under the table (`Page 1 of 3 (240 total)`) and `meta.last_page` / `meta.total` in the `--json` output tell how many pages of results there are: pass `--page 2`, `--page 3` and so on, or raise `--per-page` (a whole number from 1 to 500). Every custom page comes with its full `markdown`, so a high `--per-page` is a large response.

### Theme

Everything the Theme Editor controls — template, colors, fonts, hero, homepage sections, footer, images, labels — read as one JSON document and changed with a partial update that is live at once.

```bash
# The current theme (add --options for the valid values of this template)
directify theme get
directify theme options

# Brand colors, fonts, template
directify theme set --palette ocean
directify theme set --primary "#1f2937" --accent "#f97316" --font Inter
directify theme set --template restaurant --set template_settings.hero_city_search=true

# Hero text, images (from URLs), footer and any other key by dotted path
directify theme set --hero-title "Best coffee in Austin" --hero-subtitle "Hand-picked cafés"
directify theme set --logo https://example.com/logo.png --favicon https://example.com/favicon.png
directify theme set --set footer.enabled=true --set footer.copyright_text="© 2026 Austin Coffee"
directify theme set --set custom_css_vars.--radius-box=1.5rem
directify theme set --set 'homepage.sections=[{"key":"cta","enabled":false}]'

# Translations of the hero texts and labels
directify theme set --translate 'es.hero.title=El mejor café de Austin'

# A whole body as JSON
directify theme set --file theme.json

# Look at the result
directify theme preview --page home --width 375 --out home-mobile.png
```

`custom_css_vars` takes plain CSS values only (no braces, semicolons or `url()`). For CSS rules, use `custom-css`.

### Custom CSS

CSS rules for what the theme has no setting for: selectors, media queries, `::before` and so on. These are the entries under **Settings > Custom Codes** in the dashboard.

```bash
# List / get
directify custom-css list
directify custom-css ls --json
directify custom-css get 7

# Create, from a file or inline
directify custom-css create --name "Listing card layout" --css-file ./cards.css
directify custom-css create --name "Home hero" --placement home --css ".hero { min-height: 60vh; }"

# Change the CSS: save the current CSS, edit it, send all of it back
directify custom-css get 7 | jq -r '.css // ""' > custom.css
directify custom-css update 7 --css-file custom.css

# Rename it or change the pages it applies to
directify custom-css update 7 --name "Cards" --placement listings

# Delete
directify custom-css delete 7
```

`--placement` is the pages the CSS applies to: `all` (the default), `home`, `listings`, `blog`, `articles`, `custom_pages`, `categories` or `submit`. The CSS is plain CSS without `<style>` tags, up to 100,000 characters. Changes are live at once; look at the result with `directify theme preview`.

> **An update replaces the entry's whole CSS.** Rules you leave out of `--css` / `--css-file` are gone, so start from the current CSS as shown above.

> **CSS only:** these commands never read or write JavaScript or HTML. `other_sections` names the parts of an entry that hold JavaScript or HTML added in the dashboard. Such an entry can have its name and CSS changed, but changing its placement or deleting it fails with a validation error: do that in the dashboard. Custom CSS works for the directory's owner and managers, on a plan with both API access and custom code (Professional and up); otherwise the commands fail with an "Access denied" error.

## Multi-language Directories

**Reading in a language.** Every `list` and `get` command for listings, categories, tags, custom fields, organizers, articles and pages takes `--locale <code>`; text then comes back in that language. Without it, records come back as stored.

```bash
directify listings list --locale es
directify categories get 42 --locale fr --json
```

Records of multilingual directories include a `translations` object (e.g. `{"es": {"name": "Café de Joe"}}`), and listings include `source_locale` (the language the listing was written in).

**Writing translations.** Every `create` and `update` command takes:

- `--translate <locale>.<field>=<value>` (repeatable) to set one field in one language. An empty value or `null` removes that translation.
- `--translations '<json>'` to pass the whole object at once. When both are given, `--translate` entries are merged on top of the JSON.

```bash
directify listings create --name "Joe's Cafe" \
  --translate es.name="Café de Joe" \
  --translate es.description="El mejor café del barrio"

directify categories update 42 --translations '{"es":{"title":"Restaurantes"},"fr":{"title":"Restaurants"}}'

# Remove the Spanish name translation
directify listings update 456 --translate es.name=null

# Listing written in Spanish (the default language is then a translation)
directify listings create --name "Café de Joe" --source-locale es
```

`--locale` is for reads only; on writes, use `--translate` / `--translations`.

Translatable fields:

| Resource | Fields |
|----------|--------|
| Listings | `name`, `slug`, `description`, `content`, `seo_title`, `seo_description` |
| Categories | `title`, `slug`, `display_name`, `description`, `content`, `filter_group`, `seo_title`, `seo_description` |
| Tags | `title` |
| Articles | `title`, `slug`, `content`, `markdown`, `seo_title`, `seo_description` |
| Pages | `title`, `slug`, `markdown`, `seo_title`, `seo_description` |
| Organizers | `name`, `slug`, `description`, `content` |
| Custom fields | `label`, `placeholder`, `description`, `value_prefix`, `value_suffix` |

**Bulk create.** Each listing in a `bulk-create` JSON file may include `translations` and `source_locale`; they are sent as-is:

```json
{
  "listings": [
    {
      "name": "Joe's Cafe",
      "source_locale": "en",
      "translations": { "es": { "name": "Café de Joe" } }
    }
  ]
}
```

Use `directify languages list` to see which language codes a directory accepts.

## Global Options

All resource commands support these options:

| Option | Description |
|--------|-------------|
| `-d, --directory <id>` | Directory ID (overrides default) |
| `--json` | Output as JSON (on list commands) |
| `--locale <code>` | Return text in this language (on list/get commands) |
| `--help` | Show help for a command |

## Custom Fields

When creating or updating listings, you can set custom field values using the `--field` flag:

```bash
directify listings create \
  --name "My Restaurant" \
  --field "price_range=3" \
  --field "cuisine_type=Italian, Pizza" \
  --field "hours_of_operation=Mon | 11:00 - 22:00
Tue | 11:00 - 22:00
Wed | Closed" \
  --field "menu_highlights=Carbonara | Classic Roman pasta | \$22
Margherita | Fresh mozzarella | \$18"
```

Use `directify fields list` to see available custom fields and their names.

## Using with LLMs / AI Agents

The CLI is designed to work well with AI-powered workflows. Use `--json` output for machine-readable responses:

```bash
# Get all listings as JSON for processing
directify listings list --json | jq '.data[].name'

# Pipe data between commands
directify listings get 456 --json | jq '.categories'
```

## Rate Limits

The API allows **120 requests per minute** per directory. If you hit the rate limit, the CLI will show an error message. Implement delays between requests for bulk operations.

## Configuration Storage

The CLI stores your auth token and default directory in your system's config directory:

- **macOS**: `~/Library/Preferences/directify-cli-nodejs/`
- **Linux**: `~/.config/directify-cli-nodejs/`
- **Windows**: `%APPDATA%/directify-cli-nodejs/`

## Troubleshooting

### "Not authenticated" error
Run `directify auth login <token>` with your API token from Settings > API.

### "No directory specified" error
Either pass `--directory <id>` or set a default: `directify config set-directory <id>`

### "Rate limit exceeded" error
Wait a moment and retry. The limit is 120 requests per minute per directory.

### "Validation error"
Check the error details for which fields failed validation. Use `directify fields list` to see available custom field names.

## License

MIT
