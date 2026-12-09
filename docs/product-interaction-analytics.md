# Product interaction tracking

Use stable, predefined identifiers. Add `data-track-popup="feature_name"` to modal containers and `data-track-event="action_name"` to relevant buttons. Outside a modal add `data-track-feature="feature_name"` as well. Use `data-track-ignore` in simulations. Do not copy text, inputs, amounts, names, chat contents, or exported files into analytics. Standard semantic dialogs without an identifier appear as unclassified_dialog; this is a coverage signal, not a fully identified event.

Use explicit outcome events for async operations. A click is not a successful write. A returned share dialog is not confirmed publication; a download request is not proof of saving. Recap coverage counts rendered cards in one mounted recap, not reading time. Reaching the final card is separate from visiting every card.

New interaction events require an authenticated active club membership; power-user accounts are skipped. Existing analytics remain separate. Supabase RLS already blocks direct client access; the report requires Power User. No schema migration needed.

Before rollout: verify the privacy notice and lawful basis/retention/access controls, test the mobile browser and native shell, and validate actual event writes on staging. No historical interactions can be reconstructed. Further instrumentation: server-confirmed training result, guest creation, RSVP writes, cashbox changes and all remaining unnamed dialogs/CTAs. Do not collect arbitrary clicks or input values.
