# it's year wrapped

A skill for AI assistants that turns your year into a short video, in the right shape for LinkedIn, Instagram, TikTok, YouTube or a big screen. Every dot is one real thing you counted, the dots dance to your song, and the look comes from a design kit you can swap.

It is an open [Agent Skill](https://agentskills.io): the same folder works in Claude Code, Cowork, Codex, ChatGPT, Gemini CLI and Antigravity.

![The same story in three invented brands](docs/demo.png)

## Copy, paste, go

Paste this into an assistant that can run commands on your computer (Claude Code, Codex, Antigravity, Gemini CLI). It downloads the skill and starts.

```text
Make my year wrapped with the skill at https://github.com/drivo/its-year-wrapped

1. Clone it into your personal skills folder, as "its-year-wrapped". If you don't know where that is, clone it into this folder.
2. Read its SKILL.md and follow it from now on, even if you don't support skills natively.
3. Run its "doctor" command and tell me what is missing. Ask me before installing anything.
4. Then ask me: whose year it is, which period, who will see the video, where I will publish it, which language, which sources you may read (calendar, notes, repositories, exports), and where my company's design kit is.

Only read my sources, never change them. No client names or other people's names in the video. Don't publish anything: just give me the file.
```

**In italiano**, per chi preferisce:

```text
Fammi il wrap del mio anno con la skill che trovi su https://github.com/drivo/its-year-wrapped

1. Clonala nella tua cartella personale delle skill, con il nome "its-year-wrapped". Se non sai dov'è, clonala in questa cartella.
2. Leggi il suo SKILL.md e da lì in poi segui quello, anche se non supporti le skill in modo nativo.
3. Lancia il suo comando "doctor" e dimmi che cosa manca. Prima di installare qualcosa chiedimelo.
4. Poi chiedimi: di chi è l'anno, quale periodo, chi vedrà il video, dove lo pubblicherò, in che lingua, quali fonti puoi leggere (calendario, note, repository, esportazioni) e dove si trova il design kit della mia azienda.

Leggi le mie fonti senza modificarle. Nel video niente nomi di clienti o di altre persone. Non pubblicare niente: dammi solo il file.
```

You need Node 22+, Chrome or Chromium, and ffmpeg. There are no npm packages.

## Install it yourself

| Assistant | Where the folder goes | How to call it |
|---|---|---|
| Claude Code | `~/.claude/skills/its-year-wrapped` | `/its-year-wrapped` |
| Codex | `~/.agents/skills/its-year-wrapped` | `$its-year-wrapped` |
| Gemini CLI | `~/.agents/skills/its-year-wrapped` | ask for your year wrapped |
| Antigravity, app and `agy` | `~/.gemini/config/skills/its-year-wrapped` | `/its-year-wrapped` in `agy`, or just ask |
| Claude Cowork, claude.ai | upload the ZIP among your skills | ask for your year wrapped |
| ChatGPT | upload it in the Skills tab of the plugin directory, on the plans that have it | ask for your year wrapped |

For example:

```bash
git clone https://github.com/drivo/its-year-wrapped.git ~/.claude/skills/its-year-wrapped
```

For the uploads take `its-year-wrapped.zip` from the [releases](https://github.com/drivo/its-year-wrapped/releases). The "Download ZIP" button of GitHub adds `-main` to the folder name, and some assistants refuse it.

**In a hosted sandbox** (Cowork, ChatGPT) Chrome or ffmpeg may be missing. The skill checks first. Without them it can still give you the film as one HTML file, without music, or the two JSON files to render on your computer.

## By hand

```bash
node scripts/wrapped.mjs doctor
```

```bash
node scripts/wrapped.mjs stills examples/demo.en.json --brand kits/aurora.json --for linkedin
```

```bash
node scripts/wrapped.mjs render examples/demo.en.json --brand kits/bottega.json --for tiktok --audio song.m4a
```

`node scripts/wrapped.mjs help` lists the commands.

## The right shape for each channel

| `--for` | Size |
|---|---|
| `linkedin` | 1080 x 1620, words away from the name and the text of the post |
| `instagram`, `facebook`, `stories`, `tiktok`, `shorts` | 1080 x 1920, words away from the buttons and captions of the app |
| `x` | 1080 x 1080 |
| `youtube`, `slides` | 1920 x 1080 |
| nothing | 1080 x 1920, full screen |

The story and the kit stay the same: the film is laid out again for each shape, not cropped. Reasons and sources are in [references/channels.md](references/channels.md).

## Your company's kit

A kit is one JSON file: four colours, a font, a logo, and the symbol the dots draw at the end. [references/kit.md](references/kit.md) explains where to find the values. The kits in this repository are invented. Use a real brand only if you are allowed to, and keep its files out of public repositories.

## Good to know

- `--private names.txt` stops `check`, `build`, `stills` and `render` before anything is written if a name on your list is in the story.
- Your assistant reads the sources you point it to, and what it reads goes to its provider. If they belong to your company, check that you may use them this way.
- There is no music here. Bring a song you have the right to use where you publish.
- Google Fonts are downloaded when a kit asks for them. The film itself is made on the computer where the skill runs.

## Licence

MIT. An independent project, not made or endorsed by Anthropic, OpenAI, Google or Spotify.
