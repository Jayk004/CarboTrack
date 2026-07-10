# CarboTrack

## Running locally

1. Create a `.env` file with your Gemini key:

   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

2. Install dependencies and start the server:

   ```bash
   npm install
   npm start
   ```

3. Open `http://localhost:3000`.

## Deploying with GitHub Pages

GitHub Pages only hosts static files. It does not run `server.js`, so `/api/gemini`
will not work there by itself. For the AI assistant, deploy this project on
Vercel instead.

## Deploying on Vercel

Vercel can host the static frontend and run the files in `api/` as backend
functions. Keep `.env` out of GitHub and add the key in Vercel instead.

1. Push this project to GitHub.
2. Open Vercel and import the GitHub repository.
3. In the Vercel project, open Settings > Environment Variables.
4. Add this variable:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

5. Deploy the project.

The frontend calls these Vercel functions on the same domain:

- `/api/world-average`
- `/api/gemini`

Do not put `GEMINI_API_KEY` in frontend JavaScript or upload `.env` to GitHub.
