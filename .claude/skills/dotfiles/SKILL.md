---
name: dotfiles
description: Manage the user's dotfiles, which live in a bare git repo driven by the dotfiles command instead of git. Use whenever reading history of, staging, committing, or pushing any file tracked there - shell configs, nvim, tmux, lazygit, and everything under ~/.claude (skills, commands, rules, mods, CLAUDE.md) - or when git reports "not a git repository" for a path under the home directory.
---

# Dotfiles

The home directory is the work tree of a bare repo. Plain git does not see it: every git
operation goes through the dotfiles command, which takes the same arguments as git.

## Rules

1. Use dotfiles in place of git for every operation (status, diff, log, add, commit, push).
2. Stage files by explicit path. Never run dotfiles add with a directory, -A, or a dot: the
   work tree is the whole home directory.
3. Before a destructive change (checkout of a file, reset, rm), show what will change and
   wait for the user.
4. Commits follow the commit skill: same message format, and the push happens in the same
   turn.
5. After a push to mac or linux, wait for the sync action. It cherry-picks every commit of
   the push onto the other branch, oldest first, so several commits can go in one push:

   ```
   gh run list -R luytbq/dotfiles --commit "$(dotfiles rev-parse HEAD)"
   gh run watch <run id> -R luytbq/dotfiles --exit-status
   ```

   The run takes a few seconds to appear in the list. If it fails, its log names the commit
   it stopped at; that commit and the later ones of the push are missing on the other
   branch. Cherry-pick them there in order, in a temporary clone rather than the home
   directory, before anything else touches the same files. Prefix each message with
   [cherry-picked] so the action does not send it back.

   The action cannot push a commit that changes .github/workflows. Commit such a change on
   its own with the marker from rule 6, then cherry-pick it onto the other branch by hand.

6. When the user says "do not auto cherry-pick", the commit message body must contain the
   exact line [do not auto cherry-pick], so the action skips that commit.

## Common commands

- Status of tracked files: dotfiles status
- Recent history: dotfiles log --oneline -10
- Tracked files under a path: dotfiles ls-files .claude/skills
- Branches and how far ahead: dotfiles branch -vv
