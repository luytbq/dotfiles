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
5. Push one commit per push. A GitHub action cherry-picks each pushed commit onto the other
   branch, so several commits in one push are not all picked. When the branch is ahead by
   more than one commit, push them oldest first, one at a time:

   ```
   for c in $(dotfiles rev-list --reverse @{u}..HEAD); do
     dotfiles push origin "$c:refs/heads/$(dotfiles branch --show-current)" || break
   done
   ```

6. When the user says "do not auto cherry-pick", the commit message body must contain the
   exact line [do not auto cherry-pick], so the action skips that commit.

## Common commands

- Status of tracked files: dotfiles status
- Recent history: dotfiles log --oneline -10
- Tracked files under a path: dotfiles ls-files .claude/skills
- Branches and how far ahead: dotfiles branch -vv
