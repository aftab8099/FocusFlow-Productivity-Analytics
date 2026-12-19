# FocusFlow Phase 1 — Seekho Saath Saath (Hinglish Notes)

Bhai, ye notes isliye hain taaki website sirf bani hui na ho, **samjhi hui** bhi ho.
Har concept FocusFlow ke hi example se samjhaya hai. Interview me yahi lines kaam aayengi.

---

## 1. Component kya hota hai?

Component matlab **website ka ek chhota, dobara use hone wala hissa** — jaise Lego ka block.

FocusFlow me dekho:
- `Sidebar` ek component hai (left wala menu)
- `StatCard` ek component hai — Overview pe 4 cards dikhte hain, lekin code **ek baar** likha,
  4 baar use hua. Yahi component ki taakat hai.
- `GoalRow`, `SessionsTable`, `WeeklyChart` — sab alag components.

Soch aise rakho: poori website = chhote-chhote components jod ke bani hai.
Ek jagah change karo, jahan-jahan wo component use hua hai sab jagah update ho jata hai.

Files: `client/src/components/` ke andar — `layout/`, `dashboard/`, `charts/`, `ui/`.

## 2. Props aur State — sabse important concept

**Props** = bahar se component ko diya gaya data (jaise function ko argument dete ho).
`StatCard` ko hum bolte hain: label = "Current Streak", value = "7 Days" — card wahi dikha deta hai.
Props component khud change nahi karta, parent deta hai.

**State** = component ki apni yaad (memory), jo badal sakti hai.
- Timer chal raha hai ya ruka hai → state (`running`)
- Sidebar khula hai ya band (collapsed) → state
- Dark mode on hai ya light → state
- Goals ki list, naya goal add hua → state

Rule yaad rakho: **State badla → React screen ko khud update kar deta hai.**
Tumhe manually page refresh ya DOM change nahi karna padta. Yahi React ki jaan hai.

## 3. React Router — bina page reload ke pages badalna

Normal website me har page ke liye server se naya page aata hai (reload hota hai).
FocusFlow me **React Router** hai: URL badalta hai (`/timer`, `/goals`, `/analytics`),
lekin page reload nahi hota — sirf beech wala hissa badal jata hai.
Sidebar aur topbar wahi rehte hain. Isi ko **SPA (Single Page Application)** kehte hain.

- Saare routes `client/src/App.jsx` me defined hain.
- Galat URL likho toh "Page not found" wala page aata hai — ye bhi ek route hai (`path="*"`).

## 4. Demo data vs Real database data

Abhi jo numbers dikh rahe hain (4h 25m, 7 din streak, Alex Morgan) — ye **demo data** hai,
`client/src/data/demoData.js` file me haath se likha hua. Koi server nahi, koi database nahi.

Aage ke phase me:
- User login karega (JWT authentication)
- Uske asli study sessions **MongoDB database** me save honge
- Frontend **API** se data mangega, demo file hata di jayegi

Design abhi se aisa rakha hai ki demo data ek hi file me hai — kal API aaye toh
sirf data ka source badlega, poori website dobara nahi banani padegi.
Interview me ye line bolna: *"Demo data ko UI se alag rakha taaki backend judne par
sirf data layer change ho."*

## 5. Theme aur localStorage

Dark mode on karo, page band karke dobara kholo — dark hi milega. Kyun?
Kyunki choice browser ki **localStorage** me save ho jati hai (browser ki chhoti si permanent diary).

- localStorage = browser ke andar data save karna, server ke bina.
- Settings page ki preferences bhi wahi save hoti hain.
- Dhyaan do: ye data sirf **usi browser** me rehta hai. Dusre phone pe login karoge toh
  nahi milega — uske liye database chahiye. Yahi demo aur real ka farak hai.

## 6. Frontend folder vs Backend folder

- `client/` = **Frontend** — jo user ko dikhta hai (React). Phase 1 me sirf yahi bana hai.
- `server/` = **Backend** — jo peeche chalta hai (Node + Express + MongoDB).
  Abhi sirf khaali folder structure ready hai, code aage ke phase me aayega.

Restaurant wali misaal: frontend = dining hall (jo customer dekhta hai),
backend = kitchen (jahan asal kaam hota hai), database = godown (samaan rakha hai).
Dono ko alag rakhna professional tareeka hai — ek badlo, dusra disturb nahi hota.

---

## Interview-ready 5 lines (ratta nahi, samajh ke bolna)

1. "FocusFlow ek MERN productivity platform hai; Phase 1 me maine React frontend banaya —
   reusable components, React Router se SPA navigation, aur Recharts se analytics charts."
2. "UI ko components me toda hai — StatCard, GoalRow, Sidebar — taaki code reuse ho aur
   maintain karna asaan rahe."
3. "State management ke liye React hooks aur Context use kiya — theme aur toast notifications
   poori app me ek jagah se control hote hain."
4. "Demo data ko alag data layer me rakha hai, taaki backend API judne par sirf data source
   badle, UI nahi."
5. "Light/dark theme localStorage me persist hoti hai, aur layout 375px mobile se 1440px
   desktop tak fully responsive hai — collapsible sidebar aur mobile drawer ke saath."

---

## Khud ko check karo (3 sawal)

1. Overview pe 4 stat cards hain — kya maine 4 baar alag code likha, ya ek component 4 baar use hua?
   Aur har card me alag number kaise aaya?
2. Dark mode on karke browser band kar do, dobara kholo toh dark hi kyun milta hai?
   Aur ye setting dusre phone pe kyun nahi milegi?
3. `/goals` se `/timer` jaane par page reload kyun nahi hota? Is technique ko kya kehte hain?

.
.
.
(Thoda socho, phir neeche jawab dekho)

### Jawab

1. Ek hi `StatCard` component 4 baar use hua. Har baar alag **props** diye —
   label, value, icon — isliye har card alag dikhta hai, code ek hi hai.
2. Theme choice **localStorage** me save hoti hai, jo browser band hone par bhi rehti hai.
   Dusre phone pe isliye nahi milegi kyunki localStorage sirf usi browser/device me hota hai —
   har jagah chahiye toh database + login lagega.
3. **React Router** URL badal kar sirf beech ka component badal deta hai, poora page
   server se dobara nahi mangta. Ise **SPA (Single Page Application)** kehte hain.

---

# Phase 2 — Timer Engine aur Session Saving (Hinglish Notes)

Phase 1 me website dikhti thi. Phase 2 me timer **asal me kaam** karta hai —
session complete karo, wo save ho jata hai, page reload karo toh bhi yaad rehta hai.
Iske peeche 4 concepts hain.

## 1. Timestamp-based timer — ghadi dekh ke hisaab, ginti gin ke nahi

Galat tareeka (jo beginners likhte hain): har 1 second me `secondsLeft = secondsLeft - 1`.
Problem? Browser dusri tab me jaane par timer ko slow kar deta hai (battery bachane ke liye).
25 minute ka timer 30 minute me khatm hoga — **drift** ho gaya.

FocusFlow ka tareeka: Start dabate hi hum **khatm hone ka time** note kar lete hain —
`endAt = abhi ka time + 25 minute` (jaise alarm lagana: "6:29 PM par bajega").
Phir har pal screen par sirf ye hisaab hota hai: `remaining = endAt - abhi ka time`.

- Tab band karke 10 minute baad aao → hisaab phir bhi sahi, kyunki ghadi toh chalti rahi.
- Page reload karo → `endAt` localStorage me saved tha, timer wahi se continue.
- Timer khatm hone ke baad page kholo → session ek hi baar save hota hai, dobara reload
  par duplicate nahi banta (har session ki apni unique `id` hai, aur status `completed`
  save ho jata hai).

Pause par hum `remainingMs` (kitna bacha tha) save karte hain; Resume par naya
`endAt = abhi + bacha hua time` ban jata hai. Bas, yahi poora engine hai
(`client/src/hooks/useTimer.js`).

## 2. localStorage vs Database — diary vs godown

**localStorage** = browser ke andar ki chhoti diary. FocusFlow ke sessions aur timer
state abhi yahi save hote hain. Page band karo, kal kholo — data milega.

Lekin diary ki limits hain:
- Sirf **usi browser, usi device** me rehta hai. Phone par login karoge toh sessions nahi milenge.
- Browser ka data clear kiya toh sab gaya.
- Koi login nahi, toh "ye kis user ka data hai" — ye sawal hi nahi uth sakta.

**Database (MongoDB, Phase 6)** = server par rakha godown. Login ke saath har user ka
data alag, har device par same, aur safe. Isliye asli product me database chahiye.

Smart baat ye hai: sessions save karne ka code ek alag file me rakha hai
(`client/src/services/sessionService.js`). Page ko nahi pata data kahan save ho raha hai —
wo bas bolta hai "session save karo", "list do". Phase 6 me sirf us ek file ke andar
localStorage ki jagah API call lagegi, **poori website dobara nahi banegi**.
Isko **service layer / separation of concerns** kehte hain — interview me ye shabd
bolna plus point hai.

## 3. Session record me kya-kya save hota hai?

Har completed session ek chhota sa record hai, jaise register me ek line:

- `subject` — Programming, Mathematics…
- `type` — Pomodoro ya Custom
- `plannedDurationMs` — kitna plan tha (25 min), `actualDurationMs` — asal me kitna padha
- `startedAt`, `endedAt` — kab shuru, kab khatm
- `status` — `completed` ya `skipped`

Rules bhi samajh lo: **Skip** kiya toh record banta hai lekin study time me count
**nahi** hota (aadha kaam pura nahi kehlata). **Reset** par kuch save nahi hota.
**Break** kabhi study session nahi banta. Aur "aaj ka focus time" sirf aaj ke
completed sessions jod kar banta hai — demo wale numbers se alag, saaf-saaf labelled.

## 4. Mode aur Cycle — state machine

Timer hamesha in chaar haalaton me se ek me hota hai: `idle` (ready), `running`,
`paused`, `completed`. Aur mode chaar hain: Pomodoro, Short Break, Long Break, Custom.
Har button dabane par haalat ek nishchit tareeke se badalti hai — Start: idle → running,
Pause: running → paused, time khatm: running → completed, phir break ka offer.
Isi "haalaton aur unke badlaav" wale design ko **state machine** kehte hain.

Cycle bhi yahi hai: 4 focus session pure → Long Break. Neeche wale 4 dots yahi dikhate
hain ki cycle me kahan khade ho.

---

## Phase 2 interview-ready lines

1. "Timer timestamp-based hai — end time store karke remaining calculate karta hu,
   isliye inactive tab me bhi drift nahi hota."
2. "Sessions abhi localStorage me persist hote hain, lekin ek service layer ke peeche,
   taaki Phase 6 me MongoDB API par switch karna sirf ek file ka change ho."
3. "Completion idempotent hai — session id aur persisted status ki wajah se reload par
   duplicate record nahi banta."
4. "Skipped sessions record hote hain lekin stats me count nahi hote; breaks kabhi
   study time nahi bante — data honest rakha hai."

## Khud ko check karo (Phase 2)

1. Timer chal raha hai aur tum dusri tab me 10 minute ke liye chale gaye.
   Wapas aane par time sahi kyun dikhega?
2. Sessions abhi phone par kyun nahi dikhenge, aur Phase 6 me kya badlega?
3. 25 minute ka session 10 minute par Skip kar diya — kya save hoga, aur
   "aaj ka focus time" badhega ya nahi?

.
.
.
(Pehle khud socho, phir jawab dekho)

### Jawab (Phase 2)

1. Kyunki timer ginti nahi gin raha — wo `endAt` (khatm hone ka time) se hisaab
   lagata hai: `remaining = endAt - abhi ka time`. Tab inactive ho ya page reload,
   ghadi ke hisaab se jawab hamesha sahi aata hai.
2. Kyunki data **localStorage** me hai — sirf usi browser ki diary. Phase 6 me
   sessions MongoDB database me login ke saath save honge, toh har device par milenge.
   Code me sirf `sessionService.js` ke andar ka tareeka badlega, page waisa ka waisa.
3. Ek record save hoga `status: skipped` ke saath, actual duration 10 minute.
   Lekin "aaj ka focus time" **nahi** badhega — stats me sirf completed sessions
   count hote hain.

---

# Phase 3 — Goals, Subjects aur Tasks (CRUD + Derived Data)

## 1. CRUD kya hai?

Har app ke peeche chaar basic kaam hote hain, jise **CRUD** kehte hain:

- **C**reate — naya goal/subject/task banana
- **R**ead — list me dikhana
- **U**pdate — edit karna
- **D**elete — hatana (confirm ke saath)

FocusFlow Phase 3 me teeno cheezon (goals, subjects, tasks) par poora CRUD hai.
Interview me CRUD ek shabd me poori kahani bata deta hai.

## 2. Derived data — progress save nahi hota, hisaab lagta hai

Sabse important concept. Goal ka progress hum **store nahi karte**. Har baar
page khulta hai, website sessions ki diary kholti hai aur hisaab lagati hai:

> Maths goal (120 min) ka actual = aaj ke saare completed Maths sessions ka jod
> 25 + 25 + 30 = 80 min → progress 66.67%

Isko **derived data** aur **single source of truth** kehte hain — sach sirf ek
jagah hai (sessions), baaki sab usi se banta hai. Fayda: agar ek session delete
kar do, toh progress apne aap sahi ho jata hai. Agar progress alag se save
karte, toh dono jagah ke number alag-alag ho sakte the — wahi sabse aam bug hai.

Isi liye goal ko haath se "complete" bhi nahi kar sakte — target asal me padhna
padega. Task alag hai, wo checklist hai, use haath se tick kar sakte ho.

## 3. ID vs Name — naam badlo, history nahi toot ti

Subject ka **naam** sirf label hai, asli pehchan uski **id** hai. Goal aur
session me id save hoti hai. "Biology" ko "Life Science" kar do — purane
sessions phir bhi usi subject ke rahenge, kyunki id wahi hai. Subject delete
karne par goals "Other" me chale jate hain, lekin purani session history
kabhi delete nahi hoti.

## 4. Filter, Sort, Search

- **Search** — title me shabd dhundho
- **Filter** — sirf ek subject/priority/status/date wale dikhao
- **Sort** — newest, sabse zyada progress, ya sabse bada target pehle

Teeno kaam data ko badalte nahi, sirf dikhane ka tareeka badalte hain.

## Phase 3 interview-ready lines

1. "Goal progress is derived from completed sessions — a single source of
   truth — so it can never drift from the actual study data."
2. "Subjects use stable IDs, so renaming a subject never breaks goal or
   session history; deletion reassigns goals to Other and preserves sessions."
3. "Goals, subjects and tasks have full CRUD behind a service layer, ready
   to swap localStorage for MongoDB APIs in Phase 6."
4. "Stopwatch time counts only when explicitly saved as a focus session —
   unsaved, skipped and break time never inflate study stats."

## Khud ko check karo (Phase 3)

1. Maths goal 120 minute ka hai, aur aaj 25 + 25 + 30 minute ke sessions
   complete hue. Progress kitna dikhega, aur kyun?
2. Ek completed session delete kar diya — goal ka progress kya hoga?
3. Subject ka naam badal diya — purane sessions ka kya hoga?

.
.
.
(Pehle khud socho, phir jawab dekho)

### Jawab (Phase 3)

1. 80/120 = **66.67%**, kyunki progress sessions ko jod kar banta hai
   (derived data), haath se likha nahi jata.
2. Progress **apne aap kam ho jayega**, kyunki hisaab har baar sessions se
   lagta hai — single source of truth.
3. Kuch nahi tootega — sessions subject ki **id** se jude hain, naam se nahi.
   Naam sirf dikhane ke liye hai.

# Phase 4 — Analytics: Sessions Jod-Jod Kar Chart (Hinglish Notes)

Phase 4 me koi naya data save nahi hota. Jo sessions tumne Phase 2 me
complete kiye aur goals Phase 3 me banaye, unhi ko jod-jod kar charts,
score aur insights bante hain. Isi jodne ko **aggregation** kehte hain.

## 1. Aggregation kya hai?

Ek session = ek record (jaise "Maths, 25 minute, subah 9 baje"). Analytics
page in records ko alag-alag tareeke se jodta hai:

- **Din ke hisaab se jodo** → Study Activity chart (kis din kitna padha)
- **Subject ke hisaab se jodo** → donut chart (Maths kitna, Programming kitna)
- **Ghante ke hisaab se jodo** → "When You're Most Productive"
- **Mahine ke calendar par rang bharo** → heatmap

Data wahi ek hai, bas dekhne ka angle badal jata hai. Isliye calculation
ek hi jagah (`utils/analytics/`) likhi hai aur Overview + Analytics dono
wahi use karte hain — dono page kabhi alag number nahi dikhayenge.

## 2. Average ka denominator wala trap

"Roz average kitna padha?" — iska jawab is par depend karta hai ki neeche
(denominator me) kya rakha:

- Sirf padhe hue din ginoge → average bada dikhega, jhoothi khushi
- **Saare calendar din ginoge** (aaram wale din bhi) → asal sach

FocusFlow dusra wala karta hai: total minutes ÷ range ke saare din (aaj
tak). 7 din me 210 minute padha toh average 30 minute/day — chahe tumne
5 hi din padha ho. Interview me ye bolna dikhata hai ki tum number ko
samajhte ho, sirf dikhate nahi.

## 3. Previous period comparison kyun?

Sirf "is hafte 3 ghante padha" ka koi matlab nahi — pichhle hafte se zyada
ya kam? Isliye har number ke saath previous period (utne hi din, usse
theek pehle) se comparison hai. Aur ek khaas baat: aadha hafta (Mon–Fri)
ko poore pichhle hafte se compare karna galat hoga, isliye weekly
comparison **pichhle hafte ke utne hi dinon** se hota hai. Agar previous
period zero tha toh "+Infinity%" nahi dikhta, "No previous data" dikhta
hai — zero se divide karna hamesha sambhal kar.

## 4. Weighted score ka matlab

Productivity Score 0–100 ek hi cheez se nahi banta, 4 cheezon ka mixture
hai, har ek ka alag **weight** (bhaar):

- Goal completion — 40% (sabse important)
- Consistency (kitne din padha) — 30%
- Session completion (skip kitne kiye) — 20%
- Weekly target — 10%

Jaise exam me har subject ke marks alag weight rakhte hain. Agar kisi
factor ka data hi nahi hai (jaise koi goal due hi nahi tha), toh uska
weight baaki factors me baant diya jata hai aur page par saaf likha aata
hai. Aur 3 se kam sessions hon toh score hi nahi dikhta — "Not enough
data". Kam data par bada number dikhana jhooth hota.

## 5. Insights rule-based hain, AI nahi

"You studied 18% more this week" jaisi lines koi AI nahi likhta. Code me
simple rules hain: *agar* is hafte ka time pichhle hafte se 5% se zyada
badla, *toh* ye line dikhao. Data na ho toh line hi nahi banti. Salah
wale points par "Suggestion" label laga hai, kyunki woh guarantee nahi,
sirf sujhaav hai.

## Phase 4 interview-ready lines

1. "All analytics are derived from the same session records through pure
   calculation utilities, so the dashboard and analytics page can never
   disagree."
2. "Average daily study time divides by calendar days, not active days,
   so rest days honestly lower the average."
3. "Period comparisons use an equal-length previous period, and weekly
   comparison matches the same elapsed days to stay fair mid-week."
4. "The productivity score is a transparent weighted formula; factors
   without data are renormalized and disclosed, and thin data shows
   'Not enough data' instead of a misleading score."

## Khud ko check karo (Phase 4)

1. 7 din me total 210 minute padha, lekin sirf 5 din padha. Average daily
   study time kitna dikhega — 30 ya 42 minute? Kyun?
2. Productivity Score me goal completion ka weight sabse zyada (40%) kyun
   rakha hoga?
3. Ek hi completed session hai. Score kyun nahi dikhega?

.
.
.
(Pehle khud socho, phir jawab dekho)

### Jawab (Phase 4)

1. **30 minute** (210 ÷ 7 calendar din). Aaram wale 2 din bhi denominator
   me hain, isliye average sach dikhata hai. 42 wala hisaab sirf padhe
   hue din gin kar jhoothi khushi deta.
2. Kyunki asal maksad target poora karna hai — sirf baithna (consistency)
   ya session khatm karna uske baad aata hai. Weight wahi cheez ko zyada
   milta hai jo sabse zyada matter karti hai.
3. Kyunki 3 se kam sessions par score bharosemand nahi hota. Ek achhe din
   se 90/100 dikhana galat hoga — isliye "Not enough data" dikhta hai.

---

# Phase 5 — Reports: Snapshot, PDF aur Print (Hinglish Notes)

## 1. Report ek snapshot hai, live page se alag

Reports page live hai — naya session complete karoge toh number turant
badal jayega. Lekin PDF ek **snapshot** hai: jis pal banaya, usi pal ke
numbers usme band ho gaye. Kal aur padhoge toh purani PDF nahi badlegi,
nayi banani padegi. Photo aur live camera ka farak samajh lo — PDF photo
hai, website camera.

## 2. PDF browser me banta hai, server par nahi

Download Report dabate hi tumhara browser khud PDF banata hai (jsPDF
library se). Koi server nahi, koi upload nahi — data tumhare computer se
bahar gaya hi nahi. Chart bhi screenshot nahi hai; website numbers se
dobara bars aur lines draw karti hai, isliye dark mode me bhi PDF saaf
safed aur professional aata hai. Aur ye library sirf tab load hoti hai
jab PDF chahiye — website ki speed par bojh nahi padta. Isko
**lazy loading** kehte hain.

## 3. Report history me jaankari hai, file nahi

History me sirf ye save hai: kab banaya, kis period ka tha, us samay
numbers kya the. **PDF file save nahi hai.** Regenerate dabane par
website aaj ke data se nayi PDF banati hai — agar beech me aur padhai
hui hai toh nayi PDF ke numbers purane snapshot se alag ho sakte hain.
Ye baat UI me saaf likhi hai, taaki koi galatfehmi na ho.

## 4. Print CSS kya karta hai?

Print dabane par website apna menu, sidebar aur buttons chhupa deti hai
aur sirf report dikhati hai — kagaz par menu ka kya kaam? Ye alag
**print stylesheet** se hota hai: screen ke liye alag design, print ke
liye alag. Dark mode me bhi print halke rang me aata hai taaki syahi
bache aur padhna aasan ho.

## Phase 5 interview-ready lines

- "Reports are computed by the same analytics engine as the live
  dashboard, so the PDF can never disagree with the app."
- "PDF generation is client-side with jsPDF, lazy-loaded via dynamic
  import to keep the main bundle small."
- "Report history stores metadata snapshots only, not files;
  regeneration rebuilds from current data."
- "A dedicated print stylesheet hides app chrome and preserves charts
  and tables with sensible page breaks."

## Khud ko check karo (Phase 5)

1. Aaj PDF banaya, kal 2 ghante aur padha. Purani PDF me kal ki padhai
   dikhegi ya nahi? Kyun?
2. Report history se Regenerate karne par numbers badal sakte hain.
   Aisa kyun?
3. PDF banane ke liye data server par bhejna padta hai kya?

.
.
.
(Pehle khud socho, phir jawab dekho)

### Jawab (Phase 5)

1. **Nahi dikhegi.** PDF snapshot hai — banne ke pal ke numbers band ho
   gaye. Nayi padhai ke liye nayi PDF banani padegi.
2. Kyunki history me sirf jaankari (details) save hai, file nahi.
   Regenerate aaj ke data se nayi file banata hai, isliye beech ki
   padhai jud jati hai.
3. **Nahi.** PDF tumhare browser me hi banta hai (jsPDF). Data computer
   se bahar gaya hi nahi.

---

## Phase 6 — Backend, Database aur Login (MERN pura hua)

### Waiter wali kahani, ab asal FocusFlow me

Lesson 1 me humne seekha tha: frontend = table par baitha customer,
API = waiter, backend = kitchen, database = godown. Phase 6 me ye
chaaron asal me jud gaye:

- **Frontend** (React) — jo screen par dikhta hai: timer, goals, charts.
- **API** (Axios se bheje gaye requests) — waiter jo order le jata hai:
  "ye session save kar do", "mere goals le aao".
- **Backend** (Node + Express) — kitchen jo rules check karta hai:
  password sahi hai? ye goal tumhara hi hai na?
- **Database** (MongoDB) — godown jahan sab hamesha ke liye save hai.
  Isi liye dusre phone par login karne se bhi tumhara data milta hai.

Guest mode me waiter/kitchen/godown hai hi nahi — khana ghar par
(browser ke localStorage me) banta hai. Isliye guest data sirf usi
browser me rehta hai.

### Password asli wala save nahi hota — hash hota hai

Jab tum password likhte ho, website use **bcrypt** se ek ajeeb si
lambi string (hash) me badal kar save karti hai. Hash se asli password
wapas nahi nikala ja sakta. Login par tumhara likha password dobara
hash karke milaya jata hai — match matlab sahi password. Isi liye
database chori ho jaye tab bhi password nahi milta. Aur API kabhi
hash wapas bhejti hi nahi.

### JWT cookie = cinema ka wrist-band

Login ke baad server ek **JWT token** bana kar browser ki HttpOnly
cookie me rakh deta hai — jaise cinema me haath par band bandh dete
hain. Phir har request ke saath band apne aap chala jata hai, server
dekh kar pehchan leta hai "ye Aftab hai". HttpOnly matlab JavaScript
use padh nahi sakta, isliye chori mushkil hai. Logout = band kaat diya.

### Dusre ka data kyun nahi dikhta (user isolation)

Har record (session, goal, task) par malik ki id lagi hoti hai.
Server malik ki pehchan hamesha token se leta hai, frontend ke bheje
hue number se kabhi nahi. Agar tum dusre user ke goal ki id maang bhi
lo, server "not found" bolega — kyunki woh tumhara hai hi nahi.
Humne ye test karke bhi dekha: User B ko User A ka kuch nahi mila.

### Migration = purana saaman naye ghar me

Guest mode ka data browser me tha. Account banane par website poochti
hai: "purana saaman naye ghar (database) me le chalein?" Import ke
baad bhi purana copy browser me backup ki tarah rehta hai, aur dobara
import karne se duplicate nahi banta — har record ki apni pehchan
(client id) hai, server pehle se maujood record ko chhod deta hai.

### Interview lines (Phase 6)

1. "I built a MERN backend with JWT authentication using HttpOnly
   cookies and bcrypt password hashing."
2. "Every record is owned by a user, and ownership is derived from the
   JWT on the server — never trusted from the client."
3. "The frontend has a dual-mode data layer: guest mode uses
   localStorage, account mode uses the API, with the same UI."
4. "Guest data migration is idempotent by client id, so re-importing
   never creates duplicates."

### Check questions (Phase 6)

1. Database me tumhara asli password save hota hai ya kuch aur?
2. Login ke baad server har request par tumhe kaise pehchanta hai?
3. Dusra user tumhare goal ki id jaan le toh kya use woh goal mil jayega?

(Pehle khud socho, phir jawab dekho)

### Jawab (Phase 6)

1. **Kuch aur — hash.** Asli password kabhi save nahi hota; bcrypt
   hash se password wapas bhi nahi nikala ja sakta.
2. **JWT cookie se.** Login par mila token har request ke saath
   apne aap jata hai; server use verify karke pehchanta hai.
3. **Nahi.** Server malik token se check karta hai; dusre ka record
   maangne par "not found" milta hai.


## Phase 7 — Streak, XP, Achievements aur Reminders (Hinglish Notes)

### 1. Gamification kya hai?

Gamification matlab padhai ko game jaisa feel dena — streak (roz padhne ki
chain), XP points, levels aur badges. Iska kaam padhai karwana nahi hai,
padhai ki **aadat** banaye rakhna hai. FocusFlow me XP sirf asal activity se
milta hai: session complete = 10 XP, daily goal pura = 25 XP, 3-day streak =
30 XP, 7-day streak = 75 XP, perfect week = 50 XP. Level XP se banta hai:
Level 1 Beginner (0), 2 Learner (100), 3 Focus Explorer (250), 4 Productivity
Builder (500), 5 Focus Master (1000), 6 Productivity Champion (2000).

### 2. XP ledger = diary, duplicate rokna (idempotency dobara)

XP ek diary (ledger) me likha jata hai. Har entry ki ek unique chaabi
(reward key) hoti hai, jaise `session:<id>`. Page refresh ho, sync dobara
chale, ya guest data account me migrate ho — diary me woh chaabi pehle se hai
toh XP dobara nahi milta. Isi ko **idempotency** kehte hain: ek hi kaam
kitni baar bhi chalao, result ek hi baar ka. Phase 6 me migration me bhi
yahi trick thi (`clientId`). Ek baat aur: session delete karne par XP wapas
nahi liya jata — diary me likha reward history hai, current balance ka
recalculation nahi.

### 3. Streak ka timezone wala hisaab

"Ek din" ka matlab jagah par depend karta hai. Raat 12:30 baje India me
padhai ki, toh UTC me woh pichhle din ki shaam hai. Isliye session ko user ke
timezone (default Asia/Kolkata) ke hisaab se din me rakha jata hai — session
ke **end time** wale din me. Active day = us din kam se kam ek completed
focus session; break ya skip kiya session nahi ginna. Aaj abhi padhai nahi
hui toh streak tooti nahi maani jaati — kal tak ki chain dikhti hai, kyunki
din abhi khatam nahi hua.

### 4. Notification permission kyun maangni padti hai?

Browser bina puche kisi website ko popup notification nahi bhejhne deta —
warna har site spam bhejti. Isliye FocusFlow permission tabhi maangta hai jab
tum khud settings me browser notifications ON karo. Permission mana kar do
toh bhi app ke andar notification (bell wala) hamesha kaam karta hai.
Sach ye bhi hai: reminder tabhi fire hota hai jab FocusFlow browser me khula
ho. Browser band hone par notification bhejne ke liye push server chahiye,
jo is phase me nahi banaya — UI me ye saaf likha bhi hai.

### Interview lines (Phase 7)

1. "XP is stored in an append-only ledger with unique reward keys, so
   re-syncing or migrating data can never double-award points — the
   operation is idempotent."
2. "Rewards are always recalculated server-side from verified sessions and
   goals; the frontend never sends XP values, so points cannot be forged."
3. "Streaks are computed in the user's IANA timezone using session end
   times, so a session after midnight counts for the correct local day."
4. "Reminders fire while the app is open with an in-app fallback; browser
   notification permission is requested only on explicit user action, and
   there is deliberately no leaderboard because study data is private."

### Check questions (Phase 7)

1. Session complete karke 10 XP mila. Page refresh hua aur sync dobara
   chala — XP dobara milega ya nahi, kyun?
2. Raat 12:30 AM IST par session khatam hua. Streak me woh kis din gina
   jayega — aaj ya kal?
3. Browser notification permission mana kar di. Kya reminder bilkul kaam
   karna band kar dega?

### Jawab (Phase 7)

1. Nahi milega. Ledger me `session:<id>` chaabi pehle se maujood hai,
   isliye dobara sync usi entry ko skip kar deta hai (idempotency).
2. Aaj (naye din) me, kyunki din user ke timezone Asia/Kolkata se tay hota
   hai, UTC se nahi.
3. Nahi. Browser popup nahi aayega, lekin app ke andar bell notification
   aur toast hamesha kaam karega — bas FocusFlow khula hona chahiye.

---

## Phase 8 — Deployment (live karna)

### Deployment kya hai? Ghar kiraya wali misaal

Ab tak FocusFlow tumhare (mere) computer par chalta tha — jaise ghar par
khana banana, sirf ghar wale kha sakte hain. **Deployment** matlab website ko
internet par ek aisi jagah rakhna jahan duniya bhar se koi bhi link khol kar
use kar sake — jaise dukaan kholna bazaar me.

Teen hisse, teen alag jagah, kyunki teeno ka kaam alag hai:

1. **Frontend (Vercel)** — dukaan ka showroom. Jo screen par dikhta hai.
   Vercel static files duniya bhar ke servers se tez bhejta hai.
2. **Backend (Render)** — dukaan ka kitchen/counter. Rules check karta hai,
   login, XP, data ki hifazat. Ye ek chalta hua program hai, sirf files nahi.
3. **Database (MongoDB Atlas)** — godown. Data yahan safe rehta hai, chahe
   backend restart ho jaye.

### Environment variables secret kyun hote hain?

`MONGODB_URI` aur `JWT_SECRET` dukaan ki chaabi jaise hain. Code GitHub par
public hai — chaabi code me likhi toh koi bhi godown khol lega. Isliye
secrets code me nahi, server ki settings (environment variables) me rehte
hain. Code sirf bolta hai "chaabi wahan se le lo" (`process.env.MONGODB_URI`).

### CORS aur cookie — doosri dukaan se baat

Frontend `focusflow-....vercel.app` par hai, backend `....onrender.com` par —
browser ke liye ye do alag websites hain. Browser suraksha ke liye ek site ko
doosri site ka data padhne se rokta hai. **CORS** backend ki taraf se di gayi
ijazat hai: "sirf meri frontend wali site ko data do." Login cookie ke liye
`Secure` (sirf HTTPS) + `SameSite=None` (cross-site chalegi) lagana padta hai,
warna login refresh par gayab ho jata hai.

### Cold start — soya hua dukaan-daar

Render ka free plan backend ko kuch der khaali rehne par sula deta hai. Pehla
visitor aaye toh jagane me ~50 second lag sakte hain. Ye bug nahi, free plan
ki shart hai — interview me imaandari se bolna hai.

### Interview lines (Phase 8)

1. "The frontend is deployed on Vercel, the Express API on Render, and
   MongoDB Atlas hosts the database; each tier scales and restarts
   independently."
2. "Secrets live only in environment variables on the platforms, never in
   the repository — the repo is secret-scanned and .env files are gitignored."
3. "Cross-site auth uses an HttpOnly Secure SameSite=None cookie with a
   strict CORS allowlist containing only the production frontend origin."
4. "Routes are lazy-loaded with code splitting, so the initial bundle stays
   small and heavy libraries like charts and PDF generation load on demand."

### Check questions (Phase 8)

1. Frontend, backend aur database teen alag jagah kyun rakhe?
2. `JWT_SECRET` code me likh kar GitHub par push kar diya toh kya hoga?
3. Website pehli baar kholne par login slow kyun ho sakta hai (Render free)?

### Jawab (Phase 8)

1. Teeno ka kaam alag hai: frontend static files (Vercel tez bhejta hai),
   backend chalta hua program (Render), database data ka godown (Atlas).
   Ek restart ho toh baaki chalte rehte hain.
2. Koi bhi woh secret padh kar nakli login pass (JWT) bana sakta hai aur
   kisi ke bhi account me ghus sakta hai. Isliye secret sirf environment
   variable me rehta hai, code me kabhi nahi.
3. Cold start: free plan par backend so jata hai, pehli request par jagane
   me ~50 second lag sakte hain. Uske baad normal speed.
