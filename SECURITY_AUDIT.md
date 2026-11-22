# Secret audit snapshot

Updated 23 November 2026. Audited snapshots: main at `cb1425d2c23ecfdfee8c7ba7874e644557dbb7fa` and `feature/leave-one-year-out-baseline` at `6d92468237c49b31ef74480b5fdf4dc219bcbc7a`.

The recorded inventory contained one branch (`main`), seven reachable commits, 366 unique blobs and four archive versions. All 366 blobs were matched to exact local bytes before scanning with checksum-verified Gitleaks v8.30.1 and supplemental patterns. Reviewed findings were documentation false positives, deliberately disposable test fixtures and runtime URL templates; no production credential value was identified in that recorded GitHub snapshot. Runtime databases, session keys, `.openai` data and populated `.env` files were absent from the inventory.

A fresh branch inventory on 23 November found the additional feature branch above. Its seven new commits introduced seven unique text blobs and no new archives. Those seven blobs were fetched, matched to their Git blob hashes, and scanned with both scanners: zero findings or scan errors. The combined reviewed scope is therefore two branch snapshots, fourteen reachable commits, 373 unique blobs and four archive versions. The feature branch was preserved without changes.

Separate local legacy exports contained an old portal `.project-config.json` with credential-bearing deployment metadata. That file was removed from six legacy source ZIPs; two unused local portal vendor ZIP copies were deleted. Other nested file contents remained hash-identical and archive CRC checks passed. Those secret-bearing archives were not among the four exact archive versions in GitHub history. Post-cleanup scans of the six exports and portable source found no remaining metadata copies or scanner errors. Original Downloads files were not modified.

If the legacy database remains in use, replace its password at the original provider. File removal does not revoke credentials. An old source-access token had a recorded August 2026 expiry; other legacy platform values were not tested for validity.

This is a point-in-time static audit, not a guarantee about later commits. Refresh all branch refs and rescan when source or archives change. No credentials were tested externally; hosting/provider secret stores, unreachable Git objects and text visible only in images were outside scope. Detailed redacted receipts remain in the workspace's `outputs/security-audit/` directory.

Repository cleanup removes the obsolete root source ZIP, eight regenerated interface bundles and three redundant text quickstarts. Required analytical assets, evidence inputs, migrations, tests and vendor baseline tarballs remain. A fresh source copy with those omissions passed all 283 Node 24 checks and the retained research regressions. Ignore rules prevent runtime data, distribution ZIPs and regenerated interface files from being recommitted.
