This folder holds the photos used by index.html, in WebP format.

  IMG-XXX.webp     large version (up to 1280 px wide)
  IMG-XXX-s.webp   small version (about half the width), used for cards and thumbnails

index.html and this folder together are the finished site. Deploy both (Vercel serves them from the project root).
File names are case-sensitive on Vercel: keep the IDs in capitals exactly as they are.

To replace a photo:
  1. Save the new image anywhere, named by its ID (for example IMG-HERO.png).
  2. node tools/images.mjs <that folder>      (needs: npm i sharp)
  3. node src/build.mjs
  4. Commit and push index.html and the changed .webp files; Vercel redeploys.

Optional: node src/build.mjs --standalone also writes index-standalone.html, a single file with the photos
embedded, for sending without this folder. It is excluded from Git and from the Vercel deployment.

The prompts for every ID are in ../image-prompts.md, and the original file for each ID is listed in ../tools/image-map.json.
