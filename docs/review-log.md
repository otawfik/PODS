# Review log

## 2026-12-23: Pods v1 requirements (Problem Framing, SRD, PRD)

### Multi-role review

**Product**
- [ ] Problem evidence is missing. The validation sessions in roadmap §1b were never reported.
- [ ] Success targets are not set (SRD §6). The roadmap numbers are listed only as candidates.
- [x] Scope is explicit, and decided-but-unbuilt features (activity editing, owner removing a member, attendance) are out of v1.
- [ ] Nobody is named yet as the daily report checker (PRD §4.3).

**Design**
- [x] Every screen in the flow is listed, and loading, empty and error states are required (PRD §4.1).
- [ ] Home feed ordering and filters are not written down (PRD §4.2).
- [x] Accessibility targets are specific (contrast, 44 pt, Dynamic Type, Reduce Motion).

**Engineering**
- [x] RPCs, Edge Functions and RLS rules are named.
- [ ] Migrations applied to production are not confirmed (the content filter is the known gap).
- [ ] Rollback is weak: EAS Update is not configured.
- [ ] The privacy policy and the Claude-ranked suggestions conflict. Keep the key unset, or update the policy.

### Retrospective

- **Thinnest sections:** the company benefit and success metrics (no targets yet), the problem evidence (no turnout data) and the launch date. All three depend on decisions only the founders can make. The repo had little to go on.
- **Questions to ask earlier next time:** what the founders want to see after 30 days at BU (the success targets), and who answers reports. Both block a confident App Store submission more than any feature does.
