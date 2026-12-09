# Running openplan3d on Replit

## Development preview

This is a SvelteKit application built with Vite. The Replit preview runs the
existing development server on `0.0.0.0:5000`:

```bash
npm ci
npm run dev
```

Use Node.js 24, as specified by `.nvmrc`. The editor works locally in the
browser and does not require credentials for its core features. Optional
Firebase-backed uploads and assistant sharing are disabled unless their
environment variables are configured. Analytics uses the Firebase web
configuration in `src/lib/firebase.ts` and can be disabled with
`PUBLIC_ENABLE_ANALYTICS=false`.

## Build

```bash
npm run check
npm run build
```
