# Profile Aura

Tech stack brand icons use [Simple Icons](https://github.com/simple-icons/simple-icons) (CC0 1.0). They are embedded in the generated SVG at build time.

<div align="center">

[![Profile Aura cover](./.github/assets/readme-aura-component-0-0157de08.svg)](https://github.com/kalashmishra21/profile-aura)

**Turn a GitHub profile into a set of crisp, customizable SVG cards.**

</div>

Profile Aura renders a hero, bio, GitHub metrics, and tech stack with React and Satori. The cards are static SVGs that display directly in a GitHub README.

![Example cards](./.github/assets/readme-aura-component-1-b5ebfd24.svg)

## Get started

Open your GitHub profile repository (the repository with the same name as your username), then run:

```bash
npx profile-aura init --username YOUR_GITHUB_USERNAME
# Edit your name, bio, and skills in profile-aura.config.json.
npx profile-aura build
```

That is it: the command creates your config and refresh workflow, and `build` writes the README and SVG cards. Review and commit those generated files once. GitHub Actions then refreshes the profile every 12 hours. Public stats need no setup or token. For private contributions, set `includePrivate` to `true` and add a `GH_TOKEN` repository secret. Keep tokens out of config files.

![Setup example](./.github/assets/readme-aura-component-2-7b5bcf82.svg)

## Commands

| Command | Purpose |
| --- | --- |
| `npx profile-aura init --username <name>` | Create a profile config and refresh workflow |
| `npx profile-aura build` | Generate cards and the README |
| `npx profile-aura preview` | Preview cards locally |
| `npx profile-aura themes` | Browse themes |
| `npx profile-aura doctor` | Check config and connectivity |

To work on the generator itself: `npm ci && npm test`. See [CONTRIBUTING.md](CONTRIBUTING.md) for development notes. The [example config](examples/profile-aura.config.json) shows the available profile fields.

MIT licensed · Made by [Kalash Mishra](https://github.com/kalashmishra21). Design inspiration: [capsule-render](https://github.com/DongKyoungPark/capsule-render), [readme-typing-svg](https://github.com/DenverCoder1/readme-typing-svg), and [lowlighter/metrics](https://github.com/lowlighter/metrics).
