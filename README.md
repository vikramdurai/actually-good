# Actually Good

A browser-local university dining menu picker. Open the app, upload a text-based PDF with weekday columns and Breakfast/Lunch/Snacks/Dinner sections, review extracted meals, and choose favorites. Supports weekly and alternating odd/even menus. A sample extracted from the supplied September–October 2026 PDF is included.

Requires Node.js 22 or later and Python 3. No npm dependencies or build step are needed.

Run `npm start` and open http://localhost:8080. Run `npm test` for PDF extraction, alternating-week scheduling, calendar encoding, and validation checks.

PDF.js loads from cdnjs; PDFs themselves are processed in the browser. Scanned PDFs require OCR; unsupported layouts can be entered manually. Review all extraction results. Default times follow the supplied campus menu and are editable. The odd-week Monday is user-confirmed, not inferred from the document.

Google Calendar integration uses individual event creation links or a bulk .ics download imported via Google Calendar Settings → Import & export. No Google credentials or server are needed. Downloads are snapshots, not live sync. Reimporting may duplicate events. Selections persist in localStorage when available. The app has no analytics or upload server.

`dist/` contains the maintained static source, including the extracted sample menu. `tests/` covers menu extraction and calendar scheduling. `npm run check` checks JavaScript syntax; GitHub Actions runs both checks on pushes and pull requests.

Verification: automated extraction and calendar tests pass. Browser UI and live CDN loading have not been tested in this restricted environment.
