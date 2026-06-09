<!-- managed:linked-repos -->
## Linked Repositories
- gbpnexus-code/DentOS
<!-- /managed:linked-repos -->

# DentOS — Code Workflow

## Branch Strategy
- `main` — Production-ready code. Only merged via reviewed PRs.
- Feature branches — Named `feature/<short-description>` (e.g. `feature/chatbot-config`).

## Process
1. Members create feature branches from `main`
2. Work is committed and pushed to the feature branch
3. A pull request is opened against `main`
4. The team lead reviews the PR
5. If approved, the lead merges via `gh pr merge` (squash)

## PR Standards
- PRs should be focused on one thing
- Include a description of what was done
- Code should be tested before submitting