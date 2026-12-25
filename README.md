# The Tiny Games

Twenty pocket-sized games in one tiny web app. It's plain HTML, CSS and JavaScript, with no build step and no dependencies.

The menu sorts the games into five topics: **Arcade**, **Puzzle**, **Sports**, **Brain** and **Relax** (tap **All** to see everything).

| Game | How it plays |
| --- | --- |
| **Marble Golf** | Pull back anywhere and release to shoot. While the marble rolls, tilt the phone (or hold the curve bar) to bend its path. 6 holes, par 18, with sand, water, boost pads, bumpers and a moving gate. |
| **Rhythm Lockpicker** | Tap anywhere when the needle crosses a glowing pin. Every crack reverses the needle. Each safe adds pins, shrinks them and speeds up the needle. Wrong taps cost 1.5 s. |
| **Color-Chain Pop** | Drag one path through 3+ touching tiles of the same color (diagonals count). Chains of 6+ leave a line-clear tile, 9+ leave a bomb. Reach each stage's goal within 20 moves. |
| **Ink Path** | Draw lines with your finger, then tap **Drop** and guide the marble into the golden cup. You can keep drawing while it falls. Ink is limited: use half or less for 3 stars. 10 levels with spikes, bumpers and no-ink zones. |
| **Trick Shot** | Drag to aim the cannon, turn the pads that have a ring and slide the ones on a rail, then tap **Fire** to bounce the ball into the cup. The dotted line shows the path to the first bounce, and your last shot stays faintly on screen. One shot = 3 stars. 10 levels. |
| **Sky Stack** | Tap to drop the sliding block onto the tower. Whatever hangs over the edge is sliced off. Land it dead-on for a Perfect; three in a row and the block grows back. |
| **Wall Hop** | You climb on your own. Tap to leap to the other wall (tap again mid-air to turn back). Dodge spikes and saws, grab gems for 10 points each. It speeds up as you go. |
| **Echo** | Six crystals light up and sing a sequence. Tap them back in the same order. Each round adds a note. 3 lives, and a life back every 10 rounds. |
| **Brick Bounce** | Slide anywhere to move the paddle, tap to launch. Break bricks in a row for bigger points. Catch capsules: W wide paddle, 3 multi-ball, S slow ball, ♥ extra life. |
| **Mine Field** | Tap to dig, hold to flag (or switch modes below the board). Numbers count the touching mines. Tap a number whose mines are flagged to dig around it. Three board sizes, best time saved for each. |
| **Dirt Rich** | A backyard dirt tycoon. Tap the pile to dig, the table to roll a ball, then rub it shiny to sell it. Every ball is one of 157 dirt types, from Mud Ball up to Secret finds, and may carry one of 30 effects like Shiny, Frozen or Divine. Rarer ones sell for more, and every new find adds a lasting bonus to sales and luck (see them all in the collection). Every 10th ball is a lucky roll, and the lucky worm gives 4× luck. Buy tools and hire moles that keep working while you're away, then move to a new yard for Golden Seeds. Progress saves automatically. |
| **Candy Works** | A candy factory tycoon. Tap **Drop** to make candy, or buy droppers that make it for you. Candy rides the belts through machines that multiply its value (chocolate dip, sprinkler, glazer, gift wrapper) and sells when it reaches the truck. Tap a machine or dropper to upgrade it. Grab the golden gumdrop when it floats by. The factory keeps earning while you're away (up to 2 hours). |
| **Speed Rush** | You gain speed every second. Tap left or right (or swipe) to change lanes. Smash through walls whose number is at or below your speed (green ones you can break, red ones you can't), grab speed pads and trophies, and dodge cones. Smashed walls and trophies earn wins: spend them on upgrades, then rebirth for a permanent speed boost. |
| **Block Fit** | Drag the three pieces onto the 8×8 board. Fill a row or column to clear it; clear several at once or keep clearing turn after turn for a combo. The game ends when none of your pieces fit. Your board is saved if you leave. |
| **Reel In** | Hold to charge your cast, let go to throw. Let the hook sink to the depth you want (deeper water has rarer fish), and tap the moment a fish bites. Then hold to reel and let go when the line gets tight or the fish thrashes. Too tight and the line snaps, too slack and it gets away. Catch as much as you can before sunset. There are 7 fishing spots with 12 fish each: Willow Lake, Coral Reef, Frozen Fjord, Misty Swamp, Open Sea, Lava Lake and Moon Pool. Each new kind of fish you find brings the next spot closer, and the journal keeps every fish you've caught. |
| **Buzzer Beater** | A 60-second basketball shootout. Drag toward the hoop to aim (a longer drag shoots harder) and let go. Baskets are worth 2, or 3 from behind the line, and a clean swish adds 1. Make 3 in a row to catch fire for double points. Once you're scoring well, the hoop starts moving. |
| **Strike Lane** | Ten frames of bowling with real scoring. Drag sideways to line the ball up, then swipe up to bowl: the angle aims it, a faster swipe rolls it harder, and a curved swipe puts hook on the ball. Hit the pocket for strikes. |
| **Math Dash** | A sum flashes up: tap ✓ if it's right or ✗ if it's wrong. Right answers add time, wrong ones cost 3 seconds. Every 5 right answers the sums get harder, from adding up to times tables and dividing. |
| **Hidden Words** | A word search with 16 themes. Eight words hide in a 9×9 grid: across, down, diagonally or backwards. Drag from the first letter to the last to circle one. Finish in under 2 minutes without a hint for 3 stars. |
| **Pair Up** | A memory card game. Flip two cards at a time; matching pictures stay face up. Clear the table in as few moves as you can for 3 stars. 10 levels, from 6 pairs up to 18. Peek shows every card for a moment but costs 3 moves. |

High scores, sound and haptics settings are saved on the device.

## Files

Everything lives in one flat folder, which makes uploading from a phone easy:

```
index.html            page + home-screen meta tags
style.css             all styling
app.js                menu, navigation, shared UI
core.js               sound (Web Audio), haptics, storage, particles
golf.js               Marble Golf
lock.js               Rhythm Lockpicker
pop.js                Color-Chain Pop
ink.js                Ink Path
shot.js               Trick Shot
stack.js              Sky Stack
hop.js                Wall Hop
echo.js               Echo
brick.js              Brick Bounce
mine.js               Mine Field
dirt.js               Dirt Rich
candy.js              Candy Works
speed.js              Speed Rush
blocks.js             Block Fit
fish.js               Reel In
hoop.js               Buzzer Beater
bowl.js               Strike Lane
math.js               Math Dash
words.js              Hidden Words
pairs.js              Pair Up
logo.svg              logo + browser tab icon
apple-touch-icon.png  Home Screen icon (iOS needs a PNG)
```

This is **not** a PWA: there is no manifest and no service worker. Safari's **Add to Home Screen** still gives it its own icon and a full-screen window thanks to the `apple-mobile-web-app-*` tags in `index.html`. The games need an internet connection.

---

## Put it online from your iPhone (GitHub Pages)

### 0. Get the files onto your phone
AirDrop `the-tiny-games.zip` from your Mac to your iPhone. It lands in **Files › Downloads**. Tap it once to unzip it into a `the-tiny-games` folder.

> Use Safari for steps 1–3. The GitHub app can't upload files or change Pages settings.

### 1. Create the repository
1. In Safari, sign in to **github.com**, then go to **github.com/new**.
2. **Repository name:** `tiny-games` (any name works; it becomes part of your URL).
3. Choose **Public**. Free GitHub Pages needs a public repo.
4. Turn on **Add a README file**.
5. Tap **Create repository**.

### 2. Upload the files
1. In the address bar tap **aA › Request Desktop Website**. GitHub's mobile layout hides the upload button.
2. Tap **Add file › Upload files**, then **choose your files**, then **Choose Files**.
3. Open the unzipped `the-tiny-games` folder, tap **Select** (top right), select **all the files**, then tap **Open**.
4. Wait for the files to list, scroll down and tap **Commit changes**.

### 3. Turn on GitHub Pages
1. Open the repo's **Settings** tab, then **Pages** in the left sidebar.
2. Under **Build and deployment › Source**, choose **Deploy from a branch**.
3. Set **Branch** to `main` and the folder to `/ (root)`, then tap **Save**.
4. Wait 1–2 minutes and refresh. The page shows **"Your site is live at `https://YOUR-USERNAME.github.io/tiny-games/`"**. Progress shows in the **Actions** tab.

### 4. Add it to your Home Screen
1. Open your site URL in Safari.
2. Tap **Share › Add to Home Screen**. The name "Tiny Games" is pre-filled. On iOS 26, leave **Open as Web App** on.
3. Tap **Add**. Launch it from the new icon: it opens full-screen, with no Safari bars.

### Updating later
Upload a changed file with the **same name** (it replaces the old one) and commit. GitHub can take a few minutes to publish and caches files for up to 10 minutes. After that, swipe the app closed and reopen it.

---

## Good to know
- **No sound?** The iPhone's silent switch mutes web audio. Also check the Sound toggle in the menu.
- **Haptics:** Android uses the vibration API. Safari on iPhone has no vibration API, so the app uses the iOS 18+ system haptic tick instead. Older iOS versions just stay silent.
- **Tilt:** iOS asks for motion permission when you tap **Play with tilt** or the **Tilt** button (this needs HTTPS, which GitHub Pages provides). If you denied it, close the app fully and try again. The curve bar always works as a fallback.
- **Scores:** a Home Screen app keeps its own storage, separate from Safari, so scores don't carry over between the two.

## Run it locally (optional, on a computer)
ES modules need a web server, not `file://`:

```bash
python3 -m http.server 8642
```

Then open http://localhost:8642.
