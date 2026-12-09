# Auto Service Tenant — demo

A zero-dependency demo of a multi-tenant booking and operations site for auto service businesses. The interface is in Mongolian, with prices in tögrög (₮) and sample data set in Ulaanbaatar.

## Run

```
node server.js
```

Then open http://localhost:4173.

## Demo data

Each browser keeps its own data, so a deployed site starts with sample data the first time someone opens it. Sample bookings are dated around that first visit, so a few days later they are all in the past. To refresh them:
- **Home page:** a yellow "🧪 Демо хувилбар" bar shows the demo logins and three buttons.
- **Dashboard:** if nothing is booked from today on, a prompt offers to add demo data.
- **Тохиргоо → Байгууллага → Демо / туршилтын өгөгдөл:** the same three buttons, with explanations.

The buttons:
- **🧪 Өнөөдрийн демо өгөгдөл нэмэх** adds sample bookings from 3 days ago through the coming days, including today's jobs and bookings waiting for verification, plus two QR requests. Your setup stays as it is.
- **🧹 Захиалгуудыг цэвэрлэх** removes all bookings, requests and stock movements. Branches, services, staff and stock levels stay.
- **↺ Бүгдийг анхны төлөвт** rebuilds the original sample data and keeps you signed in.

## How tenants work

- `#/` is the platform home page (**АвтоЦаг**), split down the middle:
  - **Left, for customers:** each business has its own QR code. Scanning or clicking it opens that business's short request form (`#/s/<business>/q`): phone number first, then car body type (sedan, hatchback, SUV, pickup, minivan, truck), then services, which are optional, then how they want the time set. With "📞 Над руу залгаарай" a request goes only to that business and staff call the customer back. With "🕒 Цагаа өөрөө сонгоно" the customer picks a free time at any of that business's branches and the booking is confirmed straight away. With no services chosen, the slot is a 30-minute inspection. The QR codes point at the address the site is served from, so a phone can only open them once the site is on a reachable address (not `localhost`).
  - **Right, for staff:** a picture card for each business. Clicking one opens that business's sign-in page (`#/login?biz=<business>`), with tabs for owner and mechanic.
- On the dashboard, owners see a "QR-аар ирсэн хүсэлт" list of incoming requests. From there they can call, close a request, or turn it into a booking; the booking form opens with the phone, vehicle size and services already filled in.
- Each business has its own public pages for customers: `#/s/<business>` (home), `#/s/<business>/book` and `#/s/<business>/my`.
- Business owners sign in at `#/login` and only ever see their own business in the console (`#/admin/...`) and on the technician board (`#/tech`). There is no business switcher.
- Demo account: `liquimoly` / `demo123` (Liqui Moly). It is listed on the login page and can be clicked to fill in the form.
- Mechanics sign in at `#/login?as=worker` with their phone number and PIN. The demo PIN is `1234`, and an owner can change a mechanic's PIN on the staff page. A signed-in mechanic only sees their own board (`#/tech`) and can't open the business console.
- Every dropdown uses a styled list (`js/select.js`) instead of the browser's plain one. The real `<select>` stays hidden underneath, so forms and change events work as before.
- This is a browser-only demo, so accounts and the session are kept in localStorage. A real deployment needs server-side authentication with hashed passwords, and each business's data has to be kept apart on the server.

All other data is also stored in the browser's localStorage. To restore the sample data, go to **Business console → Settings → Reset demo data**.

## User guide (`#/guide`)

The **📖 Заавар** page shows a step-by-step roadmap for each role: customer, owner/manager and mechanic. Steps are grouped into phases (e.g. one-time setup → every day → monitoring), and each step has a button that opens the matching page. Below the roadmap, a workflow diagram follows one booking from request to stock deduction and shows who handles each stage. The page can be printed. It is linked from the header, both halves of the home page and the login page.

## What's in it

**Customer side** (`#/s/<business>/book`, `#/s/<business>/my`)
- A 3-step booking flow: vehicle and services → branch and time → details. At the branch-and-time step the customer picks a day, then sees the free times of every branch that can do the job, side by side, with the earliest first. Branches that can't do it are listed with the reason. On phones, each branch shows its first 8 times, with a "+N цаг" button for the rest.
- Branches that can't do the job are shown greyed out with the reason: the service isn't offered there, no single bay has all the equipment, no bay fits the vehicle size, or a needed part is out of stock.
- Times are only offered when a suitably equipped bay is free, inside the branch's timetable and outside its closures.
- Customers can look up and cancel their bookings by phone number.

**Technician board** (`#/tech`)
- A technician picks their name (demo login) and sees the day's assigned jobs: bay, vehicle, customer, notes and the parts to prepare.
- They can start a job and complete it. Completing a job records the parts used and deducts them from stock.
- They can also take unassigned jobs that match their skills.
- Mechanics can **register a new job** for their branch ("＋ Ажил бүртгэх"); it is assigned to them when they are free.
- **🌙 Машин үлдээсэн:** when a customer leaves the car near closing time, the mechanic registers the work for the branch's next opening day. It is booked from opening time and marked "🚗 Машин байранд" on the board, the schedule and the booking.
- **＋ Үйлчилгээ нэмэх** on a running or booked job adds services the customer asks for while there. The job's end time and price grow. If it no longer fits today (the branch closes, the bay is booked next, or the bay lacks the equipment), the extra work can be moved to the next morning instead. If no single bay can do all of it, it is split across bays one after another. When the job's own bay lacks the equipment for an added service, the system first tries to move the whole job (if it hasn't started) to a free bay that can do everything. Otherwise it books the extra service as a separate follow-up job in a capable bay, starting right after the current job. The popup shows this plan before you save. Services can also be removed, which shortens the job and lowers the price.
- **✕ Цуцлах** cancels a job with a reason. Every change is kept in the booking's history.

**Business console** (`#/admin`)
- **Dashboard**: today's jobs, revenue, jobs still needing a technician, each technician's workload today, and stock alerts.
- **Bookings** (`Захиалгууд`) has three tabs:
  - **Баталгаажуулах:** bookings customers made themselves (online or QR) that staff still need to check. Each one has three buttons: **✓ verify**, **🕒 change time** (pick a new day, branch and time from every branch's free slots; the bay and mechanic are re-assigned), and **✕ cancel** (with a reason).
  - **Бүх захиалга:** every booking, with search by name, phone, plate or booking number, and filters for time period, branch and status.
  - **Үйлчлүүлэгчид:** one row per client phone number, showing their cars, visit count, total spent, last visit and next booking.

  Each change is saved in the booking's history with who made it and when. Bookings made by staff are verified automatically, and starting a job also counts as verifying it. Bookings still to check get a dashed outline on the schedule, a number on the sidebar and a banner on the dashboard. Mechanics see the bookings to check at their own branch on their board and can do the same three actions.
- **Staff** (`Ажилтан`): each staff member has a role (technician, service advisor or branch manager), a branch, work days and, for technicians, the services they can do. A skills table shows who can do what.
- **Schedule**: a timeline for each branch, viewed by bay or by technician. Jobs without a technician are flagged. New bookings are auto-assigned to a free technician who has the skills and works that day; managers can reassign from the booking popup. Open a booking to start it, complete it or cancel it. Completing a job lets staff confirm the parts actually used, and those parts are deducted from that branch's stock. Walk-in and phone bookings can be added here.
- **Branches & bays**: each branch has its own details, weekly timetable, closures, offered services and bays. Each bay has its installed equipment (lift, alignment rig, A/C station, EV kit…), the vehicle types it fits and the services it performs. A capability matrix shows which bay can do what.
- **Services**: a company-wide catalog with duration, price, the equipment each service needs and the parts it uses per job, plus a coverage matrix across branches.
- **Inventory** (`Агуулах`): stock is tracked per branch and grouped by **category** (e.g. Моторын тос, Шүүлтүүр, Тоормос). Each item has a brand and a package size, so one category can hold e.g. Pennzoil Platinum 5W-30 · 4л, Mobil 1 0W-40 · 450мл / 4л, and Liqui Moly Top Tec 4200 · 1л / 5л. Use the category chips and the search box to filter; click an item to edit it. The page shows on hand, reserved (parts needed for open bookings), available and reorder level, and staff can receive, count and transfer stock. Every change goes into a movement ledger.
  - **⬇ Excel загвар** downloads an `.xlsx` with every item and its current stock per branch (one column per branch), plus an instructions sheet.
  - **⬆ Excel оруулах** reads `.xlsx` (or `.csv`), matches rows by the "Код" column or by category + brand + name + size, adds new items, and shows a preview before anything changes. You choose whether the numbers **set the opening balance** (recorded as "Эхний үлдэгдэл") or are **added as a receipt**. Rows with errors are listed and skipped; a blank branch cell leaves that branch unchanged.
  - Items also have a **sub-category**: a group of products that can replace each other (e.g. "Моторын тос", "Антифриз", "Тосны шүүлтүүр"). The category is for browsing; the sub-category decides which products are offered as alternatives.
  - Every sample item comes with a drawn illustration (`assets/products/*.svg`). Other brands are shown with their name only, not their logos. Replace any of them with a real photo from the item form.
  - Each item can have an optional **photo** (choose a file or drag it onto the item form). It is shrunk to 320 px and saved with the item, then shown as a thumbnail in the inventory list and on the product choices when finishing a job. If the browser's storage fills up, saving fails with a message asking you to remove some photos.
  - **Finishing a job:** for each part line whose sub-category has more than one product, the mechanic must pick the product they actually used. Every option shows its stock and the amount to use, converted from the service's need (e.g. 4.5 л → Mobil 1 · 4л × 2, or 450мл × 10), plus any leftover. The best choice is marked **⭐ Санал болгох**: enough stock first, then least leftover, then the service's default, then cheapest. The finish button stays disabled until every such line is chosen. A line can also be marked "Ашиглаагүй" (not used).
- **Reports** (`Тайлан`, `#/admin/reports`): a Power BI-style page. Filter by year, by branch, and whether to include the sample history.
  - **Headline figures** for the year to date, each compared with the same months last year: revenue, total costs, net profit and margin, jobs and average ticket, parts and supplies bought, equipment maintenance.
  - **Full-year forecast** for this year: finished months as actually recorded, plus each remaining month taken as last year's same month × this year's growth so far.
  - **3-year and 5-year averages** of revenue, costs and profit over full years, plus average yearly growth (CAGR).
  - **Charts:** monthly revenue this year (forecast months outlined) against last year; revenue, costs and profit by month; yearly revenue over 6 years with the 3- and 5-year average lines; cost breakdown; revenue by service category; a per-branch table; a yearly summary table. Every chart has a legend and hover values, and the tables show every number.
  - **Data sources:** revenue comes from finished bookings, and parts purchases from stock receipts in Агуулах. Salaries, rent, utilities, maintenance and other costs are entered with **＋ Зардал бүртгэх**.
  - **Click any month** in the monthly charts to open it **day by day**:
    - revenue and cost bars for each day, with last year's same days as a line;
    - holidays shaded and marked: 🏮 Цагаан сар, 🎌 public holidays, 🌙 Битүүн, 📌 your own;
    - the month's totals against the same month last year;
    - a plain-language note when a holiday moved, e.g. "Цагаан сар was in March this year and in February last year".

    You can step to the previous or next month and add your own holidays there.
  - **Holidays** built in:
    - fixed dates: Шинэ жил, Mar 8, Jun 1, Наадам (Jul 11–15), Nov 26 and Dec 29;
    - Цагаан сар for 2021–2026 (3 days each, plus Битүүн).

    Other years' Цагаан сар (it moves every year), Чингис хааны өдөр and company days are added with "Баяр нэмэх". A "Баяр, амралтын өдрүүд" row lists the year's holidays; click one to open its month.
  - The sample history is built day by day and reflects holidays: almost no revenue on holidays, a busy week before Цагаан сар, quieter Sundays. So when Цагаан сар moves between February and March, the monthly totals move with it. Costs land on their actual days: rent on the 1st, salaries on the 10th and 25th, utilities on the 15th, parts deliveries on Mondays.
  - **Recurring costs** (`Тогтмол зардал`): enter a monthly cost once, such as rent, salaries, electricity or internet, and it is added to every month automatically from its start date (with an optional end date). Tick "only in a season" for heating: the preset is **October 1 – May 15**, so October to April are charged in full, May counts 15 of 31 days, and June to September is 0. The form previews the next 12 months. In months covered by the sample history, recurring costs are not added a second time.
  - **Sample history:** the previous 5 years are generated example figures. They are clearly marked and can be switched off to see real data only.
  - **⬇ Excel** downloads the yearly and monthly figures.
- **Sidebar:** split into daily work (Хяналтын самбар, Хуваарь, Захиалгууд) and a **Тохиргоо** submenu listed in setup order: Тоног төхөөрөмж → Салбар, бокс → Үйлчилгээ → Ажилтан → Агуулах → Байгууллага.
- **Equipment** (`Тоног төхөөрөмж`): register the equipment types the business has (lifts, alignment rig, tire changer, A/C station…), with an optional note. Each row shows which bays have it and which services need it. Equipment that is still in use can't be deleted. A warning appears if a service needs equipment that no bay has.
- **Settings** (`Байгууллага`): business profile and demo reset.

There is one sample business, *Liqui Moly*, with 3 branches. Its logo is `assets/liqui-moly.png`. The site is still built for several businesses, so more can be added in `js/store.js`.

## Phones and tablets

The whole site works on phones (checked at 375 px wide). On small screens:
- The top menu and the console menu become single rows you can scroll sideways.
- Tables turn into stacked cards, with each value labelled by its column heading. `js/ui.js` adds the labels automatically to any table.
- Popups slide up from the bottom and fill the width.
- Service and product choices drop to one or two columns.

Wide grids such as the schedule timeline and the capability matrices scroll sideways inside their card.

## Files

- `js/store.js`: data model, seed data and logic (availability, capability, stock)
- `js/customer.js`: booking flow and "My bookings"
- `js/admin.js`: business console
- `js/tech.js`: technician board
- `js/app.js`: page shell and router
- `js/qr.js`: QR code generator (no dependencies)
- `js/verify.js`: shared verify / change time / cancel actions
- `js/xlsx.js`: Excel .xlsx writer/reader (no dependencies)
- `js/guide.js`: role-based user guide and booking workflow
- `js/reports.js`: reports page, charts, sample history, cost entries
- `js/select.js`: styled dropdowns
- `css/styles.css`
