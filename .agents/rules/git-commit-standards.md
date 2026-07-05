---
name: "git-commit-standards"
description: "Enforces professional Conventional Commit formatting and repository hygiene before pushing code."
activation: "always_on"
---

# Kairos Coding & Git Committing Rules

This file outlines the guidelines and strict process that all agentic developers must follow when committing code in the Kairos repository.

## Git Committing Process

Before committing any code, agents must execute the following steps in sequence:

### 1. Verify Status & Changes (Do Not Trust Context)

Do NOT trust your context or previous thoughts to determine what changes were made. The absolute source of truth for what has changed since the last commit is **always `git diff`** (along with `git status` for untracked files). You must run `git diff` and examine the changes line-by-line before writing the commit message to ensure perfect accuracy.

### 2. Pre-Commit Build & Verification

Always compile the core FFI modules to ensure the build succeeds after making changes. Depending on your environment configuration, run one of the following verification options:

**Option A: Inside a Devenv environment (Recommended)**
Use the devenv shell command:

```bash
devenv shell compile-core
```

**Option B: In a standard shell environment (without devenv)**
Navigate to the backend directory and compile using `uv` (or standard `pip` editable install):

```bash
cd backend
uv pip install -e .
# or: pip install -e .
```

Never commit code that fails to compile or build.

### 3. Stage the Target Files

Add the modified and untracked files explicitly or via `git add -A`.

### 4. Write Conventional Commit Messages

Commit using the conventional commit format. Commit messages must have a clear structure, using the imperative mood, and be lowercase in titles (except for scope and issues).

#### 1. Header (Title Line)

- **Format:** `<type>(<scope>): <short summary>` (e.g. `feat(solver): optimize hard collision lookups`).
- **Length:** Limit the title line to 50 characters if possible, with a hard limit of 72 characters.
- **Case & Punctuation:** Write the summary in lowercase. Do not end the title line with a period.
- **Grammar:** Use the imperative, present tense mood (e.g., "add", "fix", "refactor" instead of "added", "fixes", "refactoring").

#### 2. Allowed Commit Types

Standardize on the following types and scopes to ensure commit history remains consistent:

- `feat(backend):` or `feat(solver):` for new optimizer features, constraint precomputations, or GA/SA algorithm optimizations.
- `feat(frontend):` or `feat(ui):` for new React pages, components, context, dashboard, or CSS layout additions.
- `refactor(backend):` or `refactor(solver):` for structural updates, namespace alignment, or C++/Python FFI refactoring that does not modify external behavior.
- `refactor(frontend):` or `refactor(ui):` for React refactoring, hooks structure cleanup, or component reorganization.
- `build(devenv):` for changes to devenv configurations (`devenv.nix`, `devenv.yaml`), Nix packages, or environment setup scripts.
- `style:` for mass code formatting changes (e.g., executing `git-hooks` formatters).
- `docs:` for editing specs, documentation, code comments, or solver audits (`solver_audit.md`).
- `test:` for adding or updating solver validation suites, unit tests, or frontend test suites.
- `chore:` for general upkeep (e.g., updating dependency locks, configuration file adjustments).

#### 3. Body Structure

- Separate the header from the body with exactly one blank line.
- The body should explain the **what** and **why** of the change, rather than the "how" (which is visible in the code diff).
- Use bulleted lists for detailing specific components changed.
- Reference the specific solver audit or tracking issues in uppercase inside parentheses (e.g. `(SOLVE_001)`) at the start of a category or inline with details.

#### 4. Examples

##### Good Commit Message Example:

```bash
git commit -F - <<'EOF'
feat(solver): optimize hard collision lookups

- Lookups Optimization (SOLVE_001):
  * Replaced O(N²) hash-map allocation within 'calculate_hard_penalties_in_place' with pre-allocated vector indices.
  * Precomputed 'timeslot_to_idx' mapping in 'SolverState' during initialization.
  * Drastically reduces memory allocation overhead in the core genetic search loop.
EOF
```

##### Bad Commit Message Example (Do NOT write these):

```text
feat(solver): Fixed the hard collision lookup bug and also added some precomputes.

I refactored calculate_hard_penalties_in_place to use vectors instead of maps.
Now it runs way faster. Closes SOLVE_001.
```

_Why this is bad:_

- Title uses past tense ("Fixed") and starts with capital letter.
- Title contains trailing period.
- Title is too long and verbose.
- Body is unstructured, conversational, and lacks bullet points.

### 5. Handle Pre-Commit Hook Failures

This repository runs `git-hooks` on `pre-commit` (configured via `devenv.nix`). If a commit fails due to a formatting hook (e.g. `clang-format`, `ruff-format`, `prettier`):

1. Identify which files were auto-formatted and modified by the hooks using `git status`.
2. Stage those modified files using `git add <files>`.
3. Re-run the commit command.

### 6. Final Repository Verification

Ensure the commit was successfully recorded and the working directory is clean:

```bash
git status && git log -n 5
```
