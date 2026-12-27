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

- **Scroll** to fly through the pages. **Pinch**, or Ctrl and scroll, to zoom. **Drag** to look around. **Tap** a blue name to go deeper.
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
| `src/components` | the sheets that slide up, the message builder, the text version |

Built with React, TypeScript, Tailwind CSS and WebGL. No server, database, tracking or paid service.

The project previews run on invented data. Nothing in them comes from an employer or a learner.
