# PullUp mobile app

Expo Router app for V1: accounts, profiles, nearby hangouts, attendance, and basic safety.

See the [main README](../README.md), [setup](../docs/SETUP.md), and [device acceptance checklist](../docs/ACCEPTANCE.md).

```bash
cp .env.example .env
npm ci
npx expo start
```

Configure API/Firebase first. No demo accounts or development sign-in shortcut exist.

```bash
npm run typecheck
npm run lint
npx expo export --platform web
```
