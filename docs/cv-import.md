# Honours and CV: adding things through Claude

Honours (`/honours`) and the CV (`/cv`) are `lt_records` under the cabinet section, kinds `cv_honour` and `cv_entry` (`src/domain/cv`, `src/features/cv`). They can be added one at a time in the app, or in bulk through Claude:

1. Tell Claude about the things (here, or in any Claude chat; in a new chat, first paste the prompt from the app's **Paste from Claude → Copy the prompt for Claude**, which is `CLAUDE_PROMPT` in `src/domain/cv/importer.ts`).
2. Claude asks questions to fill the gaps, then replies with one JSON block.
3. In the app: Honours or CV → **Paste from Claude**, paste the reply (fences and words around it are fine), check the preview, **Save**.

To edit what's already there: CV → **Copy for Claude** copies everything (with ids) as the same format; give it to Claude, and paste back what it returns.

**Never put this data in the repository** (it is public), and never write it to the production database from development. The paste box is the way in.

## The block

```json
{
  "entries": [
    { "key": "school-orchestra", "kind": "activity", "title": "School orchestra", "role": "Leader", "org": "Example School", "where": "London",
      "start": "2023-09", "ongoing": true, "hoursPerWeek": 3, "points": ["Led the second violins in 12 concerts"], "note": "", "link": "", "fav": true }
  ],
  "honours": [
    { "key": "ukmt-smc-2025", "title": "Senior Maths Challenge", "result": "Gold", "date": "2025-10", "field": "Maths", "level": "National",
      "org": "UKMT", "entry": "maths-club", "note": "", "link": "", "fav": false }
  ],
  "remove": ["old-key-or-id"]
}
```

- **key**: short, lowercase, unique, never changed. The row id is `pairId('cv:honour' | 'cv:entry', key)`, so pasting the same key again updates it. Rows exported from the app carry `id` instead (rows made in the app have no key); keep it.
- Without `id` or `key`, the key is made from the title and date.
- **Partial updates**: only the fields given change; the rest of the saved row is kept. `remove` soft-deletes by key or id.
- **Dates**: `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, only as exact as known. Entries: `start`, then `end` or `"ongoing": true` (`"end": "now"` works too).
- **Entry kind**: `education`, `activity`, `leadership`, `work`, `volunteering`, `project`, `programme`, `skill` (for a skill, `role` is the level: Fluent, Grade 8).
- **Honour field**: Academic, Maths, Science, Coding, Music, Sport, Chess, Languages, Arts, Writing, Leadership, Service, Other. **level**: School, Regional, National, International, or left out.
- **entry** on an honour: the key or id of the CV entry it came from (it may be in the same block).
- **fav**: the few the user is proudest of (shown first on Honours, starred on the CV).
- Also read: `name`→title, `award`/`placement`→result, `issuer`/`organisation`→org, `description`→note, `bullets`→points, `from`/`to`→start/end, `hours`→hoursPerWeek; `achievements`/`awards` for honours, `cv`/`activities` for entries; a bare list is read as honours.
- Limits: title 160, result 80, org 120, role 80, note 2,000, 12 points of 240.
