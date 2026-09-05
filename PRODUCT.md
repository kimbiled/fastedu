# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router, TypeScript) + Tailwind CSS v4. Chosen by the user in the opening round, over Vite+React and plain static HTML, for SEO/metadata, deployability, and room for an API route behind the lead form.

## Users

Russian-speaking students and their parents in Kazakhstan (and neighbouring Russian-speaking countries) who need a measured English result on a deadline:

- IELTS candidates who need a band score for study or immigration.
- SAT candidates preparing for university admission.
- General English learners who understand grammar but freeze when they have to speak.

They are shopping while uncertain: they do not know their own level, they do not know which intensity they need, and they have been burned by large online groups where nobody checked their work. They compare several schools before choosing and often arrive from Instagram on a phone.

## Product Purpose

FAST EDUCATION is an online school preparing students for IELTS and SAT and raising general English level. Every student starts with a free diagnostic that establishes their current level, finds the gaps, and produces a recommended format (Standard or Intensive) and an approximate timeline. Success for the business is a booked diagnostic; success for the student is arriving at their exam with a plan they understood from the start.

## Positioning

Two commitments a neighbouring school cannot truthfully copy without changing its own economics:

1. **A hard cap of six students per group.** Not "small groups" — six, stated as a number, because that is what makes per-student feedback, error review and speaking time physically possible online.
2. **Diagnosis before sale.** The programme is prescribed after a free diagnostic, not picked off a price list. "Не покупайте курс наугад" is the school's actual argument against its competitors.

Supporting, not leading: one of the four weekly General English lessons runs with a foreign teacher.

## Operating Context

- 100% online. Students join from any city or country; they need internet, a computer or tablet, camera and microphone. Phone is a secondary device only.
- The funnel is: request → manager calls and agrees a time → diagnostic (written tasks, tests, a short conversation, depending on direction) → breakdown of the result → recommended programme → placement into a group by level and schedule.
- Courses run on a fixed weekly schedule with homework, teacher feedback, and progress tracking between lessons.
- Group start dates depend on how groups fill; there is no permanent published calendar.
- Prices are in Kazakhstani tenge (₸). Legal entity is an ИП registered in the Republic of Kazakhstan.
- Contact happens over WhatsApp, Telegram, or a phone call — the visitor picks.

## Capabilities and Constraints

Programmes and prices, confirmed and not to be altered:

| Programme | Price | Lessons/week | Lesson length |
|---|---|---|---|
| General English | 36 000 ₸ / month | 4 (3 local + 1 foreign teacher) | 60 min |
| IELTS Standard | 68 000 ₸ | 3 | 90 min |
| IELTS Intensive | 85 000 ₸ | 5 | 90 min |
| SAT Standard | 70 000 ₸ | 4 | 60 min |
| SAT Intensive | 95 000 ₸ | 6 | 60 min |

Only General English carries an explicit "per month" period; the four exam programmes are stated as a bare price in the source brief and must be shown exactly as given, without inventing a billing period.

- Group size: maximum 6 students, every programme.
- The free diagnostic does not obligate a purchase.
- **No score guarantee.** The school explicitly refuses to promise a band or a number; the result depends on attendance, homework, starting level, and independent work. Never write a guaranteed-result claim.
- Individual lessons: not currently offered as the main format; the manager answers case by case.
- Trial lesson: conditions are not fixed — must be checked with a manager. Do not state that a free trial lesson exists.
- Course duration: depends on starting level, target, programme, and time before the exam. No fixed number of weeks may be published.
- Textbooks: materials are given after the course starts. Do not claim they are free or included.
- Interface language is Russian throughout.
- Form fields (all in one request form): имя, телефон, возраст, город, направление (IELTS / SAT / General English), текущий уровень, желаемый результат, дата экзамена, предпочтительный канал связи (WhatsApp / Telegram / звонок).
- Form submission is a validated client-side mock for now (user's decision): full validation and the success state ship, the network call is stubbed behind one function so a real integration can replace it.
- "Подробнее" for each direction opens a modal on the landing page rather than a separate route (user's decision).

## Brand Commitments

- Name is set in caps: **FAST EDUCATION**.
- The brand colour is an electric blue, pinned by the user.
- The name is an argument: the surface should feel fast. Motion must support comprehension and speed, never decorate — the user asked explicitly not to overload the page with animation.
- Must read as a modern EdTech / Gen-Z product, explicitly not as a typical language-centre template.
- Three directions are always named in this order: IELTS • SAT • General English.

## Evidence on Hand

Real, from the brief: prices, lesson counts and durations, the six-student cap, the four-step diagnostic, the six-step study flow, the twelve FAQ answers, the full form field list, the direction descriptions.

**Absent — must not be fabricated:** teacher names, photos, credentials, experience and exam scores; student testimonials, reviews, and success stories; graduate counts, average band scores, or any statistic; Instagram/WhatsApp/Telegram handles, email, phone; ИП name and БИН/ИИН; group start dates; partner or accreditation logos. Per the user's decision these ship as clearly-marked placeholder values collected in a single content file so they can be swapped for real data; anything numeric that would read as a performance claim is omitted rather than invented.

## Product Principles

1. **Diagnose, then prescribe.** Every path through the page leads to the free diagnostic, not to a checkout. The primary action is booking a diagnostic on every screen where an action exists.
2. **Six is the argument.** The group cap is the school's sharpest fact; state it as a number wherever a visitor is deciding.
3. **Honest about outcomes.** No guaranteed scores, no invented statistics, no fake social proof. Credibility comes from specificity about method, not from numbers about results.
4. **Answer the uncertainty the visitor arrived with.** They do not know their level or their intensity; the page's job is to make "I don't know where to start" a reason to act rather than a reason to leave.
5. **Fast means legible.** Speed is the brand, so it must be felt as immediate comprehension and immediate response — not as decoration.

## Accessibility & Inclusion

Russian-language interface, `lang="ru"`. Mobile-first: a large share of traffic arrives from Instagram on a phone. Keyboard-operable modals and form, visible focus states, and AA contrast are required — the user's Playwright checklist names focus states, form errors, and absence of horizontal scroll as acceptance criteria.
