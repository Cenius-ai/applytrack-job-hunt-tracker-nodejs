# Using Applytrack

Sign in at <http://localhost:3000/login> with `cenius@cenius.ai` / `cenius`
(printed on the login card, or filled by "Use demo account"). The board opens
with twelve seeded applications already spread over the five stages.

## The board (`/`)

- Five fixed columns: **Applied → Screening → Interview → Offer → Rejected**,
  each with a live count and newest-applied-first ordering.
- Each card shows the role, the company (links to the company page), the applied
  date, an interview badge when an interview is booked, and a "Responded" badge
  once the application has left Applied.
- **Add an application** with the form above the board: role and company are
  required, the applied date defaults to today, location and job link are
  optional. Submitting an employer you already track reuses that company row, so
  contacts stay shared — `acme ` and `ACME` are the same employer.
- **Move a card** with the stage select on it. With JavaScript on, the card moves
  columns and the counts update instantly; with JavaScript off, the same select
  is a plain form that posts and redirects back to the board.
- **Delete a card** with the Delete button (asks for confirmation first).

## Application detail (`/applications/:id`)

Reachable from any card. Edit the role, company, location, job link, applied date
and stage; schedule the interview by picking a date and a kind (phone, technical,
onsite, final) and save both in one go; clear the interview by emptying the date.
The right-hand column shows the resulting "Technical interview on 4 Mar 2025"
summary, the company's contacts and a delete button.

Changing the stage here follows the same rule as a board move: the first move out
of Applied stamps the response date, and that stamp is never overwritten.

## Company and contacts (`/companies/:id`)

Reachable from a card's company name, from an application's detail page, or from
the per-company table on `/stats`. It lists every application you have at that
employer plus its contact list, and lets you add a contact (name required; role,
email and LinkedIn optional, with an email-format check) or remove one. Because
contacts belong to the company row, all applications at that employer see the
same list.

## Response rates (`/stats`)

Read-only. Total applications, how many were responded to, the response rate as a
whole percentage (0% with an explicit empty state when there is nothing to
measure), interviews on the calendar, a per-stage breakdown with bars, and a
per-company table of applications versus responses so you can see where to follow
up first.

## Keyboard and small screens

Tab order follows the page; every input has a visible label and every focused
control shows a focus ring. `Tab` moves between controls, `Enter` submits the
form you are in, and the skip link jumps straight to the content. At 390px the
board stacks into a single readable column, tables scroll inside their panel, and
all tap targets are at least 44px tall.
