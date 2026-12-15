# Split-Squad

The hub note and project rules are in the vault at `C:\ObsidianVault\10-Projects\Apps\Split-Squad\`. Read that folder's `CLAUDE.md` first.

- Vite + TypeScript, no UI framework, Vitest. Ask before adding other dependencies.
- Game and stat logic lives in pure functions in `src/logic/`, covered by `src/logic/logic.test.ts`.
- Use the `split-squad-` prefix for every storage key and cache name.
- Pushes and deploys need my OK.
- Write files as UTF-8 without a BOM. Windows PowerShell 5.1 `Set-Content` garbles non-ASCII characters (×, ·, ›).
