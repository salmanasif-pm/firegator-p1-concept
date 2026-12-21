# AssetTXT P1 concept

A clickable concept of Phase 1 for FireGator's AssetTXT platform. It shows self-service sign-up, QR activation, honest device health, and alerts that escalate until a person responds. The screens follow the look of the current product, taken from its public site and tour.

Everything is sample data. Nothing is sent, and no real unit, text or account is involved. The final layout is confirmed with FireGator after the Week 1 audit.

## Open it

`npm run build` produces one file, `dist/index.html`. Double-click it: it works offline, with no server.

```bash
npm install
npm run dev      # local development
npm test         # rules: health, escalation, consent, one-time codes
npm run build    # type check and the single-file build
npm run smoke    # clicks through the whole concept (needs Playwright)
```

## Present it

Press **Start the story** for the ten-step walkthrough. The dark presenter bar is not part of the product; **Hide** removes it.

## How it is built

React and TypeScript, built by Vite into one file. No backend.

- `src/domain.ts`: every rule and all sample data, with no React. Tested in `domain.test.ts`.
- `src/store.tsx`: shared state and actions. All screens read the same state.
- `src/pages/`: the screens.
- `src/demo.tsx`, `src/walkthrough.ts`: presenter bar and the guided story, as data.

## Assumptions to confirm

| Shown in the concept | Confirm with FireGator |
| --- | --- |
| Escalates after 2 minutes with no response | Escalation policy and number of levels |
| Late after 15 minutes, offline after 60 | Thresholds and operating schedules |
| Acknowledge through a link in the text | Preferred way to acknowledge |
| Responder names on the public status page | Whether names should be shown there |
| Navigation of the signed-in area | Current admin layout (needs the demo login) |

Billing, the EV sensor screens and fleet management are not shown.
