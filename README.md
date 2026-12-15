# Monisha job tracker

Run `npm start` from /Users/monisha/ResumeBuilder and open http://127.0.0.1:4317. Use Node 24. Restart after code changes. Run `npm run build` for type checking and bundling.

For a fresh install run `npm ci`, then `PLAYWRIGHT_BROWSERS_PATH=.browsers node node_modules/playwright-core/cli.js install chromium --only-shell`. Create .env/secrets with PLAYWRIGHT_BROWSERS_PATH=.browsers and an empty OPENAI_API_KEY entry. The key is reserved for future use. No model requests are made.

The server binds to loopback. No login or encryption is provided. Use on a trusted computer. Back up db/ regularly. JSON backups include job descriptions. Deleting a resume removes its editable JSON only. Originals and exported files remain in db/uploads and db/exports. Automatic PDF export replaces the previous PDF for that resume ID. If Chromium is unavailable choose Save as PDF with Letter paper at 100%, no margins, background graphics enabled and headers and footers disabled.

Templates start blank. Import extracts text and common headings from text-based PDFs, DOCX and TXT files. Review imported text before applying. Only Monisha job tracker JSON preserves all editable fields.

## Personal application workflow

New resumes use Executive Navy by default. Minimal Black and Modern Slate share the same single-column structure. Switch designs in Design. Expand Visual quality in the editor to inspect spacing, bullet lengths, date alignment, page use and wrapping. PDF downloads also compare extracted text and page count against the preview. Manual print and Word exports can paginate differently. The template is blank until you enter facts. The screenshot is a styling reference only. Use the verified OLG title and dates, followed by Cognizant. The education date checkbox defaults off. Skill lines use Category followed by a colon and the technologies. Use **bold** for short highlights.

Open Resume Builder and select a saved master or create one. Masters may span two pages. Paste the job description and build a separate one-page copy. Review omissions and edit the copy. Under Work Experience, expand Improve for an employer to preview an edit with optional verified facts. Download PDF, then use Job applied to record a local snapshot after submitting externally.

The editable Word export in Content uses the ATS format. Word can paginate differently from the browser. Verify page breaks before submitting. Run npm test to check default settings, output naming, and DOCX content.

## Optional OpenAI experience review

Use Node 24. Set OPENAI_API_KEY in .env/secrets and restart the server. Optional OPENAI_MODEL defaults to gpt-5.4-mini and must support the Responses API and structured outputs. Keep .env/ private. Restart after removing an environment key loaded at startup.

The local editor, manual rubric and keyword checks work offline. Only the AI actions send data to OpenAI. They include the strategy, resume sections, verified source facts, application and job details, and layout measurements. Header contact fields and manual review notes are excluded. Remove identifying or confidential details in free text before running. Requests set store to false. Charges apply even if a later check fails.

Confirm the master, or a verified current resume if no master exists. Use two structured Work Experience entries in order, OLG and Cognizant. Build one-page resume makes three requests for writing, revision and independent review of the measured draft. Review current version makes one request. AI checks are fallible. Check the original sources and visually inspect the exported file. The AI cannot inspect a PDF or verify employment independently. The separate report and evidence snapshot are local and included in JSON backups. Recheck after edits. Each employer correction preview uses one call. Shared AI instructions live in src/builder-rules.txt. The extended guide remains in src/strategy.txt.

## Applications and job analyzer

Open Applications to track jobs across six stages. Add a job or open Job analyzer and paste the posting. The posting saves locally as you type in db/applications/. Enter the URL for reference. Monisha job tracker does not scrape the link or submit applications. Due flags appear in the app for deadlines and follow-ups. Set dates and record interviews in Follow-up.

Use Posting only to analyze without a resume. Select a resume for an evidence comparison. The local keyword map finds literal terms. Analyze with AI makes one paid request with the posting and selected resume sections. Review inferred priorities against the quoted text. A missing term is not necessarily a missing qualification. Download the separate report from the analyzer. Editing the posting or linked evidence makes the analysis stale.

Prepare a copy to open an independent resume with the job description. If you generate a further AI-tailored version, select that version on the job before marking Applied. Moving to Applied records today's date and preserves a copy of the linked resume JSON. Documents lets you save or replace this snapshot and download the backup. Deleting a resume does not delete application snapshots. Deleting an application removes its local snapshot, posting, notes and analysis.
