# GitHub Stats Extended

Your GitHub stats and contribution streak in **one image**, for your profile README.

![GitHub stats](https://github-stats-extended-five-azure.vercel.app/api)

**Each instance shows a single user**, the one in its `GITHUB_USERNAME` environment variable. The address above only ever shows my stats: to get your own card, [deploy your own](#deploy-your-own). It is free.

## Deploy your own

1. [Fork this repository](https://github.com/andreyaraujo-dev/github-stats-extended/fork).
2. Create a [classic GitHub token](https://github.com/settings/tokens/new?scopes=read:user&description=github-stats-extended) with the `read:user` scope.
3. [Import your fork into Vercel](https://vercel.com/new) and set these environment variables before deploying:

   | Variable          | Value                               |
   | ----------------- | ----------------------------------- |
   | `GITHUB_USERNAME` | Your GitHub username (**required**) |
   | `PAT_1`           | The token from step 2               |

4. Paste this into your profile README, with the domain Vercel gave you:

   ```md
   ![GitHub stats](https://YOUR_PROJECT.vercel.app/api)
   ```

Changes to environment variables only apply after a redeploy. To get updates, use **Sync fork** on GitHub.

The image is generated on every request. Nothing is cached, so it always shows the current numbers.

## Options

Add them to the URL as query parameters, e.g. `?theme=dracula&hide=issues,contribs`. The user is not one of them.

| Parameter       | Description                                                                     | Default                 |
| --------------- | ------------------------------------------------------------------------------- | ----------------------- |
| `theme`         | One of the [themes](#themes)                                                    | `default`               |
| `timezone`      | Decides when a new day starts for the current streak, e.g. `America/Sao_Paulo`  | `UTC`                   |
| `custom_title`  | Title of the card                                                               | `<name>'s GitHub Stats` |
| `hide`          | Comma-separated rows to hide: `stars,contributions,commits,prs,issues,contribs` |                         |
| `hide_rank`     | `true` hides the rank circle                                                    | `false`                 |
| `hide_border`   | `true` hides the border                                                         | `false`                 |
| `border_radius` | Corner radius, 0 to 50                                                          | `6`                     |
| `title_color`   | Title                                                                           | from theme              |
| `text_color`    | Text                                                                            | from theme              |
| `icon_color`    | Icons                                                                           | from theme              |
| `bg_color`      | Background                                                                      | from theme              |
| `border_color`  | Border                                                                          | from theme              |
| `ring_color`    | Rank circle and current streak                                                  | `title_color`           |
| `fire_color`    | Flame of the current streak                                                     | from theme              |

Colors are hex values without `#`, optionally with alpha: `fff`, `0d1117`, `0d111780`.

To follow the light or dark mode of the visitor:

```html
<picture>
  <source
    media="(prefers-color-scheme: light)"
    srcset="https://YOUR_PROJECT.vercel.app/api?theme=light_github"
  />
  <img src="https://YOUR_PROJECT.vercel.app/api" alt="GitHub stats" />
</picture>
```

### Themes

`default`, `light`, `light_github`, `dark_github`, `transparent`, `shadow_red`, `shadow_green`, `shadow_blue`, `dark`, `radical`, `merko`, `gruvbox`, `gruvbox_light`, `tokyonight`, `onedark`, `cobalt`, `synthwave`, `highcontrast`, `dracula`, `prussian`, `monokai`, `vue`, `vue-dark`, `shades-of-purple`, `nightowl`, `buefy`, `blue-green`, `algolia`, `great-gatsby`, `darcula`, `bear`, `solarized-dark`, `solarized-light`, `chartreuse-dark`, `nord`, `gotham`, `material-palenight`, `graywhite`, `vision-friendly-dark`, `ayu-mirage`, `midnight-purple`, `calm`, `flag-india`, `omni`, `react`, `jolly`, `maroongold`, `yeblu`, `blueberry`, `slateorange`, `kacho_ga`, `outrun`, `ocean_dark`, `city_lights`, `github_dark`, `github_dark_dimmed`, `discord_old_blurple`, `aura_dark`, `panda`, `noctis_minimus`, `swift`, `aura`, `apprentice`, `moltack`, `codeSTACKr`, `rose_pine`, `catppuccin_latte`, `catppuccin_mocha`, `date_night`, `one_dark_pro`, `rose`, `holi`, `neon`, `blue_navy`, `calm_pink`

## Security and limits

- Keep tokens in Vercel's environment variables, never in the repository. `read:user` is the only scope needed.
- With your own token, your contributions to private repositories are counted too. Only totals are shown, but anyone with the address of your card can see them.
- The address is public, and every request runs the function and takes about 3 to 5 of the 5,000 points GitHub allows a token per hour. Restricting the user keeps others from using your instance for their cards, but not from requesting yours.
- On Vercel's free Hobby plan, exceeding the [limits](https://vercel.com/docs/limits) pauses the instance instead of billing you. If someone floods it, add a [rate limiting rule](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) in the Vercel Firewall.

## Good to know

- "Last year" means the last 12 months, as on your GitHub profile.
- Private contributions only count if you [show them on your profile](https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/manage-visibility-settings-for-private-contributions-and-achievements).
- Stars are summed over your 100 most starred repositories.
- The current streak survives until a full day passes without contributions.

## Development

Needs Node.js 24 and pnpm.

```sh
pnpm install
cp .env.example .env # and add your username and token
pnpm dev             # http://localhost:3000/api
pnpm test
pnpm typecheck
```

| File             | Purpose             |
| ---------------- | ------------------- |
| `api/index.ts`   | Vercel function     |
| `src/handler.ts` | Request in, SVG out |
| `src/github.ts`  | GitHub API requests |
| `src/streak.ts`  | Streak calculation  |
| `src/rank.ts`    | Rank calculation    |
| `src/options.ts` | Query parameters    |
| `src/card.ts`    | SVG rendering       |

## Credits

Derived from [github-stats-extended](https://github.com/stats-organization/github-stats-extended) and [github-readme-stats](https://github.com/anuraghazra/github-readme-stats). [MIT license](LICENSE).
