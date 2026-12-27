# Kshitij Kumar, in letters

A personal website where thousands of small letters spell a name. Scroll and you fly into each letter, where the small ones turn into readable text.

Seven letters, seven pages: **K** Hello, **S** About, **H** Journey, **I** The Lab, **T** For learners, **I** Beyond work, **J** Contact.

## Change the words, links and projects

Everything personal is in one file: [`src/site.config.ts`](src/site.config.ts). Edit it, save, and the whole site follows.

**Set these first:**

| What | Where in the file | Example |
| --- | --- | --- |
| WhatsApp | `contact.whatsapp` | `'919876543210'` (country code, then the number, digits only) |
| Email | `contact.email` | `'you@example.com'` |
| LinkedIn, GitHub, advisor profile | `contact.linkedin` and so on | the full address |
| Site address, for link previews | `url` | `'https://your-name.github.io/'` |
| Project status | `lab.projects`, `status` | `'completed'`, `'in-progress'`, `'experiment'` or `'concept'` |

A link that still contains `YOUR_` counts as not set. The site says so and never sends anyone to a wrong number.

**More projects:** copy one of the entries in `lab.projects`, give it a new `id`, and it gets its own page in the letters. The four that come with a working preview keep their "Try it" link through their `id`.

**Optional:** dates (`period`) and verified results (`highlights`) for each role, and a `link` for each project. They appear only when you fill them in.

## Change the look

Open the site, tap the three dots, then **Settings**. You can change the colours, how far the name blends into the words, the typeface, the boldness, the size of the small letters, the movement and the crawler.

What someone changes there stays on their own device. To change the look **for everyone**:

1. Make it yours in Settings and tap **Copy link**. The link ends in something like `?look=red.font-tall`.
2. In `src/site.config.ts`, set `look` to the part after `?look=`, for example `look: 'red.font-tall'`.

`look: 'white'` is the original. A link with `?look=red` always opens the red version, whatever the site's own look is.

## Add more pages

The home page is the field of letters. Other pages go in the three-dots menu:

1. Put the page in its own folder in `public`, for example `public/writing/index.html`. It is then at `your-site/writing/`.
2. Add it to `pages` in `src/site.config.ts`: `{ label: 'Writing', href: 'writing/' }`.

### The black page behind "More"

**More** in the three-dots menu opens a black page with names on it. Each name opens a whole site of its own. Nothing else links there, and search engines are asked to stay away.

- `public/more/index.html` is the black page. Each name is one line in it. Change the word there to rename a site.
- `public/more/afterimage/index.html` is Afterimage: seven moving pictures in one file, with nothing to install or build. The number keys, the arrow keys, a swipe or the small numbers at the bottom change the picture. A tap sets it off, and the slider sets how much it glitches.

To add another site, put its folder in `public/more` and copy the line with the name.

## Add your photo

The letters draw your face on the Hello page.

1. Put the photo in `public/images`, for example `public/images/me.png`.
2. In `src/site.config.ts`, set `portrait.src` to `'images/me.png'`.

A head-and-shoulders photo with the background removed (PNG or WebP) gives the clearest face.

## Put it online with GitHub Pages

1. Create a repository on GitHub. Name it `your-username.github.io` to get that address, or anything else to get `your-username.github.io/that-name`. Both work without changes.
2. Upload this folder to it, including the hidden `.github` folder. With Git:

   ```bash
   git init -b main
   git add .
   git commit -m "My website"
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
   git push -u origin main
   ```

3. On GitHub, open **Settings**, then **Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Open the **Actions** tab. If the first run failed because Pages was not switched on yet, open it and choose **Re-run all jobs**.

The site is live about a minute later. From then on, every change you push to `main` goes online by itself.

To change something from a phone or without Git, open `src/site.config.ts` on GitHub, tap the pencil, edit and commit.

**Without GitHub Actions:** run `npm run build` and upload what is inside `dist` to any static host.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev      # opens a local copy that updates as you edit
npm run build    # makes the finished site in dist
npm run preview  # shows the finished site
```

## How people use it

- **Scroll** to fly through the pages, or **swipe sideways** to turn to the next one. **Pinch**, or Ctrl and scroll, to zoom. **Drag** to look around. **Tap** a name to go deeper.
- **Three dots:** Home, More and any pages you add, Settings, and the site as plain text.
- **Keyboard:** arrow keys and Page Down scroll, Tab moves between links, `+` and `-` go a level in or out, Escape goes back.
- **Sharing:** the address follows along, so `#lab` or `#lsq-flow` opens that page directly.
- **Plain text:** the whole site also exists as ordinary text. Screen readers and search engines use it, it appears when a browser cannot draw the letters, and anyone can open it from the Contact page.
- **Less movement:** if a device asks for reduced motion, the site jumps between pages instead of flying.

## What is where

| Folder | What it holds |
| --- | --- |
| `src/site.config.ts` | all words, links and projects |
| `src/field` | the letters: layout, drawing, camera, crawler, photo |
| `src/demos` | the four working project previews |
| `src/components` | the menu, the settings, the sheets that slide up, the message builder, the text version |
| `src/lib/look.ts` | the colour versions and typefaces |

Built with React, TypeScript, Tailwind CSS and WebGL. No server, database, tracking or paid service.

The project previews run on invented data. Nothing in them comes from an employer or a learner.
