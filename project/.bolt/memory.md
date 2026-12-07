# Project memory

## Product intent & audience

- Apartment/unit management & booking app (شحنات الشقق، الحجوزات، التقويم) with iCal export/sync, backup support, offline-capable (PWA-like).
- Audience: Arabic-speaking property managers/owners handling reservations.
- Source repo: github.com/hic7am9/38.
- Reporting is a core feature; user wants reports consolidated and shareable (copy + WhatsApp).

## Brand personality & voice

- UI language is Arabic (RTL); practical/operational tone focused on quick info retrieval and sharing.

## Visual design & UX direction

- Calendar-centric booking UX is core (iCal integrated into scheduling).
- Combined reports modal pattern established: single modal with five tabbed report types, each supporting copy-to-clipboard and WhatsApp sharing.
- Work schedule page (صفحة العمل) now has one "التقارير" button opening the combined modal; separate "تقرير النظافة" button removed.
- Inspect existing component/modal conventions before adding new UI; reuse window/modal component.

## Decisions, constraints & rationale

- Project cloned from GitHub, deps installed, code verified error-free. Vite + React stack.
- Deployed serverless functions: `export-ical` (export bookings as iCal), `sync-ical` (sync from external calendar links); both live.
- iCal sync means booking dates must round-trip safely — be careful modifying date handling; reusable date utilities exist for "tomorrow checkout" style logic.
- Reports consolidated into one modal on work page with five tabs: single apartment, all apartments, single region (multi-select), tomorrow checkout, ready apartments.
- Detailed cleaning report remains in main reports screen; its work-page button removed as redundant.

## Open questions & assumptions

- Full data model of bookings/apartments/regions not yet mapped.
- Offline behavior scope unknown (what works offline, sync conflict handling).
- RTL/localization handling assumed but not formally verified before UI edits.
- Whether more report types should be added to the combined modal later; await user direction.