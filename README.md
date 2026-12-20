# Retix website

Statische website (geen backend). Praat direct met de PlayFab Client API.
Title ID staat in `public/script.js` (regel 3) en in `render.yaml` (CSP).

## Online zetten op Render
1. Maak een GitHub-account en een nieuwe repository (bijv. `retix-website`).
2. Upload alle bestanden uit deze map naar die repository.
3. Ga naar https://dashboard.render.com > New > Blueprint (of New > Static Site).
4. Kies de repository. Render leest `render.yaml` zelf.
   Bij Static Site handmatig: Build Command leeg, Publish Directory `public`.
5. Na een minuut staat de site op https://retix.onrender.com (of een naam met cijfers erachter).
