This is the SP Portal, built with Next.js and Firebase Authentication/Firestore.

## Getting started

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the six Firebase web configuration values from Firebase Console before running the app.

## Deploying login

Add all six `NEXT_PUBLIC_FIREBASE_*` variables to the deployment provider before building the app. `NEXT_PUBLIC_*` values are embedded into the browser bundle at build time, so changing them after a build requires a new deployment.

Also add the deployed hostname to Firebase Console → Authentication → Settings → Authorized domains. Include both the production domain and any preview domain used for testing.
