# Dialektik der Definitionen · Dialectic of Definitions

A bilingual lexicon by Mike Dätwyler. Each term is a short text in German and English: an existing definition (thesis), an objection to it (antithesis), my own definition (synthesis), or a combination of these.

The site is plain HTML, built from Markdown files in this repository. It sets no cookies and makes no requests to other servers. GitHub checks every change and uploads the result to https://dialectic-of-definitions.com.

- Texts: [CC BY 4.0](terms/LICENSE). Quotations remain their authors'.
- Code: [MIT](LICENSE).
- Font: EB Garamond, [SIL Open Font License](site/assets/fonts/OFL.txt).

## Adding a term

Each term has its own folder in `terms/`. The folder name is the German address: `terms/aufklaerung/` becomes `/de/aufklaerung`. Write it in lowercase, with `ä → ae`, `ö → oe`, `ü → ue`, `ß → ss`, and hyphens between words.

```sh
npm run new staat        # creates terms/staat/de.md and en.md from the templates
```

You can also create a term on github.com: *Add file → Create new file* with the name `terms/staat/de.md`, then copy in the content of [templates/de.md](templates/de.md).

A file looks like this:

```markdown
---
title: Macht
date: 2026-12-21
see: [aufklaerung]
---

## These

> Macht bedeutet jede Chance, innerhalb einer sozialen Beziehung den eigenen Willen auch gegen Widerstreben durchzusetzen …
> -- Max Weber: Wirtschaft und Gesellschaft (1922)

> Sinngemäss: Macht besitzt niemand allein. Sie entsteht, wo Menschen gemeinsam handeln …
> -- Hannah Arendt: Macht und Gewalt (1970)

## Synthese

Macht ist die Fähigkeit, das Handeln anderer zu bestimmen …
```

**Front matter** (between the `---` lines):

| Field | Meaning |
|---|---|
| `title` | The term as it appears on the page. Required. |
| `date` | The date of this version, `YYYY-MM-DD`. Required. Change it when the meaning changes, not for typos. It appears in the citation. |
| `see` | Related terms, as folder names, listed under *Siehe auch / See also*. Optional. The lists in `de.md` and `en.md` are combined. |
| `slug` | English file only. Fixes the English address. Without it, the address comes from the English title (`Public sphere` → `/en/public-sphere`). Set it before changing a published English title, so that old links keep working. |

**Sections.** German files use `## These`, `## Antithese`, `## Synthese` and `## Warum diese`. English files use `## Thesis`, `## Antithesis`, `## Synthesis` and `## Why this one`. The sections that contain text decide the kind of entry:

| Sections with text | Kind (DE / EN) |
|---|---|
| These | übernommen / adopted |
| These + Antithese | Einwand / objection |
| These + Antithese + Synthese | dialektisch / dialectical |
| These + Synthese | weitergedacht / extended |
| Synthese | eigene / own |

*Warum diese* (why this one) belongs only to adopted entries. An empty section, or one that holds only a `<!-- comment -->`, counts as missing. The German and English files may be of different kinds. A term may also exist in only one language.

**Quotations** (only under These / Thesis):

- One block per definition, with an empty line between blocks.
- The last line is the source, starting with `--`: author, work, year, and optionally a page and a link, e.g. `-- Kant: [Beantwortung der Frage …](https://…) (1784), S. 481`.
- Write the quotation without quotation marks; the build adds the right ones: «…» in German, “…” in English.
- A paraphrase starts with `Sinngemäss:` or `In substance:` and gets no quotation marks.
- For an English quotation from a German original, name the translation, or write "own translation".

**Typing:**

- `--` becomes a dash (–), and `...` becomes an ellipsis (…).
- Straight quotes `"…"` and `'…'` become «…» and ‹…› in German, and “…” and ‘…’ in English.
- Write "ss", not "ß", as in Swiss German. Inside quotations the original spelling stays.

**Links to other terms:** `[[macht]]` shows the title of that term in the page's language; `[[macht|other words]]` shows your words. Links are not allowed inside quotations.

Push the change (or commit it on github.com). A few minutes later the checks have run and the site is updated. If a check fails, nothing is uploaded and the site stays as it was. The *Actions* tab on GitHub shows the reason, with file and line.

Drafts don't belong in this repository, because it is public: everything pushed is visible, even if deleted later. Keep drafts elsewhere, or use HTML comments only for notes that may be read.

## What is checked

`npm run check` reads every term and stops the build with an error, naming the file and line, when:

- a file has neither These nor Synthese, or an Antithese without a These;
- *Warum diese* appears outside an adopted entry, or a heading is unknown;
- the title or date is missing, or a field in the front matter is unknown;
- a quotation has no source line, or there is text under These outside a quotation;
- a link leads to a folder that doesn't exist, or stands inside a quotation;
- a folder name isn't a valid address, a folder holds files other than `de.md` and `en.md`, or two terms end up with the same address.

It warns, without stopping, when a German text uses ß outside a quotation.

`npm test` then checks the built site:

| Check | What |
|---|---|
| `test:unit` | The rules above, typography and links, on small sample files ([test/](test/)) |
| `test:html` | Valid HTML (html-validate) |
| `test:links` | Every internal link and `#anchor` leads somewhere |
| `test:size` | Warns above 8 MB, fails above 10 MB (the hosting limit) |
| `test:browser` | In headless Chrome: accessibility with axe (WCAG 2.2 AA) on every page, by day and night, on desktop and phone, with and without JavaScript. Fails on any request to another server, any cookie, and any script or CSP error. Also checks search, filters, the language switches, day/night, the forward from the home address, copying a citation, the 404 page and print. |

## Working locally

You need Node.js 26 (see [.nvmrc](.nvmrc)).

```sh
npm ci              # install the build tools (no install scripts run)
npm run browser     # once: Chrome for the browser tests
npm run dev         # preview at http://localhost:8080, reloads on every change
npm run build       # build into upload/
npm test            # all checks on upload/
```

Other commands: `npm run new <folder>` creates a term; `npm run images` redraws the sharing preview and the icons after a design change.

## Structure

Only `upload/` goes onto the web host. Everything else is the workshop the site is built from.

```
upload/                       the finished website, made by npm run build (not in the repository)
terms/<folder>/de.md, en.md   the terms, one folder each
pages/method/, pages/404/     the method page and the 404 text, de.md and en.md
templates/                    blank forms for new terms
site/                         the design: page layouts (Nunjucks), CSS, JavaScript, fonts, icons
lib/                          reading and checking the content, typography, interface texts
scripts/                      the checks, the upload, helpers
test/                         tests of the content rules
.github/                      the workflow and Dependabot
```

Interface texts in both languages live in [lib/i18n.js](lib/i18n.js), and site-wide settings in [lib/config.js](lib/config.js).

## Publishing by hand (FTP)

1. `npm run build` (it stops with a message if an entry has a mistake).
2. Connect to the host with an FTP app (Cyberduck, FileZilla) and open the site's folder.
3. Drag everything *inside* `upload/` into it, keeping the subfolders. Include the hidden file `.htaccess` (in Finder, Cmd + Shift + . shows it).

When a term is deleted or renamed, delete its old `.html` files on the host as well. The automatic upload (next section) does all of this by itself.

## Automatic upload (one-time setup)

The workflow in [.github/workflows/site.yml](.github/workflows/site.yml) checks every push and pull request. It uploads only after a push to `main` that has passed every check, and only once `UPLOAD_HOST` is set. Until then it builds and tests without uploading.

[scripts/upload.sh](scripts/upload.sh) uses lftp. It makes the folder on the host match `upload/` exactly: files no longer in the site are deleted, except `.well-known/` and `.user.ini`. The Infomaniak Starter plan probably offers FTP only, so FTP over TLS is the default; SFTP with a key works where SSH is available.

1. In the Infomaniak Manager, create an FTP account limited to the site's folder, and note the FTP server name and the folder.
2. On GitHub, under *Settings → Secrets and variables → Actions*:
   - **Variables:** `UPLOAD_HOST` (the FTP server), `UPLOAD_USER`, `UPLOAD_DIR` (the site's folder, e.g. `/sites/dialectic-of-definitions.com`), and optionally `UPLOAD_PROTOCOL` (`ftps`, the default, or `sftp`).
   - **Secret:** `UPLOAD_PASSWORD`. For SFTP, use `UPLOAD_SSH_KEY` (a key made only for this) instead, plus a variable `UPLOAD_KNOWN_HOSTS` holding the host's line from `ssh-keyscan`.
   - Secrets are stored encrypted and never appear in the repository or the logs. The upload runs in a GitHub environment called `production`; under *Settings → Environments* you can limit it to the `main` branch.
3. In the Infomaniak Manager, turn on HTTPS (Let's Encrypt) for the domain and for `www`. The `.htaccess` forwards `www` and `http` to `https://dialectic-of-definitions.com`.
4. Run the workflow once by hand (*Actions → Site → Run workflow*), or push to `main`.

## Before launch

- [ ] Put the Synthese/Synthesis texts of the three starter terms (aufklaerung, macht, dialektik) in your own words, and delete the draft notes at the top of those files.
- [ ] Write the method page ([pages/method/](pages/method/)): the current text is a placeholder.
- [ ] Check the quotations and their sources against the originals (page numbers, editions, translations).
- [ ] Turn on two-factor sign-in for GitHub and Infomaniak.
- [ ] After the first upload, check that the host honours the `.htaccess`:
  - `/de/aufklaerung` opens without `.html`;
  - an unknown address shows the 404 page;
  - `curl -sI https://dialectic-of-definitions.com/de/` shows `content-security-policy` and `strict-transport-security`.
- [ ] Check the sharing preview: paste the address into a message and see if the card appears.
- [ ] Optional: submit the sitemap (`/sitemap.xml`) in Google Search Console or Bing Webmaster Tools.

## Choices worth knowing

- **Home address.** `/` forwards in the browser (with [forward.js](site/assets/js/forward.js)) to `/de/` or `/en/`. A language chosen earlier with *DE · EN* wins; otherwise the browser's language decides; with neither German nor English, the forward goes to English. Without JavaScript, `/` shows both choices. A server-side forward is prepared in the `.htaccess`, commented out, because the server cannot see a choice made on the site.
- **Remembered choices.** The site language and day/night are kept in the browser's local storage, never in cookies, and never sent anywhere.
- **German letter forms are switched off.** The font's German variants (`locl`) are off for all text, because in EB Garamond they make "Öff" in *Öffentlichkeit* collide. The small caps are unaffected.
- **AI crawlers** are allowed. To ask them to stay away, remove the `#` signs in [site/robots.njk](site/robots.njk).
- **The day/night button** shows the mode it switches to ("Nacht" by day, "Tag" by night), as in the design.
- **Updates.** Dependabot proposes updates to the build tools and the GitHub actions weekly, a week after each release. The actions are pinned to exact versions. Packages are not allowed to run install scripts; Chrome for the tests is installed by a separate, named step.
