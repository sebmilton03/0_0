# Ground

Your week as the ground you walk on. Blocks you do become solid layers; blocks you skip grow over with
grass. When something keeps growing over, it suggests one small fix.

Live at `/0_0/ground/`. Plain JavaScript, no build step, no dependencies. It doesn't touch the other apps.

| File | What it does |
|---|---|
| `engine.js` | The math: a day's blocks, how each went, what to suggest. No screen, no saving. |
| `ground.js` | The screens, and saving what you tap. |
| `ground.css` | The look. |
| `sw.js` | Opens the app offline. |
| `test.html` | Checks for `engine.js` with a made-up week. Keep every line ok. |

**No personal schedule in here.** The repo is public, so the week comes from a plan file loaded on the
phone. Answers stay on the phone too. Back up from Week, then "Your data".

**Trying things out:** add `?on=2027-01-26&at=9:40` to pretend it's that moment. It uses a separate
practice copy, so your real record is never touched.

**Alerts** come from the phone's calendar. A web app can't set its own alerts while it's closed.

## How it learns

- It only counts what you answered. A block you never answered is a question, not a skip.
- Work and class count themselves.
- Skipped 3 or more of the last 5 times: it offers half as long. If you mostly said "wrong time of
  day", it offers the nearest free time instead. Then the count starts over.
- The habit grows at 10 good mornings out of 14, and only if you say yes.

## A plan file

```json
{ "from": "2030-01-01", "to": "2030-02-03",
  "habit": { "name": "Stretch", "unit": "minute", "block": "am", "steps": [1, 2, 5] },
  "study": { "want": 6, "low": 4 },
  "blocks": [
    { "id": "am", "kind": "routine", "label": "Morning", "days": [0,1,2,3,4,5,6], "from": "07:00", "to": "08:00", "steps": ["Tea", { "habit": true }] },
    { "id": "shift", "kind": "work", "label": "Work", "days": [4], "from": "12:00", "to": "18:00", "leave": "11:30", "home": "18:30", "auto": true }
  ],
  "once": [{ "id": "trip", "kind": "free", "label": "Trip", "date": "2030-01-05", "from": "09:00", "to": "17:00" }],
  "off": [{ "id": "shift", "date": "2030-01-11" }] }
```

Days count from Monday = 0. Kinds: routine, study, school, work, hobbies, friends, chores, free.
`auto` counts itself, `bedrock: false` is let go in a rough week, `inner` lets you log study inside a
school day, `as` ties a one-off to a weekly block's history.
