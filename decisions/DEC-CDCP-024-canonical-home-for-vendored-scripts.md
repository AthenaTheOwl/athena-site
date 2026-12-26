---
id: DEC-CDCP-024-canonical-home-for-vendored-scripts
spec: specs/0010-cognitive-delivery-control-plane/
requirement: R-CDCP-043..045
date: 2026-12-26
status: approved
reversible: true
decision: |
  athena-site holds the canonical text of scripts that product repos vendor,
  under ops/vendored/, with a manifest of consumers. One read-only check
  compares every copy against it, weekly, on demand, and on pull requests
  that change the canonical files or the checker.
alternatives:
  - label: compare the copies inside each product repo
    rejected_because: |
      Each repo would need its own check, which is one more vendored file
      that can drift. A repo that never updated its check would stay quiet.
  - label: have a sync job write the canonical file into each consumer
    rejected_because: |
      It needs write access across repos and lands changes without the
      consumer's gates and review. DEC-CDCP-018 and the charter keep
      athena-site reporting drift, with fixes made in the product repo.
  - label: publish the script as a package or GitHub Action
    rejected_because: |
      The cache freshness gate is meant to run from a plain checkout with no
      install step. Seven copies of one stdlib file do not justify a release
      process.
rationale: |
  athena-site already publishes the schemas the vendored script checks, so
  the script's source belongs beside them. A copy that differs was reported
  by nothing before this; comparing bytes against one file reports it.
evidence:
  - kind: decision
    ref: decisions/DEC-CDCP-018-evidence-quorum-sentinel.md
  - kind: file
    ref: ops/vendored/manifest.json
  - kind: repo
    ref: 3orionkings/writing-skills tools/sync_shared.py
rollback: |
  Delete ops/vendored/, scripts/check_vendored_copies.py and its test, remove
  the vendored-copies job and pull_request trigger from portfolio-audit.yml,
  drop the README section, and mark this DEC reversed. Consumer copies keep
  working as they are.
---

## coverage

R-CDCP-043 one canonical file and a consumer manifest exist in athena-site,
R-CDCP-044 the check fails on a differing or missing copy and names the repo,
R-CDCP-045 the check runs on the weekly audit schedule without writing to any
consumer repo.
