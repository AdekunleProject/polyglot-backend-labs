# Harlim Chat (web)

The web app for the [Chat API](../chat-api). React, TypeScript, Vite and Tailwind, the same stack as the shop frontend.

## What it does

- Sign up, verify your email, sign in
- Chats with live updates, typing indicators and read ticks
- Payments inside a chat, shown as receipt cards
- **My code**: a QR code friends scan to chat with you or pay you (drawn by a small QR encoder in `src/lib/qr.ts`, no library)
- **Scan a code** to add a contact, and **Scan to pay**. Each scan first asks for your app passcode, or your account password if you have no app lock. The API hands back a single-use permit that the request carries in `X-Scan-Permit`
- Wallet: balance, add money, activity (the API counts money in kobo; the app shows naira)
- Alerts inbox for managers, admins and super admins
- Settings: app lock, light/dark theme, signed-in devices

Camera scanning uses the browser's `BarcodeDetector` where it exists (Chrome and Edge). Elsewhere you can paste a code.

## Run it

Try it with no backend. The demo runs a pretend server in the browser (sign in with the Customer or Manager button):

```bash
npm install
npm run dev:demo
```

Against the real API:

```bash
cp .env.example .env
npm run dev
```

Open http://localhost:5174. Add `http://localhost:5174` to `FRONTEND_URL` in the Chat API `.env` so the browser is allowed to call it.

```bash
npm run typecheck
npm test
npm run build
```

## Demo notes

- Demo password for both accounts is `Demo#2026`; the email code is `123456`
- In the demo, "Try a demo code" in the scanner stands in for a camera
- A payment of ₦100,000 or more creates a staff alert: sign out and back in as the manager to see it in Alerts

## Docker

```bash
docker build --build-arg VITE_API_URL=http://localhost:3002 -t harlim-chat-web .
docker run -p 8080:80 harlim-chat-web
```
