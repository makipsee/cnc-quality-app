# CNC quality

A view-only phone app for the quality team. For each machine it shows the work order, who set it up, and who is running it.

- Reads the same shared board as [CNC setups](https://github.com/makipsee/cnc-job-board-app) and the [operator app](https://github.com/makipsee/cnc-operator-app). It never writes to it.
- **Set up by** is the employee number on the phone that tapped Start setup in CNC setups.
- **Running it** is the employee number on the phone that tapped Scanned in in the operator app.
- Employee names come from the shared list in CNC setups (Barcodes tab). Never put names in these files, because the site is public.
- Hosted with GitHub Pages from `main`. When you change files, bump `VERSION` in `sw.js` so phones update.
