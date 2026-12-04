# Maintaining Schulstart Braunschweig

- Keep Astro static output and the project base path `/schulstart-braunschweig/`. All public labels and prose are German.
- Use official school and municipal sources. Verify the intake, grade, date, Berlin time, venue and registration details before editing production JSON. Preserve uncertainty and use null for unknown optional values.
- Keep existing IDs stable. Retain cancelled or changed records and increment an event's revision when modifying a published calendar entry. Put school enrollment in enrollments.json, independently from event reservations.
- Review monitoring reports as leads. A successful fetch does not certify publication accuracy. An unavailable source must not overwrite previously verified dates. Keep source rate limits and do not execute fetched content.
- Follow the public launch checklist in docs/launch.md and the owner's express approval for publication. Protect operator contact information during preparation.
- Run npm run validate, npm run check, npm run build and npm test. Use the existing Playwright suite on desktop and mobile. Add a public update entry when school data or status changes.
