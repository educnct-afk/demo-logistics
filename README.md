# Vertical logistics demo

Run `node build.js`, then open `dist/index.html` in Chrome, Edge or Safari. There are no packages to install and the page needs no network.

## Publish it

Push this folder to a Git repository, then import the repository in Vercel and press Deploy. `vercel.json` already tells Vercel to run the build and publish `dist/`, so there are no settings to fill in. Every later push publishes a new version.

`dist/` is not in Git, because it is made from `src/` on every build.

The navigation and HR features follow the HRMS demo. The logistics story follows the documentation pack. The look is its own: neutral greys, black main buttons and one accent, kilometre-stone yellow.

Yellow marks movement or the current step: trucks, the road behind them, the live bar in a chart. Warnings are a darker orange and always carry a word. To change the accent, edit `--mile` in `src/base.css`.

## The home page

Scrolling drives one 3D scene. A forklift loads the last crate in a yard at dusk, the doors close, the headlamps come on, the roof opens to show the load, the truck crosses a city at night and arrives at sunrise. The times, prices, names and distances come from the newest delivered shipment in the demo, so they change after you play the story.

The menu at the top jumps to any part. **Skip to the desks** goes straight to the list of people. If a computer cannot keep up, the scene is drawn with fewer pixels so that it stays smooth. Someone who has asked their device for less motion sees still pictures instead, and a browser without 3D shows the same text without the scene.

## Presenting it (about 15 minutes)

1. On the home page, select **Start the guided story**, or **Watch it run** to let the whole story play by itself.
2. The bar at the bottom always shows the next step. **Take me there** opens the right page as the right person, then you do the step.
3. **Do it for me** does the step on the real page: it opens the form, fills every field and saves. A note beside each step says what is happening and why.
4. For the driver steps, select **Open in a second window** on the driver page and place it beside the office view. Both windows stay in sync.
5. Reset before each presentation: **Reset demo data** is on the sign-in page and in the account menu.

### Do it for me, for each user

Under **My work**, each press does one job and then moves on to a different module. Approving one leave request is enough to show how leave works, so the next press goes to attendance. Similar jobs stay on the list to do by hand, or press **Start again**.

**Show every module** goes through all of them once, then explains the pages that have no job. **Continue as** moves to the next person.

| Control | What it does |
|---|---|
| Pause, Next, Stop | On every note. Space pauses, right arrow moves on, Escape stops |
| Pace | Slow, Normal or Fast. Select it on any note |
| Fill it for me | Fills the open form and leaves saving to you |

### The tour

A tour starts by itself every time someone signs in. It lights up each part of the screen in turn: the pages, branch, search, the main cards, the job list, notifications, the account menu and the bar at the bottom. It moves on by itself. **Next**, **Back** and **Skip tour** are on each note, the arrow keys work too, Escape ends it, and resting the pointer on a note holds it.

**Tour** in the sidebar plays it again. The question mark at the top of each page explains that page only. **Continue as** and **Viewing as** do not start the tour, so it never interrupts a presentation.

| Time | Page | Point to make |
|---|---|---|
| 0:00 | Home page | CRM, logistics, HRMS and a driver app share one record |
| 1:00 | Leads, customers, enquiries | Demand is captured once |
| 2:30 | Quotations, customer link | Accepting QT-2026-0142 creates SHP-2026-00871 |
| 3:30 | Dispatch board | Every blocked driver shows the HRMS reason |
| 5:00 | Driver app | Duty, pickup checks, checkpoints, a delay |
| 7:30 | Proof of delivery | Delivery needs approved evidence |
| 8:30 | Invoices, customer link | A failed and a successful test payment |
| 9:30 | Payroll | Trip time reaches the payslip after approval |
| 11:00 | Careers, recruitment, onboarding | A new driver goes from applicant to the dispatch board |
| 14:00 | Company overview, audit log | One picture and full traceability |

## Good side demonstrations

- **Hire a driver:** apply on the Careers page, then as HR Manager score, hire, onboard and activate. The new driver appears on the dispatch board.
- **Fix a blocked driver:** as HR Manager, open DRV-109 and renew the expired licence. The driver becomes eligible.
- **Leave and attendance:** request leave or fix a day in My space, then approve it as HR Manager.
- **Duplicate protection:** as Tenant Admin, replay `QuoteAccepted` in Integration events. No second shipment appears.
- **Lost signal:** on the driver page, tick **Simulate no network**, do a step, then untick it.
- **UAE:** choose the Dubai branch, or UAE in Payroll, for AED and Gulf time.

## What is simulated

There is no server. Data stays in this browser, so another phone or laptop has its own copy. Any password works, and role permissions are enforced only in the page, which is not real security. Location, customer messages, payments and bank files are simulated. The demo clock jumps forward as the driver travels.

Rates, distances, allowances, overtime, provident fund, tax and leave quotas are samples to confirm with the business. Earlier weeks and payslips are sample history. The logo is a placeholder.

## Changing it

Edit `src/`, then run `npm run build`. `npm run dev` builds and serves it at http://localhost:4178. `npm test` checks the workflow rules.

| File | Holds |
|---|---|
| `src/engine.js` | Data, permissions and workflow rules |
| `src/lib.js` | Shared components and charts |
| `src/pages-ops.js`, `src/pages-hr.js` | Sales, logistics and money pages; HR and admin pages |
| `src/guide.js` | The tour, and every explanation shown during a run |
| `src/homes.js` | The public home page and each user's home page |
| `src/signin.jpg` | The picture on the sign-in page, a still from the 3D scene |
| `src/3d/trip.js` | The home page trip: camera path, time of day, captions |
| `src/3d/truck.js` | The truck, its load and the forklift |
| `src/3d/world.js` | Sky, ground, loading yard, city, trees and traffic |
| `src/3d/film.js` | The lens: focus, contact shade, glow and colour grading |
| `src/3d/tools.js` | Shapes, textures and paint shared by the scene |
| `src/auto.js` | Do it for me: sample answers, each user's job list, the notes and the runner |
| `src/app.js` | Navigation, sign-in, careers, customer link, driver app and dialogs |
| `src/base.css`, `src/app.css` | Colours, type and shared components; the road, consignment note and page layouts |
| `src/vendor/` | three.js 0.188 (MIT licence, only the parts in use), Lucide icons (ISC licence), Geist font (SIL Open Font License) |

The design was reworked with the [unslop](https://github.com/heydamir/unslop) skill by Damir Sokolovsky (@heydamir), licensed CC BY 4.0.
