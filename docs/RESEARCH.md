# Research: What the world's stickiest health trackers get right (and wrong)

**Research cut-off:** 30 December 2026  
**Market studied:** South Africa (Google Play `gl=ZA`, `hl=en`)  
**Author:** Kiff product team

> This document was written **before any product code**. It records what we inspected, how we inspected it, what we learned, and which decisions those lessons forced.

---

## 1. Method and evidence

We combined three kinds of evidence so that marketing copy was never mistaken for product reality.

1. **REA (Reverse Engineering Anything) controlled browser capture.**
   A multi-page `capture_browser_scenario` session visited ten live storefronts in one Chromium session and retained accessibility trees, URLs and step-level Evidence for each:
   - Google Play (South Africa): MyFitnessPal, Cronometer, Lose It!, FatSecret, Samsung Health, Flo, MacroFactor, WaterMinder and BP Log.
   - Apple App Store (US): Really Good Macros (the page redirected there from `rlygd.app/macros`).

   **Parent Evidence:** `ev_985a27781c7f482b67966bed9cdd60351231f4337954c45d03ed2b9ff9595aee`  
   **Key page-level Evidence IDs:**

   | Storefront | REA Evidence ID |
   |---|---|
   | MyFitnessPal (Play, ZA) | `ev_12c2015e8aef8c08b7caa9304711d43b574c99b87429ccd3960953dbf57af3e9` |
   | Cronometer (Play, ZA) | `ev_83edc908a189f762baf33b8b6dc8f8f78a05195d3811ad2da3458fc90cc8d1c6` |
   | Lose It! (Play, ZA) | `ev_0512e0e49d6a601f5ba0c3e3515ef1becbe04cc93d2c5e20317ceb44de7e8b05` |
   | FatSecret (Play, ZA) | `ev_1ed6026354ae5f5566d04f625f07e529b88caffd1936b53881eabaaa77a3f61f` |
   | Samsung Health (Play, ZA) | `ev_9fec96eef61018754aaafb945ae6b8b1e8e6f29857688cb5c343d7ab93b2efb3` |
   | Flo (Play, ZA) | `ev_0ab1e404c57c0e305121a7fd3f811cd4c4dfd07ddf84cb928f668f831a911156` |
   | MacroFactor (Play, ZA) | `ev_b3eac3fe73282c78216eeecb1ec0b71bbfaf5a2262a6148b78a097f034d07046` |
   | WaterMinder (Play, ZA) | `ev_c68267ca8a8afab5c8421dead50f3fd8516bb66cb97fe4bcd5f1d6ad074cc761` |
   | BP Log (Play, ZA) | `ev_8d98963b62a2ddaff8f1a5b795b7540dc9be78f68a0449e7630cc8cdfd0ce3b3` |
   | Really Good Macros (App Store) | `ev_b2b0ef9491f3894ec603744bc5dc7261660da3f5c27d632adbecea16bfb7c21e` |

2. **Store metadata and public reviews.**
   Play Store listings for the same nine Android apps plus Yazio were parsed for rating, rating count, install count, in-app-purchase/ad flags, release notes and full descriptions. We then read the 80 most recent English-language South African reviews for each app and inspected the first three current screenshots per app (27 screenshots total) as a contact sheet.

3. **Primary inspiration material.**
   - Harris Heller's video **“I'm Tired Of Paying For MyFitnessPal, So I Built My Own”** (Senpai, published 29 Dec 2026, 9:12). We read the complete auto-generated transcript and chapter list.
   - App Store descriptions, version notes and launch screenshots for **Really Good Macros**, **Really Good Water** and **Really Good Scale**, retrieved from the developer's redirect pages (`rlygd.app/macros`, `/water`, `/scale`).

**Honest scope limits.** REA observed public storefronts, not authenticated in-app runtime. We did not bypass logins or inspect the companies' private servers. Core-flow and technical notes below therefore combine store screenshots/copy, public documentation, review evidence and our own product/engineering inference; they are labelled as observations or inferences where it matters. Review samples are the newest 80 per app, not statistically representative. Store ratings move daily.

---

## 2. Why these apps, and the numbers behind them

| App | Category | Play rating | Ratings | Installs | Store monetisation signal |
|---|---|---:|---:|---:|---|
| MyFitnessPal | Calories / macros | 4.63 | 2.92M | 100M+ | Contains ads · In-app purchases |
| Cronometer | Calories / micronutrients | 4.78 | 61.3K | 5M+ | Contains ads · In-app purchases |
| Lose It! | Calories / weight | 4.58 | 186K | 10M+ | Contains ads · In-app purchases |
| FatSecret | Calories / weight | 4.76 | 549K | 50M+ | In-app purchases |
| Samsung Health | Platform / activity / BP | 3.71 | 1.59M | 1B+ | No Play IAP flag; some content subscription |
| Flo | Cycle / symptom UX benchmark | 4.83 | 5.26M | 100M+ | In-app purchases |
| MacroFactor | Macro coaching | 4.76 | 18.7K | 1M+ | In-app purchases; no free tier after trial |
| WaterMinder | Hydration | 4.39 | 12.5K | 1M+ | Contains ads · In-app purchases |
| BP Log | Blood pressure | not shown | — | 10K+ | In-app purchases |
| Yazio | Calories / habits | 4.72 | 300K+ (store copy) | 50M+ | In-app purchases |
| Really Good Macros / Water / Scale | Inspiration suite | 5.0 | 1–3 each | new | Free launch; lifetime access; no subscriptions |

The spread matters: **retention is not the same as a high score**. MyFitnessPal has enormous reach but its recent reviews are angry about paywalls and instability; Samsung Health has a billion installs but a 3.71 rating; MacroFactor is loved by detail-oriented users and resented for its mandatory subscription. The gap between “installed” and “still enjoyed months later” is where a local-first, free-core product can win.

---

## 3. App-by-app findings

### 3.1 MyFitnessPal

**Observed.** The ZA listing leads with “The #1 Food & Nutrition Tracking App”, barcode scanning, a 280M+ community and a 20.5M+ food database. Screenshots show a bright blue brand field, a calorie ring, macro bars and barcode scanning. The listing explicitly places barcode scan, meal scan, voice logging, custom macros and ad-free logging under **Premium**. Recent ZA reviews include: “has been locking more and more feature away behind a paywall”; “Advertised as free but suddenly … forcing me to upgrade”; “Lately I've noticed the app is working slow … it'll be added 3 or 4 times”; and “I absolutely love it … the past few months every time I try to access my recipes … it crashes.”

**Core user flows (from screenshots, store copy, reviews).**
- Sign up → set goal (lose/maintain/gain) → activity level → calorie/macro targets → daily diary.
- Today dashboard → meal (breakfast/lunch/dinner/snack) → search or scan → choose serving → log → ring and macro bars update.
- Exercise logging adds calories back to the budget; weight and water are secondary tabs.
- Progress reports and friends/community; recipe and meal saving.

**How it works technically (public signals + inference).** Large central food database with user-submitted and verified entries; barcode lookup; recipe builder; wearable and Health Connect integrations; cloud account required for sync; ads and subscription entitlement gating; AI meal/voice logging in premium tiers. Offline logging is not a headline capability and reviews complain about sync/lag, so we infer it is network-dependent for search and heavy operations.

**Retention engine.** Largest searchable database, brand familiarity, streak/“complete diary” ritual, community, recipe library, wearable integrations. The diary becomes a habit and switching costs are high.

**Friction and weakness.** The free tier has been progressively squeezed; barcode scanning — the single fastest logging action — is paywalled. Users report popups interrupting edits, duplicate entries, crashes on personal recipes and UI churn. The tone is goal-policing (“budget”, red overages) and ads make the free experience feel punitive. For South Africans, local brands and street foods are inconsistently covered and the app is US-centric.

**Patterns to adapt.** Calorie ring + macro bars; meal-grouped diary; recipe/meal reuse; “finish the day” satisfaction; barcode as a first-class action.  
**Patterns to avoid.** Putting barcode behind a paywall, interstitials that block logging, moralising overages, feature bloat and redesigns that break learned flows.

---

### 3.2 Cronometer

**Observed.** ZA listing: 4.78★, 61.3K ratings, 5M+ installs, ads and IAP. The description promises a curated database of 1.1M+ verified foods, 95+ nutrients/compounds, barcode scanning **for free**, AI photo/voice logging (Gold), fasting tracker, recipes, wearable imports and “Crono Coach”. Screenshots show a dark, information-dense diary with target bars and a nutrition report. Reviews: “the nutrient section is so good”; “this is the only calorie tracking app I've ever kept on my phone”; but also “the app is awful with intrusive ads that won't let you type a single word”; “a lot of foods are not in the app”; “forced to select food from their database … instead of simply adding calories”; “Sometimes I find these apps incredibly triggering and se[arch]…”.

**Core user flows.** Onboarding asks detailed body/goal data → targets for energy and many nutrients → diary by meal → search/scan → serving in grams or household measures → daily nutrient report → trends/export (Gold). Fasting timer and biometric imports layer on top.

**Technical notes.** Curated, staff-reviewed food records with lab-analyzed entries; nutrient-level schema (not just four macros); free barcode scanner; Gold gates AI logging, recipe importer, custom charts, fasting, ad removal. Explicit multi-device account sync. The UI is a “power tool”: tables, targets, percentages.

**Retention.** Trust in accuracy, micronutrient depth, dietitian recommendation, data completeness, long-term users who have built years of data.

**Friction.** Ad intrusiveness on free; database gaps outside North America; search quality; too much data for casual users; rigidity (no simple quick-calorie entry); Gold upsell creep; onboarding can feel clinical.

**Patterns to adapt.** Free barcode scanning; optional “more nutrients” rather than all at once; curated local foods flagged as verified versus user-created; separation of core four macros from advanced detail.  
**Patterns to avoid.** Ad interruptions during text entry; dense tables on small screens; making a simple calorie log hard.

---

### 3.3 Lose It!

**Observed.** 4.58★, 186K ratings, 10M+ installs, ads + IAP. Orange brand, screenshots show goal setup, a clear weight trend card (“−20.1 lbs since …”, 10-day low, weekly rate), photo meal logging and a feedback card. Store copy describes a personalised calorie budget, weight plan, 56M+ food items, community groups, GLP-1 medication tracking, AI voice/photo logging (Premium), barcode scanner and macro goals (Premium). Reviews: “much more aggressive about premium … should be a one time purchase”; “ads with free version are relentless”; “it fails immensely at syncing data from the phone to their servers”; “as a type 1 diabetic … a quick scan of a barcode and all the info needed … just wish it was free”.

**Core flows.** Goal interview → calorie budget and projected date → log food by meal/scan/photo → log weight → weekly progress screen → community challenges. Weight trend with low/high stats is shown prominently.

**Technical notes.** Very large food/recipe database; barcode and AI logging gated to Premium; wearable/scale integrations; cloud sync (with reported failures); ads in free tier. The “Labs” feature forced on paying users drew backlash.

**Retention.** Clear weight outcome framing, weekly rate-of-loss feedback, community and streaks, photo logging convenience, brand warmth and colour.

**Friction.** Aggressive premium popups; barcode/paywall; sync failures; ads that block navigation; forced new features. Weight-loss-first framing can feel exclusionary to maintenance or non-weight-loss users.

**Patterns to adapt.** Weight trend card with “latest / change / weekly rate”; friendly colour; goal projection.  
**Patterns to avoid.** Weight-shaming or outcome-only framing; ads; server sync that silently loses data; paywalling barcode.

---

### 3.4 FatSecret

**Observed.** 4.76★, 549K ratings, 50M+ installs, IAP. Green brand; store copy positions it as “free” with a huge food database, barcode scanner, image recognition, exercise diary, weight tracker, journal, communities and professional sharing via FatSecret Professional. Premium adds meal plans, advanced meal planning, extra meal headings and **water tracking**. Screenshots show a clean diary card with macro circles and a community feed. Reviews: “easy to add new foods … I've lost 5kg so far”; but “annoying in-app notifications asking how's my weight loss progress … I close them, they reappear”; “database and search … very frustrating … my food is nowhere to be found”; “the majority of foods, even scanning, are so inaccurate”; “Cool for tracking individual products, but not for meals … headache to add a whole meal as a recipe”.

**Core flows.** Account creation (Facebook/Google/email) → diary → search/scan → log → weight/exercise → reports/goals → community/journal. Professional sharing is a differentiator for clinic contexts.

**Technical notes.** Crowd-sourced global database plus branded entries; scanner; barcode/nutrition image recognition; cloud sync; professional web dashboard; integrations with Google Fit, Samsung Health and Fitbit. Water being premium is an important signal: a basic health metric should not be paywalled.

**Retention.** Strong free feature set, community, professional loop, reports, reminders.

**Friction.** Search relevance and duplicate/inaccurate entries; recipe editing; notification nagging; data-entry speed; premium creep into phone reminders/water.

**Patterns to adapt.** Free barcode/image logging; clinic sharing/export as a real workflow; simple diary cards.  
**Patterns to avoid.** Nagging notifications, messy duplicate food entries, paywalling hydration.

---

### 3.5 Samsung Health

**Observed.** 1B+ installs, 3.71★ from 1.59M ratings. Store copy: activity, sleep, heart rate, stress, SpO2, meals/snacks, Mindfulness, Together challenges, cycle tracking via Natural Cycles; some content requires an optional subscription. Screenshots show multi-colour “energy score” rings, activity cards, sleep score graph, heart-shaped ring and a penguin sleep-coaching mascot. Recent reviews are scathing about the late-2026 redesign (“CONVOLUTED, VISUALLY HOSTILE … I CANT FIND ANYTHING”), accuracy/sync issues, non-Samsung phone problems, data export gaps to Health Connect, and anxiety from out-of-range flags.

**Core flows.** Device/account setup → permission grants → dashboard cards (steps, activity, sleep, heart) → add/track workouts → check scores → Together challenges. Blood-pressure and glucose features depend on compatible devices and region.

**Technical notes.** Deep Galaxy Watch/Buds sensor integration, Samsung account cloud, Knox security, Health Connect bridges (partial), on-device scoring. Best-in-class passive data capture; weakest at manual food logging and export portability.

**Retention.** Automatic capture (no manual logging), hardware lock-in, scores and coaching, family challenges, pretty rings.

**Friction.** Overwhelming multi-feature surface; opaque scores; updates that move things; hardware/region limitations; weak manual food DB; poor data portability. Its 3.71 rating is a warning: distribution is not affection.

**Patterns to adapt.** At-a-glance dashboard cards; colour-coded scores; a tiny mascot that gives personality (without guilt); automatic/quick logging.  
**Patterns to avoid.** Feature sprawl, changing layouts for novelty, judgemental “out of range” alerts, platform lock-in.

---

### 3.6 Flo (UX pattern benchmark)

**Observed.** 4.83★, 5.26M ratings, 100M+ installs, IAP. The listing leads with 570M+ downloads, 70+ trackable symptoms/moods, a “Well-Being Battery” (Flori), cycle/ovulation/pregnancy/perimenopause modes, doctor-shareable summaries and **Anonymous Mode** (use without name/email/personal identifiers). ISO/privacy award claims are prominent. Screenshots: pastel oversized category cards (Period, Ovulation, Pregnancy, Perimenopause, Symptoms), giant day-count typography, soft illustrated blobs, a single pink primary button. Reviews praise prediction accuracy and emotional support; critics cite sexual-content volume, doomscroll-y “Secret Chats”, insensitive post-loss content, and partner notifications turning into subscription prompts.

**Core flows.** Onboarding conversation (goal: track cycle / conceive / pregnant / perimenopause) → log period and symptoms → daily insights → calendar/predictions → share summary with doctor. Content and community layer keep people opening the app beyond logging.

**Technical notes.** Account optional via Anonymous Mode; cloud sync when account used; ML cycle predictions; large content library; community; strict privacy/security posture (certifications); premium gates insights, pregnancy depth, symptom checker, partner features.

**Retention.** Identity-level habit, daily insight card, prediction accuracy, emotional resonance, category-led navigation, symptom tracking that feels like self-care rather than data entry.

**Friction.** Premium upsell in sensitive moments; content overwhelm; partner paywall; insensitivity around loss; too much social feed.

**Patterns to adapt.** Big friendly category cards; daily single insight; shareable clinic summary; **anonymous/guest mode** and privacy as a feature; mode-specific framing.  
**Patterns to avoid.** Paywalling emotional support; social feeds that distract; content that assumes a life stage.

---

### 3.7 MacroFactor

**Observed.** 4.76★, 18.7K ratings, 1M+ installs, IAP. The listing is unusually candid: “a premium app … three auto-renewing subscription options: $11.99/month, $47.99/half year, $71.99/year … no free tier” after a 7-day trial. Features: adaptive calorie/macro coach, TDEE estimate, weekly check-ins, AI photo/meal-description/speech logging, barcode and label scanner, 1.36M verified foods (Open Food Facts attribution), weight trend smoothing, manual/coached modes, period/habit tracking, dark mode. Screenshots: moody black/teal photo-first plates with crisp white macro labels; a dark weight-trend chart with a goal line and dated notes. Reviews: “genuinely the best tracking app I've seen” and “I've been wanting… least amount of effort”; but “too much fuss … all I needed was good enough”; “very expensive subscription models”; “forced me to pay”; trial-billing complaints.

**Core flows.** Long goal interview (goal, rate, diet style, activity) → weekly program → log food/weight → weekly expenditure estimate and automatic target adjustment → weight trend with notes. Coaching is the product; logging is the input.

**Technical notes.** Algorithmic TDEE from intake + smoothed weight; Adherence-neutral adjustments (no red warnings); AI photo/voice/description logging; barcode/label scan; large verified food DB; cloud account; subscription-only. Excellent example of **trend smoothing** and **non-judgemental weekly feedback**.

**Retention.** Personalisation that appears to “work”, weekly ritual, trend smoothing reduces daily weight anxiety, fast AI logging, dark premium aesthetic.

**Friction.** Expensive and mandatory; setup heavy; AI calorie estimates vary; too granular for casual users; payment/cancellation confusion via Google Play.

**Patterns to adapt.** Smoothed weight trend plus raw dots and notes; neutral language when targets are missed (“nothing breaks”); trend-first charts; dark mode that is a first-class theme.  
**Patterns to avoid.** Mandatory subscription, 10-screen onboarding, expensive complexity for people who just want “good enough”, AI estimates presented as certainty.

---

### 3.8 WaterMinder

**Observed.** 4.39★, 12.5K ratings, 1M+ installs, ads + IAP. Store copy: tap-one-icon logging, custom cups/containers, other drink types, visual fill and hydration percentage, reminder schedule, history/graphs (**Premium**), awards/achievements, widgets/Wear OS. Screenshots: blue field with a stylised filling body and a big “41.3oz”; history stacked bars and a drink-type donut. Reviews: “Gamified my hydration. I am my own tamagotchi”; “NO ADS!”; but “Reminders … by the time I go to tap on it, it's already gone”; “Only in ounces not milliliters”; “needs to stop begging me for a review”.

**Core flows.** Onboarding asks weight/activity/climate → suggested goal → one-tap cup logging → progress fill/percentage → reminders → history and achievements. Logging is faster than any food tracker — the benchmark for interaction cost.

**Technical notes.** Local notification reminders, Health/fitness platform sync, custom containers, widgets, scheduled reminders. History and custom reminders gated to Premium; unit support varies by locale (a South African user needs ml).

**Retention.** Zero-friction logging, visual metaphor, reminders, achievements, watch/widget presence.

**Friction.** Reminder timing, imperial defaults, premium gating of history (history should be free), review prompts, subscription for a simple act.

**Patterns to adapt.** Tap-to-log cups sized to real containers; a fill animation that is genuinely satisfying; ml default for SA; achievements; **history and all drinks free**.  
**Patterns to avoid.** Paywalling history, ads, nagging, ounce-first units.

---

### 3.9 BP Log (Blood Pressure Diary)

**Observed.** 10K+ installs, IAP, relatively low rating count. Screenshots: coral field, big systolic/diastolic/pulse reading, colour-coded BP stage labels (Normal, Elevated, Stage 1, Stage 2), a bottom-right “+” button, and a camera-scanning feature for BP monitor screens. Description: log systolic, diastolic and pulse; edit entries; toggle medication status, BP stages and notes; share/export readings with a doctor. Reviews: “The app is easy to use and reliable. Just enough features without overcomplicating”; “cursor moves from systolic to diastolic to pulse automatically … with vision problems it's a lot easier”; “I especially like … I can print a PDF of my log for my doctor”; “alarming when you cannot adjust the normal ranges”; “wish you could add a simple note on the free side”; “scan isn't working properly”.

**Core flows.** Add reading (SYS → DIA → PULSE auto-advance) → auto-classification and timestamp → history list → trends → export/share PDF for clinician. Medication and note toggles add clinical context.

**Technical notes.** Simple local or cloud data store, optional camera OCR of monitor displays, PDF/CSV export, stage thresholds hard-coded by guideline. Small team, basic UI, no food/weight/hydration integration. There is no clear South African guideline localisation (SA clinics commonly use ≥140/90 as the hypertension threshold).

**Retention.** A clear clinic job-to-be-done, one-screen logging, immediate classification, doctor-ready export, low cognitive load for older users.

**Friction.** Export/notes behind paywall; fixed thresholds and alarmist labels; fragile OCR; tiny standalone app with no holistic context.

**Patterns to adapt.** Auto-advance numeric entry, big legible numbers, clinic-ready PDF, medication flag, clear non-diagnostic framing, accessible type sizes.  
**Patterns to avoid.** Alarming language, paywalled export, brittle camera-only scanning, abandoning context outside BP.

---

### 3.10 Yazio (secondary calorie benchmark)

**Observed.** 4.72★, 50M+ installs, IAP. Store copy: 4M+ foods, barcode scanner, AI photo/voice logging, water, fasting, recipes, “instant access with no signup required”. Reviews reveal the dark side of that funnel: “Actually lengthy onboarding, only to bring me to some kind of casino spinner”; “The onboarding takes years. I gave up”; “keeps asking for a subscription … unskipable ads”; “if you don't enter the app for two weeks, it resets all the settings … answer the initial questions again”; “another unnecessary AI add-on … huge, pulsating button … no way to turn the AI features off”; AI scanning accuracy and missing fibre data criticised.

**Takeaways.** No-signup access is a retention asset, but long onboarding, casino-style reward spinners, forced AI and resetting preferences destroy trust. We borrow the instant start and the free water tracker; we reject the manipulative funnel.

---

### 3.11 The inspiration suite: Really Good Macros, Water and Scale

**Source.** Harris Heller's 29 Dec 2026 video and the three App Store listings.

**What he explicitly said (from the transcript).**
- “I hate subscriptions. Not all subscriptions. Some of them make sense … Most subscriptions are pure greed.”
- He paid **$20/month for MyFitnessPal** specifically to scan barcodes and could not find a good non-subscription alternative, so he started **Really Good Apps** to make “really good” subscription-free versions of apps he actually used to lose weight.
- Scale is “free just forever”; Macros will be a one-time purchase once the launch period ends, not a subscription. Existing downloaders keep lifetime access.
- **No accounts or logins**: “Keep your info. I don't want it. It's too much liability for me.” Data stays on device; open the app and use it.
- **Barcode database embedded in the app**: instead of paying per server ping, they ship the open-source catalog and let the user pick a region to download, so there is no server cost and no subscription.
- **“If I ever had a dumb, weird idea, I wasn't allowed to say no to it.”** That rule produced real physics in a water ring-toss game, a hidden “Little Fishy” game, a calorie-ring ring toss, and an “om nom nom” sound effect that changes once every 1,000 plays.
- **Colour instead of sterile minimalism**: he rejects the “70% white / 20% grey / 10% brand colour” formula and deliberately fills the apps with colour and a shared, evolving design language.
- **Anti-predatory pricing**: health and wellness is where people are most vulnerable; “improving yourself should not be held behind a massive paywall”. He criticises parenting apps that charge $100/year and kids' colouring apps that show 20 locked pictures to a five-year-old.
- Future idea: **optional aesthetic microtransactions where 100% goes to charity** (“petty for a good cause”), e.g. seasonal ring skins or swapping the workout buddy's head. He explicitly says not to sign up for paid Patreon tiers.
- The video's chapter list includes “Also no account logins cuz that's dumb”, “Hidden mini games and other dumb awesome ideas” and “Helping others”.

**What the App Store listings add (observed).**
- **Macros:** fast search; optional regional catalogs; barcode and nutrition-label scanning; recipe import from URL; portions in grams/ounces/cups/package servings; drag-and-drop meals, swipe to edit; guided or custom targets; finish-the-day streak; optional extra nutrients only when wanted; long-press calorie ring for Ring Toss; Apple Health optional; “Data Not Collected”; no account, no subscription. 90.1 MB. Launch screenshots use bold colour-block backgrounds (blue, purple, coral, green), a three-segment pastel calorie ring and a one-thumb “Log food” button.
- **Water:** screen fills as you drink; tilt physics; custom cups with names/sizes; **touch and hold to log a drink, tap to adjust**; oz/ml setting; history and editing; reach goal once to unlock **Water Hoops** (with real physics); seven consecutive days unlocks **Little Fishy**; widgets/Siri; “once you've unlocked Water Hoops, reaching later goals keeps you on the Water screen”; no account. Screenshots: deep blue water fill, giant “36 oz”, three cup buttons, hidden game on a red block.
- **Scale:** smoothed trend line plus raw weigh-ins; interactive timeline with dated notes and goal line; range selector; lb/kg; Apple Health optional; light/dark; records on device. Screenshots: dark teal chart, lime/cyan/orange blocks, “Weigh-in 182.8 / Trend 183.0 / In view −1.9”.
- **The lock-for-kids touch** (from the mission brief and the “dumb ideas” spirit): holding the water screen locks it so a child can't accidentally log drinks. It is a tiny, human, non-monetised feature — exactly the kind of thing a subscription-maximising roadmap would never prioritise.

**Strengths.** Instant use, zero account, zero subscription, genuinely fast logging, local-first privacy, embedded regional barcode data, generous colour, memories of delight, respect for the user's intelligence and money.

**Weaknesses / gaps for our mission.** No South African food catalog, no kilojoule-first display, no blood pressure diary or clinic PDF, no unified dashboard across food + weight + BP + water, iOS-first launch with Android “soon”, and no cross-device backup (a deliberate trade-off — losing your phone loses your data). Flo's Anonymous Mode, FatSecret's clinic sharing and BP Log's print-ready log show what a unified SA product should add without betraying the local-first philosophy.

---

## 4. What actually drives retention (and what breaks it)

**Retention multipliers**
1. **Time-to-first-log under 30 seconds.** The best apps make the next action obvious and one-thumb reachable.
2. **A visual “home” that changes when you act.** Rings, bars, water fill and trend lines give immediate, non-judgemental feedback.
3. **A daily/weekly ritual.** “Finish the day”, weekly check-in, a morning weigh-in, a clinic diary.
4. **A database that contains the user's real life.** If a South African cannot find pap, wors, amasi, a bunny chow or a Checkers rotisserie chicken, the app is useless by dinner time.
5. **Trend over noise.** Smoothed weight and BP averages turn scary single readings into understandable patterns.
6. **A job to be done outside the app.** A PDF a nurse can read or a CSV a doctor can open makes logging feel worthwhile.
7. **Personality and surprise.** Toy-like water physics, a hidden game, a kind sentence, bold colour — cheap to build, disproportionately memorable.
8. **Privacy as respect.** Guest mode and no ads signal that the user is not the product.

**Friction that kills habits**
- Paywalling the fastest path (barcode, notes, history, export) and slapping “no thanks / go premium” dialogs over basic tasks.
- Long onboarding quizzes and forced account creation before any value is delivered.
- Ads between keystrokes, review-begging, and repeated “how's your progress?” nags.
- Red numbers, “bad” foods, cheerleading that turns into guilt after a missed day.
- Search that returns duplicates or wrong local foods; unit mismatches (oz vs ml, kcal vs kJ).
- Changes that move buttons or force new “Labs” onto long-time users.
- Cloud sync that silently fails or loses edits.

---

## 5. Product decisions forced by the research

These are commitments, not aspirations. Every one is traceable to evidence above.

1. **Free forever means the whole daily loop is free:** food search, barcode lookup, custom foods, favourites, all logs, all trends, all of history, PDF/CSV export, water, weight, BP, the game, and guest mode. There is no paywall, no ads, no “premium” teaser. If a future optional cosmetic or donation-supported extra is ever added, it will never gate a health action.
2. **No account wall.** Onboarding ends with a working dashboard in under a minute; data lives in IndexedDB on the device. An account is offered later, only for backup and cross-device sync.
3. **Kilojoules first, calories one tap away.** South African labels lead with kJ. All targets can be entered in either unit; stored canonically as kJ (1 kcal = 4.184 kJ).
4. **A genuinely South African food table.** Curated staples, braai, street food, township and Indian-South African favourites, plus recognisable Woolworths / Checkers / Pick n Pay style items, with per-serving and per-100 g values. Values are labelled as typical/estimated and users can correct or create their own. We will not pretend to have a licensed live brand database.
5. **Barcode scanning is free and honest.** Use the device's native `BarcodeDetector` where available; look up Open Food Facts when online; always allow manual barcode entry and label reading; fall back gracefully on mid-range phones and iOS.
6. **Photo assist must not lie.** Instead of a black-box “AI says 420 kcal”, we offer a **Plate Builder** (starch + protein + veg + sauce, live totals) and optional compressed meal photos for memory/context. Any future computer-vision estimate will be shown as an editable estimate, never as fact.
7. **One home for four signals.** Today shows energy, macros, water, latest weight/trend and latest BP with plain-language status. Each card deep-links to its dedicated tab.
8. **Non-shame language.** Over-target copy says “Over by X — one meal doesn't define the week.” Missing a day is never punished. BP categories are framed as a guide to discuss with a clinic, not a diagnosis. No “bad food” labels.
9. **Clinician-ready BP export.** A clean, real PDF (practice name/patient name, date range, averages, medication flags, table, trend, disclaimer) and CSV. No watermark, no paywall.
10. **Offline by default.** IndexedDB holds everything; a service worker caches the shell; logging works with no network; sync catches up when connectivity returns.
11. **POPIA-aligned, minimal data.** Guest = nothing leaves the device. Account = email, display name, password hash and health log only; no analytics, no ad trackers, no third-party pixels. Privacy policy in plain language, data export and deletion built in.
12. **Colour, wit and tiny moments of “going a bit crazy”.** Hard-shadow sticker cards, a loud SA-inspired palette, bold display type, a water tank with real waves, hold-to-lock for tiny hands, confetti when a goal lands, a hidden ring-toss game (hold the energy ring or hit your water goal), and copy that sounds like a friend, not a wellness brochure.
13. **Simplicity beats feature count.** Four things done well. No social feed, no AI chatbot, no meal-delivery upsell, no 20-step quiz.

**Deliberately rejected:** forced sign-up, ads, barcode paywall, AI-only logging, red “failure” states, calorie-budget policing, premium history, water paywall, notification spam, gamified “casino” spinners, social feeds, and medical claims.

---

## 6. Assumptions and open questions

- **Food values.** We can compile typical SA values from labels and public databases, but brands reformulate. Values are estimates; the UI says so and lets users edit. A production launch would seek a data licence or build a verified community review pipeline before claiming label-level accuracy.
- **Medical thresholds.** Home BP categories vary by guideline and by patient. We use a transparent, configurable-target-friendly guide and an urgent-care prompt at ≥180/120, with clear “not a diagnosis” language. A clinician should review final copy before a commercial launch.
- **Email delivery.** Email + password accounts avoid an email provider dependency. Magic links and password reset need a transactional email service; the architecture leaves room for it, but the free core never depends on it.
- **Cloud hosting.** The reference deployment uses Vercel + Postgres. Without cloud configuration the app still works fully as a guest; account sync reports clearly that cloud is not configured rather than pretending to save.
- **Children.** The water lock is an accidental-log guard, not a security boundary. The product is not directed at children under 18; POPIA children's-data rules are respected by not collecting their data.
