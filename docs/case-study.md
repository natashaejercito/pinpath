# PinPath — Case Study (Draft)

> Status: rough draft. Started Nov 2026 alongside v1. Results section gets filled in after v2.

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

I also noticed a similar pattern in Shop the Look, I tapped an outfit pin and the exact jacket (Canada Goose fleece) was in the results, but only after a long scroll past similar red fleeces. The right match was there, just not ranked for what I was actually looking for. 

## The problem Pinterest describes

Pinterest's mission is to be an **"inspiration to realization"** platform. To get there, they introduced **user journeys**: goals like *planning a summer wedding outfit* or *a kitchen remodel*, as opposed to plain interests like *summer dresses*.

- **[Identify User Journeys at Pinterest](https://medium.com/pinterest-engineering/identify-user-journeys-at-pinterest-b517f6275b42)**: the earlier approach clustered keywords from user activity into journeys, and classified situational journeys as ongoing or ended mainly by time since the last engagement. Using user feedback for that is listed as future work.
- **[From Activity to Intent](https://medium.com/pinterest-engineering/from-activity-to-intent-generating-user-journeys-with-llms-9652b9417626)**: the newer approach uses a fine-tuned LLM (Qwen) that reads a chronological activity log and outputs a ranked list of journey names. Their stated open problem is improving the model with real user feedback: how to weigh **explicit vs. implicit feedback**, and how to train on it in a way that keeps scaling.

## My angle

User interest isn't consistent. A journey can **end** (I got what I needed) or be **abandoned** (too pricey, not available near me), and the feed doesn't notice either way.

PinPath explores two things:

1. **Turning feedback into a better ranked list of journeys.** This combines explicit signals (confirm / reject / rename) with implicit ones (view → click → save → add to cart → checkout, each weighted differently).
2. **Detecting when a journey is done or abandoned.** I want to go beyond time since the last engagement and use signals like a burst of saves followed by silence, or no clicks on any shopping links.

The goal is to stay true to "inspiration to realization": keep inspiring while someone is still working toward a goal, and step back once they've realized it or moved on.

## What I've built so far

**v1 (Nov 2026)**
- A fake activity log based on my own feed: two real goals (a sneaker collection and a study desk setup) plus noise (cats, wallpapers, a ceramic mug)
- Weighted actions: view 1, click 2, search 2, save 3, add to cart 5, checkout 6
- One Express route that sends the weighted log to an LLM and gets back strict JSON with ranked journeys

**First result:** the model returned
1. "Buy white retro sneakers"
2. "Set up a minimal cozy desk"

It ignored all the noise. It also picked up on "white retro" from the specific sneakers in the log, which is the kind of specific naming the blog describes.

## Next steps

- [ ] Journey cards with confirm / reject / rename, logging every tap
- [ ] Feed that boosts confirmed journeys and fades rejected ones
- [ ] Re-ranker that combines explicit and implicit feedback
- [ ] Journey state: active / done / abandoned
- [ ] Measure whether rankings actually improve

## Results

_To fill in after v2._

## What I learned

_To fill in as I go._