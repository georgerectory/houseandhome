# The area map: is a house here worth saving?

2 January 2027. A plan: nothing here is built. It is stage 12 of
`docs/PLAN.md`, in eight steps, and adds to Finding a house rather than
starting something beside it.

Every distance, limit and place in this file is an example. The
household's own are rows in the database and are never written here.

## What it is for

One question, asked of any spot on a real map: **would a house here be
worth saving, and why?** Three ways to ask it:

- **Look.** Scroll about, zoom in, turn on a layer, tap a village.
- **Give it a house.** A postcode or a link. It finds what can be found,
  asks a handful of short questions, and says keep it, look again or
  leave it, with the reasons.
- **Ask what would do.** "Out here, what would a house have to be?"

The rule at the centre of it is the owner's: **the further a house is from
the places that matter, the better it has to be.** A downstairs bathroom
ten minutes away is an irritation. An hour away it is a reason to stop.

## What was tested before planning

Done on 1 and 2 January 2027. What failed is as useful as what worked.

| Question | How | Answer |
|---|---|---|
| Does today's score notice distance? | 42 houses already judged, scored as they are now | Hardly. A plain house at ten times the distance loses four points in a hundred, because distance is one item in an average |
| Which formula? | Three ways of making distance count, 60,000 made-up houses each | Raising the weight of a flaw with distance is the obvious way and is **wrong**: in 6 cases in 100 a better house scored lower, and in 55 a flaw cost less far away. Multiplying the finished score punishes a perfect house. **Multiplying only the flaws** did neither, ever |
| Does it agree with the owner? | The 20 houses kept and the 11 dropped for what they were. Take one of each: how often does the kept one score higher? | 82 times in 100 today, 91 with the new one. Without the four dropped for distance itself, 84 and 90. Small numbers: the true figure could be 80 to 99. Good enough to begin, not to stop looking |
| Where is the line? | The same houses, a line at 65 | 15 of the 20 kept are above it, 9 of the 11 dropped are below it |
| Can it change as a finger moves? | 480,000 squares, 20 layers each, all worked out and painted again | 19 thousandths of a second. The map stayed at 60 pictures a second while moving, on a machine with no graphics card. A real phone is still to be tried |
| Hexagons or squares? | 52,000 hexagons drawn as shapes | A second and a half to appear. A painted grid is quicker and finer, so: a grid |
| Can a computer tell a valley? | Ground heights, 22 places to tune on, then 18 it had never seen | The textbook method got 14 of 22. Comparing a place with the ground 1 km and 3 km round it got 15 of 18 unseen: every valley, all flat land, half the hilltops. So it says the figures ("hills rise 250 m above it") and uses the one word only when it is sure |
| Can we work out drive times ourselves? | 159,000 real roads, speeds by class of road, out to 70 places with minutes on record | Yes, in 25 seconds, telling nobody. 93 in 100 agree within 10% or five minutes, with no tuning |
| Are the minutes on record right? | The same 70 against a ruler | **Probably not.** They fit a straight line almost perfectly, which real roads never do, so they look like estimates. They are replaced, not trusted |
| Would compass rings do? | 1,381 settlements, rings by ruler against rings by road | No. Within an hour, **one place in five lands in the wrong ring**. Places across an estuary are 20 minutes further than they look |
| How long does the whole area take? | 130,000 squares of 250 m, each given its minutes | A tenth of a second, once the roads are worked out |
| Do the outside sources answer? | Asked each one | Roads, names, built-up areas, heights, schools, protected places, noise and satellite: yes. Flooding is still to be tried |
| How big is the map engine? | MapLibre 6, compressed | 410 KB, fetched only when the map is opened |
| How good is the earlier review of places? | The rows | 73 villages and towns with minutes, notes and prices, and **no pin on any of them**. They cover the far side of the search only. The near side has to be made |
| How full is a house's record? | The same 42 | 29 to 46 in 100 of what we ask is known. Most of the rest is about the *place*, which a map can fill in by itself. That is the largest single gain here |

## The screen

Finding a house gains a tab, **Map**. Full screen on a phone.

**What is always there.** The map. A search box ("Postcode, place or
link"). One button for layers. One for where home is. The sheet at the
bottom. Nothing else floats.

**The sheet** has three heights: a strip (one line: the name and the
number), half (the reasons), full (everything). The map keeps the chosen
spot in the part that can still be seen when the sheet moves. On a wide
screen it is a column on the left, and the layers a column on the right,
each folding away.

**Moving.** One finger slides, two fingers pinch at the point between
them, two fingers turn it and tilt it, a double tap goes in, a tap with
two fingers comes out. It carries on gliding when let go. A mouse wheel
zooms where the pointer is. Arrow keys and + and - do the same. Turning
can be locked, and one press puts north back at the top.

**What shows at which closeness.** A map is unreadable when it shows
everything at once, so each thing has its range:

| Closeness | Shows | Hidden |
|---|---|---|
| The whole area | The wash of the score, distance rings with their minutes on the line, towns, motorways, the coast, houses gathered into numbers | Villages' names, schools, streets |
| A few villages | Each settlement's outline and a mark for its kind, rivers, hills in shade, the wanted things, each house with its number | Small lanes, shops |
| One village | Streets, paths, pavements where known, school, shop, pub, station, flood and noise edges, the walk drawn from the house | The wash fades out: it means nothing at this size |
| One house | The satellite picture, plots, the road in front, which way it faces, what is behind it | Rings |

**Backgrounds:** plain (quiet, pale, made for putting colour on), hills,
satellite, satellite with names. Plain in light and dark.

**Colour.** One wash at a time, never two mixed: the score, or one layer
such as noise. Everything else is a line, a hatch or a mark. The score is
a single colour from pale to strong, with its number written on each
settlement, so nobody has to judge it by eye and colour blindness costs
nothing. Places that break a fixed rule are hatched grey, not red. On the
satellite picture a wash hides the photograph, so it becomes outlines. A
bar sets how strong the wash is; it starts at half.

**The layers list** is in groups (For us, Getting about, Land, Peace and
risk, Daily life, Money), each with one line saying what it is, its date,
and a switch. Pressing the name makes it the wash. A layer with no data
for the spot on the screen says so and is not drawn as if all were well.
Three sets to start from, one press each: **Living there**, **Peace and
quiet**, **Can we walk?**

**Tap anywhere** and within a second: what kind of place, how far and by
which road, the land it sits in, three things for, three against, and
"Out here a house needs to be..." in plain words. Tap a second place to
set them side by side.

**For anyone who cannot use a map** the same answers are a list: places
in order of score, filtered by minutes and kind, each opening the same
sheet. It is a button on the map, and what a screen reader meets first.

**When something is missing.** No signal: the plain map and every score
still work from what is kept on the device; only the satellite picture
goes, and says so. Nothing reviewed there: "Not looked at yet", never a
zero. Example data says it is an example.

## Distance

**Minutes, not miles.** A ring drawn with a compass is wrong: a mile along
a main road and a mile of lanes are not alike. The rings are shaped by
the roads, like the edge of a puddle. True circles are there as a
separate, faint layer, because they are useful for "as the crow flies".

**More than one place can matter.** Home first. Then any others the
household names: family, work, a station. Each has a weight and its own
shape: some matter less with every minute, some only need to be under a
limit ("within 45 minutes of a station" is met or it is not). The place
with the strongest pull sets the multiplier; the others are wants.

**When.** Roads are timed for an ordinary daytime. Two more are kept for
each settlement: weekday morning, and Saturday. The card says "55
minutes, 70 on a weekday morning" when they differ by ten or more.

**How it is worked out.** Once, by our own sums, over the Ordnance Survey
road network, out from each place that matters, with a speed for each
class of road in and out of a built-up area, and time lost at junctions
and in settlements. The speeds are then put right against 20 journeys
looked up by hand, chosen to be awkward: across water, through a town,
along a valley. The times already on record are no use for this (see the
tests). Nobody is told where home is. It is done again only if home moves.

## How a house is scored

Two answers, never mixed: **fit** and **money**. That rule stands. This
plan changes only fit. It has three parts, each shown with its own
number: how far, the place, the house.

**Each thing we care about** has a weight (0 to 10) and is somewhere
between as wanted (0 missing) and as bad as it gets (1 missing).

```
flaws  = sum of (weight x how much is missing) / sum of weights known
fit    = 100 - 100 x flaws x M(distance) - C(distance) + extras (10 at most)
```

kept between 0 and 100. `M` is how much harder a flaw counts. `C` is what
distance costs by itself. Distance is given as a share of the furthest the
household would go, so the shape stays true if the limit changes.

| Share of the limit | M | C | A perfect house | Flaws it may have and still be saved |
|---|---|---|---|---|
| Up to 15% | 1.0 | 0 | 100 | 35 in 100 |
| 35% | 1.25 | 3 | 97 | 26 |
| 50% | 1.6 | 8 | 92 | 17 |
| 70% | 2.2 | 18 | 82 | 8 |
| The limit | 3.0 | 35 | 65 | none |

Straight lines between. At the limit only a house with nothing wrong is
worth saving, which is what a limit ought to mean.

**The same house, five places.** One bedroom short, the only bathroom
downstairs, a main road in front, all else right: 19 in 100 of the weight
is missing.

| At | It scores | So |
|---|---|---|
| 15% of the limit | 81 | Save it |
| 35% | 73 | Save it |
| 50% | 62 | Look again |
| 70% | 40 | Leave it |
| The limit | 8 | Leave it |

**65 and over: save it. 50 to 64: look again, and it says what would
change its mind. Under 50: leave it.**

### Kinds of flaw

| Kind | Examples | How it counts |
|---|---|---|
| Ends it | A fixed rule is broken | The verdict is leave it, whatever the number, naming the rule |
| For ever | The road in front, the distance, no light at the back, a neighbour's wall, flooding | In full, and multiplied |
| Can be put right, for money | No bathroom upstairs, one bedroom short with room to add, a dated kitchen | Four tenths of it here, for living with it meanwhile, multiplied; its cost goes to the money answer. All of it here until we know there is room and permission to put it right |
| A matter of taste | Decoration, a tired garden | Not here at all |

**Extras** are what nobody would miss and we would love: a view, a
workshop, the wanted school on foot in the next village. Up to ten points
in all. They are not multiplied, and never rescue a house that breaks a
fixed rule.

**Nothing counts twice.** Distance leaves the list of ordinary criteria
when this arrives. Road noise and "faces a main road" are one thing with
two sources, and the worse is taken. A hamlet has no shop: that is said
once, under daily life, not again under the kind of place.

**What is not known** is left out and never guessed. The answer then comes
as a span, worked out with every unknown at its best and at its worst:
"71, somewhere from 58 to 84. The bathroom would settle it." A span that
crosses a line is never given as a verdict: it says what to find out.

### Limits by distance and by kind of place

Besides the multiplier, each ring can hold limits, and so can each pairing
of ring and kind of place. They are rows the owner can move, shown as a
grid: rings down the side, kinds of place along the top. Each square is
one of four things:

| Square | Means |
|---|---|
| Welcome | Nothing extra |
| If | Only with what is listed: "a large village, if there is a shop on foot" |
| Rarely | Ten points off, and it says so |
| No | It ends here |

An invented example of four rings:

| | Hamlet | Village | Large village | Market town | Large town |
|---|---|---|---|---|---|
| Near | Welcome | Welcome | Welcome | Welcome | Rarely |
| Middle | If: 10 minutes' drive to a shop | Welcome | Welcome | If: the edge, not the centre | No |
| Far | If: a view, and no main road | If: a shop or a pub on foot | Welcome | If: detached with a real garden | No |
| Edge | No | If: everything wanted is there | If: everything wanted is there | No | No |

And musts that begin at a distance: "past the middle ring: a bathroom
upstairs, or a place for one", "past the far ring: never on a main road".

**Trying a change.** Each limit and weight has a slider beside the map.
Move it and the whole area repaints, and a line says what it did: "Four
of your saved houses would now fail." Nothing is kept until Keep is
pressed, and what is kept goes to the owner as a draft, confirmed in
conversation, as every rule in Finding a house is.

## What kind of place is it?

Worked out from measured things, not from what it calls itself, then
checked by eye for every settlement we might live in.

| Kind | People | What tells it apart |
|---|---|---|
| On its own | Under 20 | A farm or a few houses, no name board |
| Hamlet | 20 to 150 | Houses, perhaps a church, no shop or pub |
| Small village | 150 to 500 | One or two of: pub, church, hall, school |
| Village | 500 to 1,500 | Three or more of those, or a shop |
| Large village | 1,500 to 5,000 | Shop and school and a doctor or a bus every hour |
| Market town | 5,000 to 20,000 | A centre with a street of shops, a supermarket |
| Large town | 20,000 to 75,000 | Several centres, estates round it |
| City | Over 75,000 | |
| Suburb | Any | Built up without a gap to a larger place |

People alone do not decide: a village of 800 with nothing in it is a
small village to live in, and the card says why it moved. Official
classes (urban, larger rural, smaller rural, nearer or further) are kept
beside ours to check it by.

**What else is known of each place**, one line each on its card: where it
sits (valley, hillside, hilltop, flat, coast, riverside), how old most
homes are, listed buildings for every hundred homes, a conservation area,
how much was built in ten years and what is coming, the main road through
the middle or round the outside, station, buses, shop, pub, school,
surgery, signal, internet, what houses sell for, how often they come up.

**And what it is like**, which no data set knows: three sentences, written
once from a dated source or from the owner having been there. "Been there,
7 out of 10, too many parked cars" beats every layer on this map, and is
marked as the owner's.

The 73 places already reviewed are the start: each gets a pin, keeps its
notes and its sources, and has the gaps filled. The near side of the
search is then reviewed in the same form, nearest first, perhaps 150
places, mostly by the computer.

## The land

From ground heights every 50 metres (every metre, close in), for any spot:

| Said as | Worked out from |
|---|---|
| "In a valley, hills 180 m above" | How high it stands between the lowest and highest ground within 3 km: under three tenths, with 50 m or more above it |
| "On a hill, with open ground below" | Over seven tenths at 3 km and more than half at 1 km. Right only half the time in the test, so it needs a second sign: how far can be seen |
| "On a slope, facing south" | Steepness and direction within 100 m; over 6 degrees is mentioned, for the garden and the drive |
| "Flat" | Less than 45 m between low and high within 3 km |
| "Rolling" | 45 to 120 m, and many small rises rather than one |
| "By the sea" | Minutes on foot and by car to the high water line, and whether it can be seen |
| "By a river" | Minutes on foot; height above the water, beside the flood layers, so the good and the bad of it are said together |
| "Loses the sun early" | Hills to the south and west, and the hour the sun goes behind them in December and June |
| "Woods", "open fields" | What covers the ground within 500 m |

Far views, big skies and shelter are things people love, and things they
disagree about. So the land is described for everyone and scored only
where the household has said what it likes.

## Walking, and whether it is pleasant

"Half a mile to the school" says nothing if half of it is a fast road
with no pavement. Every walk is found along real roads and paths, and
each stretch counts for its length times how it feels:

| Stretch | Counts as |
|---|---|
| A path or a track away from traffic | 1.0 |
| Pavement, 30 mph or under | 1.0 |
| Pavement beside a road of 40 or more | 1.3 |
| A quiet lane, no pavement | 1.4 |
| A busier road with a verge to step onto | 2.0 |
| A busier road, no pavement, no verge | 4.0, and the walk is marked "not one you would choose" |
| A main road at the national limit, no pavement | Not a walk. Another way is looked for, and if there is none, it says so |
| Dark, no street lights | 1.3 more after sunset, shown apart |
| Steep | Slower, by the usual hill walker's sum |

"Busier" is more than about 240 vehicles an hour, the figure used in
England to judge walks to school. The answer is **comfortable minutes**
and the worst stretch in words: "14 minutes to the shop, six of them along
the B road with no pavement." The worst stretch is drawn thick on the map.

Something on foot is worth full marks to ten comfortable minutes and
nothing at thirty, falling evenly. Two speeds: a grown-up, and somebody
with a pushchair or a small child.

**The weak point, said plainly:** nobody publishes where every village
pavement is for nothing. The Ordnance Survey's free roads leave pavements
out, and the volunteers' map is patchy in the countryside. So a stretch is
*known*, *likely* (inside a 30 limit in a built-up area) or *not known*;
not known is drawn dashed, and for a house being considered it becomes one
of the questions, with the satellite picture open at that spot.

## What we want nearby

A want is a row: what, how reached (on foot, by car), how near is good,
how near is too far, whether the next village will do, how much it
matters, and whether it is a want, an extra or a must. To start with, all
of them the owner's to change:

- **A school of the kind asked for.** The official register gives each
  school's stage, whether it is a faith school and which, its age range
  and its place. It looks in the settlement and in its neighbours. On
  foot and pleasant is an extra worth up to six points; by car under ten
  minutes, up to two. The card names the school, says whether a walk is
  pleasant, and says what it cannot promise: living near is not a place
  there. How each school chooses is linked and dated.
- **Shop, pub, café, surgery, chemist, post, petrol, supermarket.** Opening
  and closing happens; anything older than a year is marked to check.
- **Station,** with how many trains an hour and to where.
- **A walk from the door:** minutes to a footpath, a wood, open country,
  water, without a road with no pavement.
- **People who matter,** as places with a weight, never with a name on
  the map.

**Not wanted nearby** works the same way round: main road, railway,
airfield path, sewage works, pylons, quarry, poultry sheds, a big site
with permission to build, late-night venues. Nearness is the flaw, and it
fades to nothing with distance.

## The layers

Free and official first. Each is kept with its date and its licence, and
goes stale on a date of its own.

| Layer | From | Fineness | Renewed |
|---|---|---|---|
| Roads, their class | Ordnance Survey Open Roads | Every road | Twice a year |
| Names and kinds of settlement | OS Open Names | Every named place | Twice a year |
| Edges of built-up areas, with people | OS Open Built Up Areas, census | Outlines | Yearly |
| Official urban and rural class | Office for National Statistics, 2021 | Small areas | With the census |
| Postcode to a pin | Code-Point Open, kept by us | Middle of a postcode | Quarterly |
| Ground heights | OS Terrain 50; Environment Agency 1 m close in | 50 m, 1 m | Rarely |
| Rivers, coast, woods, green space | OS Open Rivers, Boundary-Line, Open Greenspace | Outlines | Twice a year |
| Protected country, conservation areas, listed buildings, ancient woods | planning.data.gov.uk | Outlines, points | Quarterly |
| Flooding: rivers and sea, surface water | Environment Agency, the 2025 national assessment | 10 m or better | Quarterly |
| Flood zones for planning | planning.data.gov.uk | Outlines | Quarterly |
| Noise: road and rail | Defra maps, round 4 | 10 m; main roads only, so a busy lane is missing | Every five years |
| Traffic counts | Department for Transport | Main roads all, lanes a sample | Yearly |
| Schools | Get Information About Schools | Every school | Monthly |
| Stations, stops, buses an hour | National stop register and timetables | Every stop | Quarterly |
| Shops, pubs, cafés | Food hygiene register, OpenStreetMap | Points | Quarterly |
| Surgeries, chemists, dentists | NHS | Points | Quarterly |
| Internet and signal | Ofcom | Postcode | Twice a year |
| Gas, drains, oil country | Energy certificates nearby, suppliers' maps | Postcode, a likelihood | Yearly |
| Homes: age, size, council tax band | Valuation Office | Small areas | Yearly |
| Sold prices, how often homes come up | Land Registry, kept in `market_stats` | Postcode | Monthly |
| Crime | police.uk | Near a street, smudged on purpose | Quarterly; shown as against similar places, never as a map of dots |
| Radon, clay that moves, old mines | British Geological Survey, free parts | 1 km | Rarely; "ask for the search", never a verdict |
| Planning applications, large sites | planning.data.gov.uk where a council gives them | Uneven | Monthly; says which councils do not |
| Dark skies, aircraft | Published maps | 1 km | Rarely |
| Walks, footpaths | OpenStreetMap, council path maps | Lines | Yearly |
| Our own: pins, notes, been-there marks | The database | | As made |

**Satellite.** Esri's World Imagery: sharp enough to see a hedge, free
for two million squares a month with a free account, then 15 cents a
thousand. We would use a few thousand. It needs a key, which lives in the
database and is given only to somebody signed in. Its terms do not allow
keeping the pictures, so there is no satellite without signal. Looking at
a spot tells Esri that somebody looked there, so it is a background that
is chosen, not the one it opens on.

**Everything else is ours.** The plain map and every layer are cut once to
the area we need and kept in a private store, so the map works with no
outside service, nobody sees where we are looking, and nothing stops
working when a free service closes.

## Adding a house by talking

In conversation with Claude from the first step; in the app, with the same
questions as buttons, from step 7; by asking Ada once she exists. One
piece of code works out the answer for all three.

1. **Which house.** A postcode, an address or a link. Already known, and
   it opens what we have. A postcode is a middle, and in the country can
   be half a mile out, so it shows the pin on the satellite picture and
   asks: "Is this it?" Drag to put it right.
2. **What can be found** is found: everything the map knows of the spot,
   the one page that was sent, the energy certificate, what it sold for.
   Each with where it came from.
3. **A first answer at once**, as a span: "Somewhere from 48 to 81."
4. **Questions**, one at a time, biggest first. Each has buttons, "Don't
   know", and a place to say more. It always asks the one whose answer
   could move the verdict furthest, and **stops as soon as no answer left
   could change it**. Most houses should take four to seven, never more
   than twelve, and about two minutes.
5. **The verdict**, and one press: save it, look again, leave it. What was
   said is kept word for word with it.

**The questions it can choose from.** Marks out of ten come with words, or
one person's six is another's eight:

| Question | 2 | 5 | 8 | 10 |
|---|---|---|---|---|
| The layout? | Would need walls moved | Works, with one room in the wrong place | Flows, small grumbles | As we would have drawn it |
| How does it feel? | Would not want to come home to it | Fine | Want to see it | Cannot stop thinking about it |
| The front, and the road? | Lorries past the window | Steady traffic, set back | Quiet, some passing | Nobody passes |
| Light and outlook? | Dark, or a wall | Ordinary | Bright, green behind | A view |
| Outside? | A yard | Enough to sit in | A real garden | Everything we wanted, and room |
| Inside, as it stands? | Strip it out | Dated, liveable | Move in, change slowly | Nothing to do |

And the plain ones, asked only when the page does not say: where are the
bathrooms? Could one go upstairs? Is a bedroom really a bedroom? Parking?
Could you walk to the village from the front gate, and would you? Anything
next door? Then always the last two: **what is the best thing about it?
What is the worst?** in their own words, each matched to something the map
or the list already holds, or kept as a new reason.

**What the verdict looks like** (invented):

> **Look again: 62, from 55 to 70.** Half way to your limit, a large
> village in a valley.
> **For it:** a big garden; the school you want is 11 pleasant minutes'
> walk in the next village (+5); the village has a shop and a pub.
> **Against it:** the B road in front (-16 here, -10 if it were near home);
> the only bathroom is downstairs (-11 here, -7 near home); three bedrooms
> (-8 here, -5 near home); the distance itself (-8).
> **What would change it:** room for a bathroom upstairs makes it 69 and
> worth saving. Ask the agent, or look at the plan.
> **Money:** not worked out yet. That is a separate answer.

It never says "you can afford this", never hides a broken rule behind a
good number, and does not argue: a house can always be saved anyway, and
the reason is kept. That is how the sums learn.

**Learning.** When the owner's verdict and the number disagree it is
written down. At ten disagreements Claude brings one proposal, tried on
every past verdict, showing which houses would change sides. Weights never
move by themselves.

## Where it is kept

Few new tables. Each has the usual guards and a test, as the
`change-the-schema` skill says.

| What | Where |
|---|---|
| A settlement, its pin, minutes, kind and facts | `places`, which gains the missing kinds (hamlet, city, suburb), an outline and a date looked at |
| Places that matter, rings and their limits, the grid of ring and kind, wants | One new table of area rules, each row with its kind, its figures, its trust and a reason when it is closed |
| Schools, shops, stations and the rest | Not the database: a file for each kind in the private store, made by the same tool as the map |
| What a house is like | `listing_facts` and `criteria`, as now. Each fact says where it came from, and what the owner says beats what a map says |
| The verdict | `ra_appraisals`: a new row each time, never changed, with the version of the rules it used |
| Prices of a place | `market_stats` |
| The map's own files | A private store in the same Supabase project: the plain map, hills, the grid, the points. About 150 MB, and read only when signed in |

**Who may write.** Finding a house is changed in conversation, and stays
so. A house added in the app goes to the inbox with its answers; its pin
appears at once, hollow, marked "noted", and fills in when Claude has
filed it. The verdict does not wait for that: it is worked out on the
device.

**The grid.** Squares of about 250 metres, one small number for each layer
in each, about ten megabytes before squeezing and two or three after. A
layer is fetched when it is first wanted, then kept on the device.

**One way of working it out.** The sums live in a new file beside the
other house-finding sums in `app/engine/road-ahead`, used by the map, the
card and the verdict. The database's own `brain_score` is changed in the
same step, so a score asked for in chat is the same number; the parity
check compares the two.

## Kept private

- No real place, limit, pin or route is in this repository, in a page's
  address bar or in a file the public site serves. The map's files are
  behind the sign-in.
- Finding a postcode, a drive time or a walk is done by our own sums. Only
  the satellite picture and the page the owner sent are ever asked of
  anybody else.
- Home is drawn as a house with no address, and can be hidden in one press
  before showing anybody the screen.
- Anyone who is not signed in gets an **invented valley**: a made-up coast,
  river, hills, nine settlements, five houses, drawn by our own code. It is
  also what the tests run on, so it holds every odd case below.

## Odd cases, each with its answer

1. A postcode's middle is over the river from the house: ask, and let the
   pin be dragged.
2. A new postcode we do not have: say so, and ask for a tap on the map.
3. Two places with one name: both, with their nearest town.
4. A house on a boundary, half in a flood zone: the worse, and say half.
5. A bridge closed for a year; a ferry; a toll: a road can be marked shut
   with a date.
6. The next village is near but over a hill with no path: on foot is along
   real paths, so it says no.
7. The wanted school has closed, or opens next year: its dates are in the
   register; neither counts as open.
8. The school is over the county line: counted, and said.
9. Flood data says no, the owner saw a tide mark: the owner's eyes win for
   that house.
10. A bypass opened last year and the noise map is older: show the date.
11. Two houses at one postcode: two pins, side by side.
12. A house with no number, a plot, a barn to convert: the pin is the fact.
13. Sold, or price cut: the pin changes, the old verdict stays as it was.
14. Home moves: one row changes, minutes are worked out again, old verdicts
    say which home they used.
15. The two of us disagree: two marks, both shown, neither averaged away.
16. Just outside the limit but perfect: shown past the edge, "outside your
    limit", never hidden.
17. Just inside a line by one point: the span is shown, and it says how
    close it is.
18. Nearly nothing known: no number at all, only the questions.
19. Phone in the sun, at a viewing, one bar of signal: large print, the
    kept map, answers saved and sent later.
20. A very wide or a folded screen; text at twice the size; turning off
    movement: the sheet, not the map, gives way.
21. No graphics in the browser: the list, with a still picture of the area.
22. A layer fails to load: the rest carry on; the score says what it lacks.
23. The satellite allowance runs out or the key is refused: plain map, and
    one line saying why.
24. A place reviewed two years ago: its card says so, and it is next in the
    list to look at again.
25. Nobody has told it what we want yet: the map works, with no wash.

## The eight steps

Each can be used when it is finished, and the first three need nothing from
the owner.

| Step | What | Done when |
|---|---|---|
| M1. The sums | The formula, rings, grid and wants, tried on invented houses and on past verdicts; `brain_score` to match | A better house never scores lower and a flaw never costs less further away, over 100,000 tries; at least as good on past verdicts as in the test above; each verdict shows its working |
| M2. The files | The tool that fetches, cuts and builds the map's files, with a date and licence on each; the private store | It can be run again from nothing in under half an hour; the files refuse anyone not signed in; 40 known places come out right |
| M3. Distance | Minutes to every square, rings, weekday morning | Within 10% or five minutes for 18 of 20 journeys looked up by hand, half of them awkward ones; every place on record then has its real minutes, with the old figure kept in the note |
| M4. The map | The tab, backgrounds, moving, the sheet, layers, the list, the invented valley | It opens in two seconds on a phone, moves at 50 pictures a second or better on a real iPhone, and works by keyboard and with VoiceOver |
| M5. Places | Kinds of place, land, facts; the 73 pinned; the near side reviewed | Every settlement inside the limit has a kind, a pin and a date; 50 checked by eye, 45 right |
| M6. On foot, and wants | Walks, comfort, schools, shops, stations | 20 walks looked at one by one on the satellite picture: 18 described as a person would |
| M7. Adding a house | Postcode to verdict, the questions, in conversation and in the app | Ten real listings in two minutes each; seven questions or fewer for eight of them; the owner agrees with eight |
| M8. Trying changes | Sliders that repaint, what would change sides, side by side, houses on one map | A change shows within a tenth of a second and nothing is kept without a press |

**Order.** M1 first: it improves every score already on record, with no
map at all. M7 works in conversation as soon as M1 to M3 are done.

**What it costs.** Nothing each month within the free allowances. It adds
about 150 MB to a store that allows a gigabyte.

**What only the owner can give**, all of it on the map itself when M4 is
up: which places matter besides home; the furthest each kind of house may
be; the grid of rings and kinds, moved from a first draft; and a free Esri
account for the satellite picture.

## What it will not be

- Not a portal. It does not look for houses or visit sites by itself. One
  page is read when it is sent.
- Not forty switches. A layer that changes no verdict and is not opened in
  two months is taken out.
- Not a live traffic map, a route finder for the car, or a place to keep
  photographs.
- No single magic number without its reasons, and no green tick on a house
  with a broken rule.

## Where this came from

Read on 1 and 2 January 2027, from summaries of each page unless it says
tested.
Prices and terms are to be read again before M2 and M4.

- Map engine: [Protomaps on PMTiles and
  MapLibre](https://docs.protomaps.com/pmtiles/leaflet); a [2026 study of
  map drawing on weak devices](https://arxiv.org/pdf/2602.23660v1); speed
  tested here.
- Satellite: [Esri's static basemap
  tiles](https://developers.arcgis.com/rest/static-basemap-tiles/).
- Walking: [Walk Score's
  method](https://www.walkscore.com/methodology.shtml): full marks to five
  minutes, none after thirty. Ours is to ten, for the country. [Walked
  routes to school](https://shropshire.gov.uk/committee-services/documents/s34191/Appendix%20C%20-%20Road%20Safety%20GB%20Assessment%20of%20Walked%20Routes%20to%20School%201.pdf):
  240 vehicles an hour; no pavement is not by itself unsafe.
- Kinds of place: [ONS rural and urban classes,
  2021](https://www.ons.gov.uk/methodology/geography/geographicalproducts/ruralurbanclassifications/2021ruralurbanclassification).
- Land: [Topographic Position
  Index](https://cran.r-project.org/web/packages/landform/index.html),
  improved on here.
- Combining scores: [Esri on overlay
  methods](https://doc.esri.com/en/arcgis-pro/latest/help/analysis/spatial-analyst/suitability-modeler/overlay-methods.html),
  on why an average lets a good thing hide a bad one.
- Noise and flooding: [Defra round
  4](https://www.data.gov.uk/dataset/38b1444f-47a0-42ca-a358-0d145fcf7d5c/road-noise-all-metrics-england-round-4),
  [the 2025 flood
  assessment](https://www.gov.uk/guidance/updates-to-national-flood-and-coastal-erosion-risk-information).
- What a main road does to a price: [0.18% to 0.55% for each
  decibel](https://eprints.soton.ac.uk/id/eprint/191013/), in Birmingham.
- People overrate a bigger house and underrate the
  journey: [Stutzer and
  Frey](https://wwz.unibas.ch/fileadmin/user_upload/wwz/00_Professuren/Stutzer_Politische_Oekonomie/Publications/Stutzer_Frey_CommutingStress_SJEa.pdf).
- Regrets: [HomeOwners Alliance, over a third of
  owners](https://www.mortgagesolutions.co.uk/news/2025/07/02/more-than-a-third-of-uk-homeowners-have-regrets-about-house-purchase/).
- Sheets on a phone: [Nielsen Norman
  Group](https://www.nngroup.com/articles/bottom-sheet/).
