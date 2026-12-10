# Deskhand

TaskRabbit for code. A client describes a small coding task and sees the developer Deskhand recommends, plus every other developer who can do it, each with an hourly rate, skills and reviews. The client chooses. The developer accepts, delivers a pull request, and is paid from escrow when the client approves it.

**Try it:**

- Website: https://deskhand-nu.vercel.app/
- App, which opens in any phone browser: [ADD YOUR VERCEL APP LINK]
- Build portfolio: https://diva-chhabra.github.io/deskhand-portfolio/

Demo logins (any name works; the email decides the account): `client@demo.dev` to hire, `maya@demo.dev` or `lucas@demo.dev` to work as a developer. Log out before switching between them. This is a demo: there are no passwords and payments are simulated.

## What's in this repository

| Folder | What it is |
| --- | --- |
| [`deskhand/`](deskhand) | Website and server (Next.js, TypeScript, Drizzle ORM). Also serves the API the app uses. |
| [`deskhand-mobile/`](deskhand-mobile) | iPhone and Android app (Expo / React Native). It also builds to a web version. |

## Run it on your own computer

You need Node.js 20 or newer.

```bash
# Website (terminal 1)
cd deskhand
npm install
cp .env.example .env          # then set SESSION_SECRET to any text of 16+ characters
npm run setup                 # creates the database with demo data
npm run dev                   # http://localhost:3000

# App (terminal 2)
cd deskhand-mobile
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL=http://localhost:3000
npx expo start                # press w for the browser, or scan the QR code with Expo Go
```

Each folder's README has more detail.
