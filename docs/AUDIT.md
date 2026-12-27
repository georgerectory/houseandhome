# What the audit found and is still open

A must, B should, C polish. Found 26 December 2026 on the example house.
The work was cut short part way: shopping, recipes and the first days of
Plans are largely done, so look at the screen before mending it. Take a
line out when it is mended. `as=new` is a household on its first day.

# The shell

## The frame round every screen
1. B. The Data link in the title block is too wide at twice the text; the header is 1px too wide at 320px.
2. A. A panel opened as an example (`?as=panel`) does not count as a shared screen, and the drawing on the House screen still marks who is in which room there. Fix inside the drawing, so no screen can forget.
3. B. "When they ran" at 320px and twice the text loses its chart and its names collide.
4. B. The Data page is 35px too wide at 320px and twice the text: the month stepper does not shrink.
5. B. `say.day` and `say.date` name the year for a date within six months.
6. B. Records has no way to the emergency page.
7. C. `monthsOn` is written twice (`app/domain/when.js`, `app/domain/moving.js`).
8. B. Setting-up ticks about people and not a house (car, pet, this app) should come along to the next house.

# Household

## Shopping
1. A. Item sheet for a typed thing, all. A new household can never make a usual: Usuals has no Add and the sheet offers only Got, Not now, Take off. Without usuals nothing is ever forecast. Fix: "We buy this often" on the sheet, and Add on Usuals.
2. A. Shopping and Usuals, first day, all. "Nothing to buy." and "0 things, soonest out first" over an empty page. Fix: say what it is for, a ready-made set of usuals to pick from with no price claimed, no Usuals button before there are any.
3. B. Buying, all. Two phones adding milk within a minute make two rows, and each has to be ticked. Fix: one line, the larger number, and the first press settles both.
4. B. Buying, in the shop. The other phone's ticks arrive up to a minute late, so both of you pick up the bread. Fix: look every 15 seconds while this screen is open.
5. B. Buying, all. "Birthday card for Priya" has no way back to the birthday; a recipe line has. Fix: say what it is for and link to it.
6. C. Not now, all. An empty section with a heading and an instruction. Fix: gone when empty.
7. C. Aisles. An aisle typed by hand sorts to the top. Fix: last.

## Recipes
8. A. This week, all. A night can only hold a recipe. "Out", "takeaway" or "leftovers" cannot be written, and one that has words cannot be opened or freed. Fix: a night opens a sheet: words or recipe, who cooks, how many, free it, each with Undo.
9. A. This week, all. Who is cooking is shown here, on the person's page and in the calendar, and can be set nowhere. Fix: in the same sheet.
10. A. Recipes, first day. "Nothing in the book is all of that." with five filters that filter nothing. Fix: Blank, ready-made recipes to pick from, no filters.
11. B. Recipes, one to three recipes. Filters, "1 of 1", Pick one, and the same recipe again under All of them. Fix: those come once there are enough to need them.
12. B. Recipes, all. A recipe can only be added in conversation, and the page only says so. Fix: a box that keeps a link or a name for Claude.
13. B. Recipe, all. With no servings kept it reads "For null", and steps do nothing. An amount kept in words ("a handful") is not shown. Fix both.
14. B. Recipe, twice the text. The page is 20px wider than the phone. Fix: wraps.

## Jobs
15. A. Jobs, first day and the day the keys arrive. "Nothing needs doing." under a dial and two rows of choices. It is false as well: nothing has been written down. Fix: Blank that offers the ordinary jobs of this house, ticked, in one press with Undo; and Add.
16. B. Job sheet, all. A date can become a job in the diary, but a job never says when it is next due or shows that day. Fix: next due, and a press to that day.
17. B. Jobs, twice the text. The two rows of choices are a 90px strip that fades at both ends. Fix: under the dial.

## Calendar
18. A. Month, all. The line under every weekday is the one the key calls "Something in", with nothing in it. Fix: a day at work and a busy day are said as what they are.
19. B. Quick add, all. The days offered are Today, Tomorrow and Saturday: anything later has to be typed as words. Fix: a date to pick. "14/2" is not understood either.
20. B. First day, all. "Nothing more today" and four "Clear until Sunday". Fix: say what comes here by itself, and what to type first.
21. C. Coming up, phone. Said twice, by the control and the heading under it. Fix: heading for screen readers only.

## Birthdays and cards
22. A. After that, phone. The heading wraps to two lines beside two stacked buttons. Fix: Add moves to the top of the page as one button.
23. A. Mother's Day and any other day, all. Presents are offered for the other person who lives here, and the card is never shown. Fix: anniversaries are for the two of you; any other day asks who it is for.
24. B. Next occasion, all. What to do next is said three times: a line, the dates, the card's own row. Fix: once.
25. B. Next occasion, all. A birthday puts nothing on the shopping list. Fix: a card, or a present that is hidden from nobody, goes on with one press. A hidden one never: the list is read by both.
26. B. 26 December to 6 January. The page opens on Christmas although it has gone, and hides a birthday six days off. Fix: opens on the year from Boxing Day.
27. B. First day and Christmas with nobody on the list. Two tabs, "0 of 0 posted" once in season. Fix: Blank; the Christmas tab says who to add.

## People
28. B. Us, first day. "None" eight times. Fix: only what somebody has; Share out is the first step.
29. B. Who looks after what, all. Initials: two people called Sam and Sue are both S. Fix: names when the letters match.
30. B. A person, all. Last year's present is listed as if it were this year's. Fix: only what is still to give, and the years before under them.

## Goals
31. A. First day, not joined to a person. A dead end in one line of grey. Fix: what to say to Claude.
32. B. Paste a list. The order is taken from a count that includes the other person's private goals. Fix: from what this person can see.
33. B. Goals, first day. A heading over a key to a chart that is not there. Fix: Blank.

## Records
34. B. A record that ends, all. Its last day is in the calendar with a way back, but nothing goes the other way. Fix: a press to that day.
35. B. On the last day it says "0 days left". Fix: "Ends today".
36. B. First day. Logins is the only thing on the page. Fix: the four things you will want in a hurry, each one press to write down.

## Notes
37. C. "Nothing is waiting." under an empty box. Fix: gone.

# Plans

## The first day, and a house that is not worked out
1. A. known, all sizes, `as=new`: red "Could not read it: Cannot read properties of null". A new household meets an error on its first day. Fix: `app/data/known.js` answers with nothing when there is no database (shared); known/view gives a first day.
2. A. projects (3 tabs), `as=new`: tabs over "No work is written down for this house yet", when there is no house. Dead end. Fix: one first-day screen, no tabs, a step (Finding a house) and a line to say to Claude.
3. A. money, `as=new`: four tabs that each say the same dead sentence. Same fix; the tabs come back when there is something under them.
4. A. buying, bills, materials, `as=new`: one grey sentence each. Same fix, each with its own line to say.
5. A. road, `as=new`: five tabs over one sentence, and the button that would start it (Found one) is two presses away. Fix: first day with that button on it.
6. A. market, `as=new`: "£0", "about £0", "0% priced by estimate", "0 places", "0 bought, 0 turned down": none shown as nought, and four empty parts. Fix: first day; lines with nothing in them say what they are for.
7. B. drawings, `as=new`: six tabs of an example house open by themselves for a household with no house. Fix: say what it is for, and offer the example as a press.
8. A. a house being considered chosen (P-004): projects, buying, money and the printed plan say "for the house being worked on, not for this one" and stop. Fix: say what listing the work would give, one press back to the house being worked on, and the line that starts it.
9. B. candidates but none chosen: "There is no house to work on yet" while the houses sit in a small list above. Fix: offer them as buttons.
10. B. projects print page with no house or no work: headings Condition and The work with nothing under them, and "not for a house that is not chosen". Fix: the same first-day words.
11. B. handbook, no house: Print the plans opens an empty paper. Fix: only offered when there are plans.
12. A. a house not yet ours (favourite, or offer accepted): projects still says "Today: lift the hall carpet", clear days to do it in, and buying says "Buy now". You cannot do either without the keys. Fix: "First, once it is yours", no timer, no clear days.

## Figures
13. A. money, Over time and the printed plan: "Not in this: about £15,345 of work to the whole house" counts whole-house work again that is already in it as the essentials or day one. Fix: leave out only what no group holds (pure function, test).
14. B. money, Costs: "Likely £37,562" and "At the least £23,854" stand as facts; only £1,645 is confirmed. On the pot the same doubt is written "roughly". Fix: the same word in both.
15. B. money: three totals for "the work" (£37,562, £21,692, £29,717) and nothing says how they agree. Fix: Over time names its total by what it holds, of the whole; the pot already lists what is paid another way.
16. B. market plan: "0 of 3 kinds found. £102 spent", "£0 spent": nought said for nothing. Fix: leave out what is nought.
17. B. drawings, Register, phone: "Not bought yet. A guess" beside a boiler that was serviced and a consumer unit in use. Partly the example (shared).
18. B. (shared) example: building stages come to £40,000 of 5 things when all the open work is £37,562.

## Words
19. B. No place says what a building or buying word means: first fix, strip-out, consumer unit, legal pack, guide, title register, further advance, walk-away, stockpile, road. Fix: a handbook page, Words worth knowing, found by search, linked from where they bite.
20. B. known, one house: "Fin lo Verified", "Fin hi", "Mins Stated", "Fee pct 0%", "Likely buy Estimate": the machine's names. Fix: names a person would use, and the marks for how sure under one heading.
21. B. road, Houses and Side by side: "Misses RV-3: House 1 has at least 2 bedrooms as found". Fix: no code in the warning; it stays on the rules themselves.
22. B. road, Roads: nothing says what a road is. Fix: one line where they are listed.
23. B. projects, All: numbers run 2, 3, 6, 7 with no 1, because things to buy hold the others. Fix: say so, and link to how the order is made.
24. C. money, Costs: "Marked out" means nothing. Fix: "Other ways to look at it".
25. C. handbook, how the work is put in order, phone: "Out of: 5" three times. Fix: a plain list.
26. C. known search line opens with "Hand-0005 HOW TO". Fix if it is mine.

## Sizes
27. A. text at double size, phone: sideways scroll on a job and a project (110), stockpiles (38), amounts (97), second-hand kind and find (21).
28. B. text at double size: Find a house is squeezed to nothing by Found one; the drawing of the house squeezes "The one to chase" to one word a line; the colours in materials run off the right.
29. C. Which house: a wide gap between the name and its arrow, because the list is as wide as its longest name.
30. C. projects, Next: Show all 7 and Indoors only on two lines.

## Shared
31. The example is a house that is lived in, but is written as a favourite with no offer; Second-hand says there is no house; Finding a house chases a first house in September 2026 while the app says January 2027.
