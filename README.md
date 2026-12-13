# SOUL CITY — Starter Build

A mobile-first frontend foundation for the SOUL CITY shared anime life-simulation game.

## Visual direction

The intended art direction is **realistic anime**: cinematic lighting, detailed anime character proportions, believable environments, expressive faces, realistic materials and a modern open-world atmosphere. The current package uses original CSS scene mockups so it can run immediately; it is not yet the final 3D game or final character art.

## Included

- Welcome / title screen
- Supabase Google OAuth sign-in scaffold
- Player profile form
- Character-creation placeholder and privacy notice
- First-apartment wake-up sequence
- City hub and district navigation
- Career directory reflecting the current design:
  - Police
  - Security
  - Military
  - Criminal organisations
  - Sports and racing
  - Board and card games
- Supabase SQL schema with row-level security for player profiles

## Run locally

Open `index.html` in a modern browser. For OAuth redirect testing, serve the folder using a local web server or deploy it to GitHub Pages.

## Connect Supabase

1. Create a Supabase project.
2. In Authentication → Providers, enable Google and configure the Google OAuth credentials.
3. In Supabase SQL Editor, run `supabase/schema.sql`.
4. Copy your Project URL and publishable key (or legacy anon key) from Project Settings → API Keys.
5. Paste them into `config.js`.
6. In Authentication → URL Configuration, add your deployed site URL to the allowed redirect URLs.

**Never put a `service_role` key or secret key in `config.js`.** This is a public browser file.

## Upload to GitHub Pages

Upload the contents of this folder to the root of your new GitHub repository. Enable GitHub Pages from the repository's Settings → Pages and choose the `main` branch / root folder.

## Important project status

This is a **starter interface**, not a finished multiplayer game. It does not yet contain:
- A real 3D controllable avatar or open-world map
- Facial capture or biometric processing
- Live multiplayer / networking
- Real-time missions, crime, security or police gameplay
- Vehicles, combat, wrestling, racing or board/card game engines
- Wallet, deposits or withdrawals

Those systems require a dedicated 3D game client and secure backend services. The first phase establishes the web entry flow, account connection and player-profile foundation. Keep all real-money wallet features out of the prototype until the legal, payment and security design is approved.
