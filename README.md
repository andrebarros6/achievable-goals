# achievable-goals

A web app (phone-first) for designing your year from a life vision down to one tiny daily action, and watching each check-in move a real progress bar. Built for individuals and couples.

- Product spec: [docs/SPEC.md](docs/SPEC.md)
- Clickable prototype: https://claude.ai/artifact/74oyUA1J2BeCY4tFjD6f1u
- Research: https://claude.ai/artifact/2itQGQb8f4uYRuevkx9iXd

## Run it

```
npm install
npm run dev          # without settings, a demo that keeps everything on the device
npm test             # the rules
```

With Docker, `npx supabase start` runs the real database and accounts locally. Copy `.env.example` to `.env`, fill in the two values it prints, then:

```
npm run test:db                          # privacy rules and email timing
npm run build && npm run preview         # then, in another terminal:
npm run test:e2e                         # two people in a real browser (needs Playwright)
```

- [Technical plan](docs/PLAN.md)
- [Going live](docs/LAUNCH.md)
