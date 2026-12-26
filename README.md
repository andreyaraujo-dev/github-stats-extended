# GitHub Stats Extended

Your GitHub stats and contribution streak in **one image**, for your profile README.

![GitHub stats](https://github-stats-extended-five-azure.vercel.app/api?username=andreyaraujo-dev)

## Usage

Paste this into your README and replace the username:

```md
![GitHub stats](https://github-stats-extended-five-azure.vercel.app/api?username=YOUR_USERNAME)
```

The image is generated on every request. Nothing is cached, so it always shows the current numbers.

## Options

Add them to the URL as query parameters, e.g. `&theme=dracula&hide=issues,contribs`.

| Parameter       | Description                                                                     | Default                 |
| --------------- | ------------------------------------------------------------------------------- | ----------------------- |
| `username`      | GitHub username (**required**)                                                  |                         |
| `theme`         | One of the [themes](#themes)                                                    | `default`               |
| `timezone`      | Decides when a new day starts for the current streak, e.g. `America/Sao_Paulo`  | `UTC`                   |
| `custom_title`  | Title of the stats panel                                                        | `<name>'s GitHub Stats` |
| `hide`          | Comma-separated rows to hide: `stars,contributions,commits,prs,issues,contribs` |                         |
| `hide_rank`     | `true` hides the rank circle                                                    | `false`                 |
| `hide_border`   | `true` hides the border and the divider                                         | `false`                 |
| `border_radius` | Corner radius, 0 to 50                                                          | `6`                     |
| `title_color`   | Title                                                                           | from theme              |
| `text_color`    | Text                                                                            | from theme              |
| `icon_color`    | Icons and separators                                                            | from theme              |
| `bg_color`      | Background                                                                      | from theme              |
| `panel_color`   | Background of the two inner panels                                              | tint of `text_color`    |
| `border_color`  | Border and divider                                                              | from theme              |
| `ring_color`    | Rank circle and current streak                                                  | `title_color`           |
| `fire_color`    | Flame of the current streak                                                     | from theme              |

Colors are hex values without `#`, optionally with alpha: `fff`, `0d1117`, `0d111780`.

To follow the light or dark mode of the visitor:

```html
<picture>
  <source
    media="(prefers-color-scheme: light)"
    srcset="
      https://github-stats-extended-five-azure.vercel.app/api?username=YOUR_USERNAME&theme=light_github
    "
  />
  <img
    src="https://github-stats-extended-five-azure.vercel.app/api?username=YOUR_USERNAME"
    alt="GitHub stats"
  />
</picture>
```

### Themes

`default`, `light`, `light_github`, `dark_github`, `transparent`, `shadow_red`, `shadow_green`, `shadow_blue`, `dark`, `radical`, `merko`, `gruvbox`, `gruvbox_light`, `tokyonight`, `onedark`, `cobalt`, `synthwave`, `highcontrast`, `dracula`, `prussian`, `monokai`, `vue`, `vue-dark`, `shades-of-purple`, `nightowl`, `buefy`, `blue-green`, `algolia`, `great-gatsby`, `darcula`, `bear`, `solarized-dark`, `solarized-light`, `chartreuse-dark`, `nord`, `gotham`, `material-palenight`, `graywhite`, `vision-friendly-dark`, `ayu-mirage`, `midnight-purple`, `calm`, `flag-india`, `omni`, `react`, `jolly`, `maroongold`, `yeblu`, `blueberry`, `slateorange`, `kacho_ga`, `outrun`, `ocean_dark`, `city_lights`, `github_dark`, `github_dark_dimmed`, `discord_old_blurple`, `aura_dark`, `panda`, `noctis_minimus`, `swift`, `aura`, `apprentice`, `moltack`, `codeSTACKr`, `rose_pine`, `catppuccin_latte`, `catppuccin_mocha`, `date_night`, `one_dark_pro`, `rose`, `holi`, `neon`, `blue_navy`, `calm_pink`

## Deploy your own

All users of an instance share the rate limit of its GitHub token: 5,000 points per hour, of which an image takes about 3 to 5. If you expect many views, run your own instance:

1. Create a [classic GitHub token](https://github.com/settings/tokens/new?scopes=read:user&description=github-stats-extended) with the `read:user` scope. If it is your own token, your commits to private repositories are counted too. Only totals are ever shown.
2. [Deploy to Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreyaraujo-dev%2Fgithub-stats-extended&env=PAT_1&envDescription=GitHub%20token%20with%20the%20read%3Auser%20scope) and set the token as `PAT_1`.

To spread the load, add tokens of other accounts as `PAT_2`, `PAT_3` and so on.

## Good to know

- "Last year" means the last 12 months, as on your GitHub profile.
- Private contributions only count if you [show them on your profile](https://docs.github.com/en/account-and-profile/how-tos/contribution-settings/manage-visibility-settings-for-private-contributions-and-achievements).
- Stars are summed over your 100 most starred repositories.
- The current streak survives until a full day passes without contributions.

## Development

Needs Node.js 24 and pnpm.

```sh
pnpm install
cp .env.example .env # and add your token
pnpm dev             # http://localhost:3000/api?username=octocat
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
