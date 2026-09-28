# Firestore publication, 2026-09-28

Project: `adressrealty-72be6`, default database. Published with the owner's
Firebase CLI account after confirming that account could list this project.

The local `firestore.rules` and `firestore.indexes.json` were published with
`firebase deploy --only firestore:rules,firestore:indexes`. The CLI compiled
the rules, released ruleset `6a0cd0a3-2db5-4be3-be33-b82b82df1feb`, and
reported a successful deploy. A subsequent `firebase firestore:indexes`
listed both composite indexes in the live project:

- `leads`: `channel ASC`, `createdAt DESC`.
- `selections`: `contactId ASC`, `createdAt DESC`.

The rules file covers `admins`, `leads`, `contacts`, `suppressions`, `offers`,
`selections`, `projects`, `settings`, `pages`, `files`, `vipAccess`,
`tourPackages`, `brokers`, `partners`, and `availability`, followed by a
catch-all deny. This publication includes the `/links` lead placement,
`navigation` channel, and optional social settings added in the same phase.

This is a deployment record, not a claim that later edits are automatically
live. Future rules or index changes still need their own publication.
