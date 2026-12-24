# Design

```mermaid
flowchart TD
  A[Report] --> B[Contain] --> C[Collect evidence] --> D[Rules make claims]
  D --> E[Optional AI rewords] --> F{Wording check}
  F -->|pass| G[Blast radius map]
  F -->|fail: use rule wording| G
  G --> H{Severity}
  H -->|safe| I[Guided recovery]
  H -->|unsafe| J[Human expert]
  I --> K{Check again}
  J --> K
  K -->|threat remains| B
  K -->|nothing found| L[Stay safe]
```

## Evidence format
| Field | Meaning |
|---|---|
| `id` | Unique, up to 20 letters, digits, `-` or `_` |
| `time` | ISO 8601. No time zone means UTC |
| `time_meaning` | `happened_at`, `collected_at` or `reported_at` |
| `source` | Where it came from. Two different sources can confirm a claim |
| `type` | What it shows. Rules match on this. Unknown types only appear in the timeline |
| `actor` | The program or account involved. Links evidence together |
| `detail` | One plain sentence |

Types used by rules: `file_download`, `untrusted_process`, `new_startup_item`,
`browser_store_read`, `unknown_upload`, `unfamiliar_login`, `mass_file_change`, `ransom_note`.

## Confidence
- **Confirmed:** two different sources agree about the same program or account.
- **Likely:** one strong source.
- **Possible:** weak evidence, or only what the user told us.

## Map
Reach of an account = the strongest chain of links from the hacked item.
Priority = reach x (own impact + impact of the accounts it can open).
Device evidence sets how strong the first link is: proven, suspected or possible.
Two-factor login weakens a link, except for a stolen signed-in session.

## Safety rules
1. AI can only reword claims. It can't create, remove or upgrade one.
2. AI wording is refused if it adds links, addresses, file names or commands.
3. Recovery steps come only from `recovery.py`. The app never runs commands on the device.
4. Evidence is untrusted text. It is escaped on screen and in the report.

The wording check can't catch every misleading sentence, so review samples by hand.
