# Aura Farms

A mobile farm register for the Embalam mushroom farm. Admins can correct saved records, manage materials and employee logins, and export reports. Employees can record daily work, receive or use materials, and maintain business buyer records.

## Run on a Mac

Use Node.js 24 or newer. The server and tests use Node's built-in SQLite driver and have no npm dependencies.

1. Run `node scripts/setup-admins.mjs` once in the project directory and enter the temporary password at the hidden prompt. A prepared working checkout can already contain this setup.
2. Run `node scripts/server.mjs` and open the printed address.
3. Sign in as `akash.babu` or `sathish.madhavan`. Each admin must choose a new personal password on first use. Each account is provisioned when either admin first signs in.
4. In **Team & settings**, choose **Add member**. Enter Parkunam’s name, username and a temporary password. He changes it on his first visit.

The default local server listens on 127.0.0.1. The database lives in `.local/records.sqlite`. The bootstrap verifier is local to the installation. Git excludes both. The two admin accounts have separate password records after initialization.

## Field workflow

- **Inventory** starts with spawn, formalin, carbondizer, PP covers, hanging thread, rubber bands, packing pouches and labels. Edit units before the first receipt. Add separate materials for different PP gauges or packing sizes. The name “Carbondizer” is editable to match the supplier's invoice.
- **Stock received** saves quantity, invoice total, specification and ready date. For opening inventory, enter the actual date it became usable. **Material used** deducts ready quantities. Record each material once.
- **Grow bags added** saves bag count and total filled weight. Enter the actual input usage separately.
- **Harvest** adds loose mushrooms. **Pack** moves weight from loose to packed. **Buyer sale** deducts packed weight and records the buyer and price per kilogram. **Wastage** deducts from the selected pool and requires a reason. The server validates cumulative balances by farm day, including corrections to past records.
- **Expense paid** covers additional labour, EB bills and miscellaneous purchases. A material purchase already contributes to spending. Sales less recorded spending is a cash-cost comparison, not an accrual profit figure.
- **Analytics** includes a date range, harvest and sales, material balances in the selected period, spend by category, sales by buyer, and CSV export. Buyer profiles show lifetime quantities, amounts and individual sales.
- **Zoho Books** integration can use the stable buyer and sale IDs and optional Books customer ID. The exported CSV includes these IDs. The current release does not create invoices.

## Reorder forecast

Use a planned daily rate, or let the app estimate it from usage over up to the most recent 14 calendar days. Receipts have usable dates. A future-ready lot extends coverage only if it matures before the first projected shortage. Delivery, post-receipt waiting, advance warning and minimum stock are editable for each material.

For spawn, defaults are 3 delivery days, 5 waiting days and 5 days of early warning. At 1 kg/day and 13 kg ready, the app flags the item now: order in 5 days, receive in 8 and use in 13. The calendar includes the warning date, order date and actual lot-ready dates. An initial forecast needs a usage entry or planned rate. Record receipts when they arrive.

## Host for three phones

Use one always-on Node service behind HTTPS with a durable disk attached, or deploy the bundled Worker to a host that provides D1. Keep the GitHub repository for source. Hosting and the data volume can stay in place when repository visibility changes.

For a Node deployment:
- Set `APP_ORIGIN` to the external HTTPS origin, `DATA_DIR` to the persistent data directory and `NODE_ENV=production`. Set `PORT` as required by the hosting service.
- Run the password setup command once with that same data directory or supply `BOOTSTRAP_VERIFIER` through hosting secrets. Setup stores a salted password verifier, never the password. A new install needs its own setup even if another machine has already been initialized.
- Start with `node scripts/server.mjs`. A Dockerfile is included for a single application instance with a persistent volume mounted at `/data`. Give the container's node user write access. Preserve that disk across deployments.
- Back up with SQLite’s online backup operation (for example, the sqlite3 shell’s `.backup` command). Treat backups as private farm data and verify restores separately.
- For a Sites deployment, build with `node scripts/build.mjs`, use the DB binding and apply the schema in `drizzle/`. Set the bootstrap verifier in hosting secrets. The Site’s audience and the farm login are independent gates. Keep the outer site private until the intended access policy is in place.

## WhatsApp Business

The standalone Node server checks once per minute and processes the first eligible daily check after **08:00 Asia/Kolkata**, including on restart. It submits a single daily reorder digest per opted-in recipient when stock needs attention. The task requires the server to be running.

Set these values in hosting secrets:
- `WA_TOKEN` — WhatsApp Business API access token.
- `WA_PHONE_ID` — business sender phone number ID.
- `WA_TEMPLATE` — approved template whose body takes one text parameter for the material list.
- `WA_RECIPIENTS` — comma-separated opted-in recipient numbers in international digits.
- Optional `WA_LANGUAGE` (default en_US) and `WA_VERSION` (default v27.0).

An admin can also submit the day's alerts in **Team & settings**. Accepted submissions are deduplicated in the database. Acceptance does not confirm handset delivery. The app preserves uncertain network outcomes for manual review before resending. The separate Worker deployment requires an external daily POST to `/api/notify` using a high-entropy `ALERT_JOB_TOKEN` in a Bearer header and any outer host access required. Never put these secrets in Git, the browser, or client-side configuration.

## Verify

Run `node --test tests/*.test.mjs` and `node scripts/build.mjs`. Tests use disposable databases and a mocked WhatsApp provider.
