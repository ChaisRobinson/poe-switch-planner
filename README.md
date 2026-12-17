# PoE switch planner

Can a 16-port switch take one more access point? A free Ethernet jack answers only part of that question. This offline planner checks the per-port limit, total Power over Ethernet (PoE) budget and the power you want to leave in reserve.

![The example assigns 10 of 16 ports. Of 150 watts, 103 are assigned, 17 are available and 30 are reserved.](example.svg)

## Try the office example

[Open the live planner](https://chaisrobinson.github.io/poe-switch-planner/) or use **Code → Download ZIP**, extract the files and open **index.html** in a modern browser. The planner works offline and needs no dependencies.

1. Select port **06**, pick **Access point**, enter a room name and choose **Update port**.
2. The new device draws 22 W. The total rises from 103 W to 125 W, using 5 W of the planned reserve. The physical budget still has 25 W left.
3. Change the same device to **31 W** and update it. Port 06 now exceeds its 30 W limit even though the switch can supply the new total of 134 W.
4. Choose **New plan** to clear the assignments and keep the switch specifications, or **Load example** to restore the original plan.

## Plan an installation

- Choose 8, 16, 24 or 48 ports. The planner blocks a size reduction that would drop an assigned port, including an unpowered uplink.
- Enter the total PoE budget, the common per-port limit and the percentage to keep free. The target is the budget multiplied by the unreserved percentage, rounded down to a whole watt.
- Select a jack to edit its device type, location and peak switch-side draw. Use **Update port** to commit each edit. A data-only connection occupies a port at 0 W.
- **Print** produces a patch schedule with the budget and any warnings. **Save JSON** downloads a local file. **Open plan** checks the version, limits and assignments before replacing your work.

The office is fictional. Replace the examples with switch-side requirements from your equipment specifications, including losses and startup demand. The model assumes a uniform port limit. Check port groups, supported PoE standards and any shared power supplies separately.

Plans stay in the browser until you save or print them. The app has no analytics, network discovery, remote configuration or persistent browser storage. Anyone with a saved file can read its room labels.

## Run the tests

Run `node --test` in this directory with a current Node.js release. Tests cover power and reserve thresholds, data-only ports, resizing, malformed inputs and JSON round trips.

[`plan.js`](plan.js) contains the validation and calculations. [`ui.js`](ui.js) handles editing, the port map and file operations. The same calculation module runs in the browser and in the tests.
