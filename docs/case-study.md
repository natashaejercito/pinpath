# PinPath — Case Study (Draft)

> Status: working draft. Started Nov 2026. Updated Dec 2026 after building feedback and re-ranking.
> Results section gets filled in once I run measurements.

## Why I built this

I use Pinterest a lot, and my home feed is all over the place: outfits, ceramics, shoe collections, cat pics, desk setups. I like that it reflects everything I'm into, but it rarely feels like it knows what I'm actually *trying to do*.

## What I noticed in my own feed

Here's a real pattern from my own use:

1. I start a new search, for example **heels**, because I want options for an upcoming occasion.
2. I click through, save a few pins and put them on a board.
3. I close the app.
4. When I come back, my feed is full of **more heels**.

The problem is that by then, I'm often not interested anymore. For me, saving the pins *was* the finish line. Or I gave up because:

- most of what I see I'll never find in a store near me,
- it's too expensive or not cost-effective,
- it's online-only.

So the feed keeps inspiring me toward a goal I've already finished or abandoned.

I noticed a similar pattern in shop-the-look. I tapped an outfit pin, and the exact jacket (a Canada Goose fleece) was in the results, but only after a long scroll past similar red fleeces. The right match was there, just not ranked for what I was actually looking for.

## The problem Pinterest describes

Pinterest's mission is to be an **"inspiration to realization"** platform. To get there, they introduced **user journeys**: goals like *planning a summer wedding outfit* or *a kitchen remodel*, as opposed to plain interests like *summer dresses*.

- **[Identify User Journeys at Pinterest](https://medium.com/pinterest-engineering/identify-user-journeys-at-pinterest-b517f6275b42)**: the earlier approach clustered keywords from user activity into journeys, and classified situational journeys as ongoing or ended mainly by time since the last engagement. Using user feedback for that is listed as future work.
- **[From Activity to Intent](https://medium.com/pinterest-engineering/from-activity-to-intent-generating-user-journeys-with-llms-9652b9417626)**: the newer approach uses a fine-tuned LLM (Qwen) that reads a chronological activity log and outputs a ranked list of journey names. Their stated open problem is improving the model with real user feedback: how to weigh **explicit vs. implicit feedback**, and how to train on it in a way that keeps scaling.

## My angle

User interest isn't consistent. A journey can **end** (I got what I needed) or be **abandoned** (too pricey, not available near me), and the feed doesn't notice either way.

PinPath explores two things:

1. **Combining explicit and implicit feedback into a better ranked list of journeys.**
2. **Detecting when a journey is done or abandoned**, using the *reasons* people stop (reaching the goal, price, availability) and feedback, not just time since the last engagement.

The goal is to stay true to "inspiration to realization": keep inspiring while someone is still working toward a goal, and step back once they've realized it or moved on.

---

## Build log & design decisions

### 1. Inferring journeys from activity

**Built:** a fake activity log based on my own feed. It has two real goals (a sneaker collection and a study desk setup) plus noise (cat pics, a wallpaper, a ceramic mug). Each action has a weight. One Express route sends the weighted log to an LLM and asks for **strict JSON** with up to 3 ranked journeys, each with a confidence score and the evidence behind it.

**First result:** the model returned "Buy white retro sneakers" and "Set up a minimal cozy desk", and ignored all the noise. It picked up on "white retro" from the specific sneakers in the log.

**Note:** the confidence percentage is the LLM's own guess, not a calibrated number. Treat it as one input, not the score.

### 2. Caching journeys

**Problem:** every refresh called the LLM again, and the names drifted ("white retro sneakers" one time, "white sneaker purchase" the next). Feedback tied to a name that disappears on the next refresh is useless.

**Built:** journeys are cached in SQLite, keyed by a hash of the activity log. The LLM is only called again when the log changes, or when forced with `?refresh=1`.

**Takeaway:** feedback needs a **stable target**. Caching isn't just about speed and cost here; it's what makes feedback meaningful.

### 3. Saving explicit feedback

**Built:** each journey card has three buttons: **"That's me"** (confirm), **"Not really"** (reject) and **Rename**. Every tap is saved to SQLite with the journey, the action, its rank at the time and a timestamp.

**Bug I found:** renaming a journey changed the name the server tracked, so later taps were saved under a name it had never seen. **Fix:** each journey now has a fixed `id` (its original name), separate from its display name.

### 4. Re-ranking from feedback

**Decisions:**
- **Rejected journeys drop off the list**, but stay saved. When the LLM is called again, it's told not to suggest them. *Tested:* after rejecting the sneakers journey and forcing a refresh, the LLM didn't bring it back.
- **Renamed journeys** keep their spot and show the user's name.
- **Rejected ≠ past interest.** A reject means "your guess was wrong," not "I used to care about this." Finished or abandoned journeys belong in a future **archive**, not in the reject pile. That keeps the active list focused on *now*.

### 5. Explicit vs. implicit feedback

**The distinction:** the difference isn't how *strong* a signal is. It's whether the user **tells** you (explicit) or you **infer** it from what they do (implicit).

- **Explicit:** "That's me", "Not really", rename. The user is answering a question about their goal.
- **Implicit:** everything inferred from behaviour. It ranges from weak (a click) to strong (add to cart), but it's all still a guess.

**Signal ladder (starting guess, meant to be tuned):**

| Signal | Kind | Points |
|---|---|---|
| View | implicit | 0 (logged, not scored yet) |
| Click | implicit | 2 |
| Save | implicit | 3 |
| Shop the look | implicit | 4 |
| Add to cart | implicit | 5 |
| "That's me" | explicit | 10 |
| "Not really" | explicit | removes the journey |

A click is worth a fifth of a confirm, so it takes several to equal one clear "yes." I added **shop the look** between save and add to cart: using it means "I want this exact thing," which is stronger than saving but not yet buying.

**Built:** a small feed of pins under each journey. Clicking a pin, or using Save / Shop / Cart, is logged as an implicit event. Each journey's implicit score is the **best action taken on each pin, added up**, so tapping the same pin 20 times can't game it.

**Open issue: saves are ambiguous.** My own heels story shows that a save can mean "I'm interested," *or* "I'm done here." For now saves count as positive. A burst of saves followed by silence is exactly the done-or-abandoned signal I want to detect later.

**Open issue: "scrolled past" is on hold.** I wanted ignoring a pin to cost a point. But done naively, journeys with more pins sink just for having more pins, not because the user cares less. Doing it fairly needs **normalization** (scoring relative to how many pins were shown). For now, views are logged so the data exists, but they score 0.

### 6. Confirms vs. implicit activity: who wins?

**The tension:** what should rank higher, a journey the user said "That's me" to, or one they've been actively shopping in?

**What I tried:** first, confirms always jumped to the top. Then I switched to points: a confirm is worth 10, so heavy implicit activity (e.g. several add-to-carts) could overtake it.

**What I decided:** confirmed journeys stay **on top**, sorted by score among themselves. Everything else sits below, sorted by score. *Tested:* a confirmed journey with a score of 13 stayed above an unconfirmed one with a higher score.

**Why:** "That's me" is the clearest thing a user can say, and the goal is helping them *finish* that journey.

**Counterpoint I'm keeping in mind:** add to cart isn't a weak signal. It's one of the strongest signs of current intent. And a confirm can go stale: by my own heels logic, a journey I confirmed last week might already be done. Pinned forever, it would sit on top regardless.

**Future work:** confirmed journeys should **lose their top spot after a period with no activity**. That's where explicit and implicit feedback meet, and it's the same tension Pinterest's post describes.

---
## Results

| User | Feedback style | Real goal #1 before | Real goal #1 after |
|---|---|---|---|
| mika | one "That's me" | 0 / 8 | 8 / 8 |
| jordan | two add-to-carts, no taps | 3 / 8 | 8 / 8 |
| sam | one click on recent activity | 1 / 8 | 8 / 8 |
| ana | confirms her real goal, but adds 3 carts to the decoy | 5 / 5 | 5 / 5 |

**What this shows**
- **A small amount of feedback reliably corrected a wrong ranking.** Across mika, jordan and sam, the LLM put the real goal first in 4 of 24 runs; after feedback, 24 of 24.
- **Implicit feedback alone was enough** (jordan): two add-to-carts moved the real goal to #1 with no explicit taps, winning 10 to 2.
- **The confirm-on-top rule held** (ana): the decoy scored 15 from three add-to-carts, higher than the confirmed journey's 10, but the confirmed journey stayed #1 in 5 of 5 runs (decoy score verified in 3).
- **The LLM favoured volume over recency** (sam): five saves in one evening a month ago beat recent activity in 7 of 8 runs. This is my heels story reproduced.
- **Sam's fix is fragile.** The real goal won by only 2 points (2 vs. 0); a single click on a heels pin would tie it. PinPath isn't recognising the heels journey as finished, it's just barely outscoring it. That's the gap version 3 targets.

## What I learned

Building PinPath taught me that an interest like snowboarding outfits isn't the same as a journey like finding an affordable outfit to actually buy, and that people often abandon journeys for reasons the feed never sees, like price. I learned that feedback only works if it points at something stable, and that 'That's me' is the user telling you, while saves, searches and shop-the-look are you guessing, however strong they seem. A single save can mean 'I'm starting' or 'I'm done', which makes ranking as much a product decision as a maths one. That's why I chose to keep confirmed journeys on top: when users say what they want, that should win.

## Current state

- [x] Infer ranked journeys from an activity log
- [x] Cache journeys per log version
- [x] Journey cards with confirm / reject / rename
- [x] Re-rank from explicit feedback; rejected journeys are never re-suggested
- [x] Pin feed with implicit signals (click, save, shop the look, add to cart)
- [x] Confirmed journeys on top, everything else by score

## Next steps

- [ ] **Measure:** run several fake users and show how rankings change as feedback comes in
- [ ] Normalize implicit scores so "scrolled past" can count fairly
- [ ] Confirms that expire after inactivity
- [ ] Detect done vs. abandoned journeys, with an archive
- [ ] Replace evidence-based pins with a real pin library


