# Persona-Based AI Chatbot (Prompt Engineering Assignment)

This is a Next.js App Router chatbot with three mentor personas:
- `Anshuman Singh`
- `Abhimanyu Saxena`
- `Kshitij Mishra`

The app includes:
- persona switcher with persona-specific greeting and suggestions
- chat history reset on persona change
- typing indicator and message avatars aligned to active persona
- voice input (STT) using Deepgram
- backend API route for LLM calls with provider fallback

## Tech Stack

- Next.js 16 (App Router)
- React + TypeScript (mixed JS/TS project)
- Tailwind CSS
- Deepgram API (speech-to-text)
- NVIDIA NIM API (primary LLM provider)
- Gemini API (fallback provider)

## Environment Variables

Create `.env.local` in project root:

```env
NVIDIA_API_KEY=your_nvidia_key
NVIDIA_MODEL=meta/llama-3.1-70b-instruct
GEMINI_API_KEY=your_gemini_key
DEEPGRAM_API_KEY=your_deepgram_key
```

Notes:
- `NVIDIA_MODEL` is optional (defaults in server code).
- If `GEMINI_API_KEY` is not set, fallback to Gemini is disabled.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build Check

```bash
npm run lint
npm run build
```

## Deployment (Vercel)

1. Push repo to GitHub.
2. Import project in Vercel.
3. Add the same environment variables in Vercel Project Settings.
4. Deploy.

## Assignment Documents

- Prompt design and annotations: `prompts.md`
- Reflection: `reflection.md`

## API Routes

- `POST /api/chat`: LLM response generation with persona prompt + provider fallback.
- `POST /api/stt`: audio transcription using Deepgram.
