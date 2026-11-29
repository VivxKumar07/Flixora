# Flixora

A streaming web application for discovering and watching movies, TV shows, and anime.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in your `TMDB_API_KEY`, `OPENSUBTITLES_API_KEY`, and optional `GEMINI_API_KEY` in `.env`. Never commit `.env` to version control.

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   npm start
   ```
