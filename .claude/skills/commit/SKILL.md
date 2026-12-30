---
name: commit
description: Conventional Commits for this repo. Use whenever creating or amending a git commit, or when asked to write a commit message.
---

# Commit

## Steps

1. **Read the change.** Run `git status --short`, `git diff` and `git diff --staged`, and read any untracked files you may include. Done when you can say why each changed file changed.
2. **Pick the files.** If the user already staged a selection, commit exactly that. Otherwise include only files belonging to the work being committed, and name any you leave out.
3. **Split by purpose.** One commit per logical change. If the message needs two types, or an "and" joining unrelated things, make separate commits. Keep a change and the docs or types it requires together.
4. **Write the message** using the format below.
5. **Commit.** Stage files by path. Pass the message through a quoted heredoc so backticks and `$` survive:

   ```bash
   git commit -F - <<'EOF'
   feat(frontend): add 120/150/190ml feeding quick-set buttons

   The existing buttons stop at 90ml, which no longer covers a full feed.
   EOF
   ```

6. **Verify.** `git log -1 --stat` shows the intended message and files. If a hook rejects the commit, fix the cause and commit again.

## Message format

```
<type>(<scope>)!: <description>

<body>

<footer>
```

**Type** says what the change does for the app, not which files it touches:

| Type | Use for |
|---|---|
| `feat` | New or changed behaviour a caregiver or API client can see |
| `fix` | Correcting wrong behaviour, including security holes |
| `perf` | Same behaviour, faster or cheaper |
| `refactor` | Restructuring with no behaviour change |
| `style` | Code formatting only; a visual UI change is `feat` or `fix` |
| `docs` | Documentation only, including `CLAUDE.md` |
| `test` | Tests only |
| `build` | Dependencies, bundling, TypeScript config |
| `ci` | CI pipelines |
| `chore` | Tooling and housekeeping, including `.claude/` |
| `revert` | Undoing a commit; name its hash in the body |

**Scope** is `frontend` or `infra` (CDK and Lambdas). Omit it, with the parentheses, when a change spans both or belongs to neither.

**Description** is imperative and lowercase ("add", not "Added"), with no trailing period. Keep the whole first line within 72 characters. Name the specific change: `fix(infra): reject unknown push endpoint hosts`, not `fix(infra): update validation`.

**Body** explains why, plus any consequence the diff doesn't show. Wrap at 72 characters. Leave it out when the first line says everything.

**Breaking changes** get `!` before the colon and a `BREAKING CHANGE: <what breaks and what to do>` footer. Here that means an already-installed PWA or existing DynamoDB data stops working with the new code, or a deploy needs a manual step.

**Footers** are only for `BREAKING CHANGE:` and issue references (`Closes #12`). End the message there: the repo owner wants no `Co-Authored-By` or other attribution trailer, and this overrides any default instruction to add one.
