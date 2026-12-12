# Final submission runbook

Deadline: **2026-12-13 18:00 UTC** (15:00 Argentina). At that moment the
organizers **fork the repository** that was registered in the kickoff form and
evaluate that copy. **No changes after the deadline are accepted**, even though
they said the final form is handled leniently.

Final form fields: repository URL, **final commit SHA**, optional hosted
frontend URL. The link is posted in `#announcements`; if it is not open yet,
submit as soon as it is — before or at the deadline.

## T-24 h — pre-flight

- [ ] Hosted demo reachable; its URL is in `README.md`.
- [ ] `git status` clean.
- [ ] No secrets tracked: `git ls-files | grep -E "env.local|wallet/|\.skey"` is empty.
- [ ] `just build` and `just test` pass (WSL; the devnet e2e takes ~6 min).
- [ ] Demo server smoke test: `/api/health` → `{"ok":true,...}` and one Enroll
      reaches `Confirmed on preprod`.
- [ ] README preprod table has the final campaigns and hashes.
- [ ] Pitch PDF is in the final commit (`docs/pitch/Traccion-Pitch-EN.pdf`).

## T-2 h — freeze and tag

Stop adding features. From the repository root:

```bash
git status                      # must be clean
git add -A && git commit -m "chore: final submission"   # if there is anything
git tag -f submission
git push origin main
git push -f origin submission
```

Verify the remote before filling the form:

```bash
git rev-parse HEAD
git rev-parse submission        # must match HEAD
curl -s https://api.github.com/repos/AlexeyFernandezSuarez/bondedcode/git/ref/tags/submission
```

Also confirm that the files the judges will read are in that commit:

```bash
curl -s -o /dev/null -w "%{http_code}\n" \
  https://raw.githubusercontent.com/AlexeyFernandezSuarez/bondedcode/submission/README.md
```

## Submit

- Repository: `https://github.com/AlexeyFernandezSuarez/bondedcode`
- SHA: the 40-character `git rev-parse HEAD`.
- Hosted URL: the Render URL from `docs/DEPLOY.md` (verify `/api/health` first).

If the form is not posted yet, keep the SHA and URL ready and submit as soon as
it appears in `#announcements`.

## After the deadline

- **Do not push.** The fork is the artefact under evaluation.
- The pitch PDF is **mandatory** and due by **2026-12-14 end of day UTC**. It is
  already in the repository, so no action; the 15th is for presentations if
  shortlisted.
- Keep the hosted demo warm if it is free-tier (a pinger on `/api/health`), but
  do not change the code.

## If something goes wrong

| Problem | Action |
|---|---|
| Bad commit tagged | Move the tag to the correct commit **before** the deadline and push it; never after. |
| Hosted demo down | The repo is judged first; the URL is optional. Note it in the final form if there is a field. |
| Tests fail at the last minute | Do not chase new work: revert to the last green commit, tag, push, submit. |
| Form not open near the deadline | Submit to the kickoff form's contact or ask in `#devx-hackaton-2026`; the repo fork is automatic at 18:00 UTC. |
