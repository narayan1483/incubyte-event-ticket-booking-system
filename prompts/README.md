# Original AI Conversation Records

Incubyte requires the **complete, unedited original conversation exports or permitted public share links** for every AI-assisted session used in this assessment.

- Do **not** replace original conversations with summaries, paraphrases, or edited excerpts.
- Only redact secrets, personal contact details, or local filesystem paths if needed.

## What to place in this directory

Add one file (or share link file) per AI tool used across the project:

1. **Claude** (initial full-stack starter & TDD commits `9cf460c`–`345969b`):
   - Open the original Claude conversation in your browser.
   - Export the full chat or create a share link, and save it here as `prompts/claude-session.md` (or `prompts/claude-share-link.txt`).
2. **ChatGPT** (review, JWT fix, concurrency tests & CI commits `cfc1903`–`b226f1a`):
   - Open the original ChatGPT conversation, click **Share -> Create link** (or export the conversation JSON/Markdown from **Settings -> Data controls**), and save it here as `prompts/chatgpt-session.md` (or `prompts/chatgpt-share-link.txt`).
3. **Antigravity / Gemini** (backend hardening, EventSphere UI, E2E verification & docs commits `8bb457d` onward):
   - Antigravity stores the complete raw conversation transcript for this session locally. Copy it directly from Windows PowerShell without summarizing or editing:
     ```powershell
     Copy-Item "$env:USERPROFILE\.gemini\antigravity\brain\5f95da6a-d4d1-4e5a-ac0c-0a8ede6e8e0c\.system_generated\logs\transcript.jsonl" -Destination "prompts/antigravity-transcript.jsonl"
     ```
   - Inspect `prompts/antigravity-transcript.jsonl` to confirm no personal credentials or unwanted local machine paths remain before committing.
