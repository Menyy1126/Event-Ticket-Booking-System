# Original AI Session History

This directory is reserved for genuine, complete AI conversation exports and associated history instructions. It currently contains no historical transcripts. Git history has no tracked `prompts/` files or deleted prompt paths, and the directory was absent from the working tree when this workflow was restored. No conversations have been reconstructed or copied from private rollout logs.

## What belongs here

- Complete, genuine session exports in their original formats (`.json`, `.jsonl`, `.md`, or `.txt` where the tool supplies them).
- Actual, publicly accessible conversation share links recorded in [share-links.md](share-links.md).
- Tool-specific handling instructions, such as [Codex](codex/README.md).

Reusable prompt templates belong in [`docs/prompt-templates/`](../docs/prompt-templates/), not here. Do not save summaries, generated transcripts, source-code reconstructions, or fake share links in this directory.

## Current tool: OpenAI Codex / ChatGPT

This development environment does not automatically place a complete conversation export in this repository. For an eligible personal ChatGPT account, use **Profile → Settings → Data controls → Export data → Confirm export**. OpenAI sends a download link when the account export is ready; the link expires after 24 hours. The ZIP includes conversation data in JSON and may contain other account conversations and files. See the [official export instructions](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data).

Review the archive locally before putting anything in this repository. Do not commit an account-wide archive if it includes unrelated private conversations, credentials, personal data, or local paths. Preserve any genuine export file byte-for-byte; do not rewrite, summarize, or reformat it. If the export only exists as a mixed account archive and cannot be safely separated as a genuine original export, keep it private and ask the developer for an approved, conversation-specific export or genuine share link. Never inspect unrelated private conversations to find project history.

OpenAI says account export delivery can take up to 7 days; download the export while signed into the same account and within 24 hours after the notice arrives. If no conversation-specific export is supported, the developer may manually copy the complete current project conversation verbatim to a `.txt` file, including both sides and relevant tool output, and label it a manual copy. Do not ask AI to reconstruct the transcript. Keep a mixed account export private.

At the end of each development session, the AI assistant must say whether a complete original export was available and saved. If not, it must remind the developer to export the full project-related conversation. Do not silently imply that the repository contains the session history.

## Adding a genuine export

1. Confirm it is the complete project-related conversation and an original tool export.
2. Review it for credentials and sensitive personal information. Redact only what the assessment permits, and record that redaction; never alter the remaining conversation text.
3. Save the unchanged export in a tool subdirectory, for example `prompts/codex/`.
4. Check that the files are not ignored, contain no secrets, and are appropriate for the public assessment repository before requesting approval to stage them.
5. Record any real share URL in `share-links.md`; do not invent or guess URLs.

No history is staged, committed, or pushed by this workflow.
