# Places that assume Claude or Google Drive

A short list for later. Nothing here has been changed. New work (network template, first-run
prompt, checklist) is written to be tool-neutral and is not on this list.

Locations are named by function or section so they survive edits.

## Assumes Claude (skills, projects, connectors, review cards)

- **Profile skill output** (`buildProfileSkill`, Config "Profile skill" box and zone ① text): SKILL.md frontmatter, "save as a skill in your Claude account".
- **Scorer instructions** (`buildScorerInstructions`): "SKILL" item in What Lives Where, "load the skill, stop if it cannot be loaded", "past chats", "connector" wording.
- **Advisor instructions** (`buildAdvisorInstructions`): "skill", "connector", "review card", "Claude reads / Claude updates", "this project".
- **Private notes starter** (`buildPrivateNotesStarter`): "Advisor project", "Claude keeps this file current", "the skill".
- **Instructions tab**: Step 1 note and Step 2 (save the skill in your Claude account), the Advisor project section, and the "Job Scorer is an AI bot — a Claude Project, a ChatGPT custom GPT, a Gemini Gem" paragraph (now partly inaccurate).
- **Analyze (ghosted review)**: `scripts/evaluate-ghosted.js`, `/api/evaluate-ghosted` and `/api/claude-login` in `server.js` run the Claude Code CLI. Optional feature, separate from setup.

## Assumes Google Drive / Sheets

- **Scorer settings block** (`buildScorerInstructions`): "Network Sheet" and "Pipeline file" lines name a Lighthouse folder in Google Drive, and the "GOOGLE DRIVE" item in What Lives Where says "read through the Google Drive connector".
- **Rescoring check**: "Drive copy of the pipeline file".
- **Advisor instructions**: Sheets connector and Drive connector, "Job Search Network" Google Sheet.
- **Private notes starter**: "What lives where" names the Google Sheet and Drive folder.
- **Instructions tab, Advisor steps**: "Turn on the Google Drive and Google Sheets connectors".
- **Export** (`exportData`): comments mention a Drive-synced folder. The save-picker itself is browser-based and neutral.
- **Cover letter field hint** in Config mentions "Word, Google Doc, or PDF" (harmless).

## Assumes a specific tool in README / demo

- `README.md` and `demo.html` still describe the old flow (identity.md, attach files, Coach bot, ChatGPT/Gemini).
