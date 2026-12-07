# Profile Aura

<div align="center">

[![Profile Aura cover](./.github/assets/readme-aura-component-0-0157de08.svg)](https://github.com/kalashmishra21/profile-aura)

**Turn a GitHub profile into a set of crisp, customizable SVG cards.**

</div>

Profile Aura renders a hero, bio, GitHub metrics, and tech stack with React and Satori. The cards are static SVGs that display directly in a GitHub README.

![Example cards](./.github/assets/readme-aura-component-1-b5ebfd24.svg)

## Get started

In your GitHub profile repository (the repo with the same name as your username):

```bash
npx profile-aura init
# Edit profile-aura.config.json with your name, links, and skills.
npx profile-aura build
```

Commit the generated `README.md`, `profile-aura.config.json`, and `.github/assets/generated/`. The generated workflow can refresh your cards on a schedule. Public profiles work without a personal token; for private contribution data, set `includePrivate` to `true` and add a repository secret named `GH_TOKEN` with the required access. Never put the token in your config or commit it.

![Setup example](./.github/assets/readme-aura-component-2-7b5bcf82.svg)

## Commands

| Command | Purpose |
| --- | --- |
| `npx profile-aura init` | Create a starter config and workflow |
| `npx profile-aura build` | Generate cards and the README |
| `npx profile-aura preview` | Preview cards locally |
| `npx profile-aura themes` | Browse themes |
| `npx profile-aura doctor` | Check config and connectivity |

To work on the generator itself: `npm ci && npm test`. See [CONTRIBUTING.md](CONTRIBUTING.md) for development notes. The [example config](examples/profile-aura.config.json) shows the available profile fields.

MIT licensed · Made by [Kalash Mishra](https://github.com/kalashmishra21).
