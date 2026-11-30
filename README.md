# Lighthouse — Job Tracker / Job Scorer

A local, single-user app for tracking and scoring job opportunities during a job search. Runs on your own machine, keeps your data on your own machine, and pairs with an AI project you set up separately to do the actual scoring.

**[View the live demo](demo.html)** — a fully self-contained walkthrough with a fictional persona ("John Doe") and a made-up pipeline of fictional companies. No install, no server, nothing sent anywhere.

## What this is (and isn't)

Lighthouse's core isn't an AI app. Scoring happens in an AI project you set up yourself, in any tool that lets you keep persistent instructions. It does have one optional built-in AI feature, **Analyze**, which uses the Claude Code CLI to reason about which open applications look ghosted (see [Analyze](#analyze-spotting-ghosted-roles)).

Lighthouse is the hub of a few pieces. Each is described by its job, so you can use whichever tools you prefer:

| Piece | Job | Where it lives |
|---|---|---|
| **Lighthouse** (this app) | Tracks your pipeline and generates the text for the pieces below from one Config form | Your machine |
| **Profile** | The slow-changing core of who you are: history, target roles, compensation, claims to avoid overstating, voice. Shared by every project | Wherever your AI tool keeps persistent personal context |
| **Job Scorer project** (required) | Scores roles you paste in, and drafts cover letter angles and resume edits. Its instructions open with a settings block that holds everything personal | An AI project with persistent instructions |
| **Advisor project** (optional) | A sounding board for priorities, network follow-through and where your pipeline stands | A second AI project |
| **Private notes** (optional) | Private context, coaching history and open decisions for the advisor | A file kept in the advisor project |
| **Network tracker** (optional) | A plain People list and Interactions log of working facts | A spreadsheet or two CSV files, wherever your AI tool can read and write |
| **Pipeline file** | Every role and its status, exported from Lighthouse as `pipeline.json`. It holds roles only, never your profile | Storage your AI tool can read |

If your AI tool can't read files from storage you've connected, attach `pipeline.json` (or paste its contents) when you start a conversation. If it can't write a file, ask it for the text and save it yourself.

The day-to-day loop: paste a job description to your Job Scorer project → it returns a score, verdict, and cover letter angles → at the end of a session, ask it to export the scored roles as JSON → import that JSON into Lighthouse → Lighthouse merges it into your pipeline without overwriting status changes you've made here. When you want your AI tool to see current statuses, use **Export** to save `pipeline.json` where it can read it. The in-app **Instructions** tab has a manual-steps checklist and the network tracker templates.

## Setup

```bash
npm install
npm start
```

Then open `http://localhost:3000/job-tracker`. (`start.bat` does the same thing plus opens Chrome, if you're on Windows.)

On first run, `config.json` and `cover_letter_style.md` don't exist yet — the server creates them automatically from the committed `.example` templates in this repo, seeded with a fictional starter profile. Open the **Config** tab and replace it with your own. Your pipeline (`data.json`) starts genuinely empty; it's created the first time you add or import a role.

From the Config tab you can copy four generated texts: the **profile**, the **scorer instructions**, an optional **cover letter style guide**, and a starter for the advisor's **private notes**. The Instructions tab lists the manual steps that happen outside Lighthouse and offers a header-only CSV template (People, Interactions) plus a first-run prompt for creating the network tracker.

## Analyze: spotting ghosted roles

The **Analyze** button hands Claude Code your open pipeline (how long each application has sat quiet, its fit score, and its interview stage) and asks it to judge, case by case, whether the silence is worth flagging or still within normal range. A strong-fit role earns more patience than a weak one, and stage context can shift the call either way, so there's no single fixed cutoff.

Flagged roles appear in a **Review** queue with a one-line rationale. You affirm a flag to move the role to Ghosted, or dismiss it to leave the role untouched. Nothing changes status without you saying so.

Analyze requires the [Claude Code CLI](https://claude.com/product/claude-code) installed and authenticated on your machine. Without it, everything else in Lighthouse works as normal.

## Data and privacy

`config.json`, `cover_letter_style.md`, and `data.json` are gitignored: once you fill them in with your real information, none of it is tracked by git. (Older versions also wrote an `identity.md`. It is no longer used, and it stays gitignored.) Everything else is local file reads/writes through a small Express server (`server.js`) with no database.

The exported `pipeline.json` contains roles only. Your profile and Config values are not included.

The one exception is **Analyze**. When you click it, Lighthouse runs the Claude Code CLI in headless mode, with all tools disabled so it can't read your files, and passes it the company, title, status, score, and time-quiet for your open roles. Claude Code sends that to Anthropic under your own account. If you'd rather that data stay on your machine, don't use Analyze; nothing else depends on it.

## Data model

Each pipeline entry follows this shape:

```json
{
  "id": "", "title": "", "company": "",
  "status": "scored | applied | interview-recruiter | interview-hiringmgr | interview-panel | offer | ghosted | shelved | rejected | passed",
  "verdict": "priority | strong | maybe | borderline | skip",
  "score": 0, "domain": "", "resumeVariant": "",
  "dateAdded": "YYYY-MM-DD", "source": "", "url": "",
  "angles": [], "flags": { "positive": [], "negative": [], "caution": [] },
  "notes": "", "feedbackExternal": "", "feedbackMine": "",
  "lastModified": "YYYY-MM-DD", "peakStatus": "",
  "statusChangedAt": "YYYY-MM-DD", "appliedDate": "YYYY-MM-DD | null"
}
```

`peakStatus` is the furthest active stage a role ever reached. It moves forward automatically whenever `status` does and is never moved by a terminal status (ghosted / rejected / shelved / passed), so a role that was interviewed and later rejected still counts as interviewed. `statusChangedAt` is stamped only when `status` changes (unlike `lastModified`, which changes on any edit), and `appliedDate` is stamped once when a role first reaches Applied. Roles migrated from earlier versions have these backfilled from `lastModified` and are flagged `timingApprox: true`.

The header funnel (Assessed → Applied → Interviewed → Advanced) is computed from `peakStatus`, with each step shown as a percentage of the previous one and Advanced (past the hiring manager) also as a share of all applications.

Verdict tiers: 85%+ Priority · 70-84% Strong · 55-69% Maybe · 40-54% Borderline · below 40% Skip. Full status/verdict reference is in the app's Instructions tab.

## License

[CC BY-NC 4.0](LICENSE) — Attribution-NonCommercial.
