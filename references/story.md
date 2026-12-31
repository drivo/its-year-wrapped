# The story file

```json
{ "title": "Your 2026", "lang": "en", "dots": 1248, "bpm": 128, "scenes": [ ... ] }
```

- `dots`: how many things you counted, 200 to 4,000. If the real count is outside, change the unit (hours instead of calls) and say on screen what a dot is.
- `lang`: how numbers are written (`it` gives 1.248, `en` gives 1,248).
- `channel`: where the film goes, for example `"linkedin"`. It gives the shape of the page, see [channels.md](channels.md). `--for` on the command line wins over it.
- `bpm`: used when there is no `--beats` file.

## Every scene

| Field | Meaning |
|---|---|
| `type` | see below |
| `page` | background role from the kit: `ink`, `paper`, `main`, `accent`. Change it at almost every cut |
| `beats` | length. At 130 bpm a beat is 0.46 s. 5 to 7 is normal, 3 the minimum |
| `text` | lines, top to bottom: a string, or `{ "t", "size", "at", "out", "slot", "color", "count" }` |
| `stats` | up to three big numbers side by side: `[["80","teammates"],["34","clients"]]`, from beat `statsAt` |
| `energy` | how hard the dots dance: 1 normal, 0.5 for a quiet passage |
| `burst` | `true`: the dots explode on the way in. Once per film, on the drop |

Text lines: `size` is `huge`, `xl`, `l`, `m`, `s`, `xs` or pixels of a full 1080 x 1920 page (the other shapes scale them down); `at` is the beat it enters (by default one line per beat); `out` the beat it leaves; two lines with the same `slot` share a place, one after the other; `*stars*` or `"color": "hi"` give the highlight colour; `"count": true` makes the number run up. A line that is too long is made smaller, and the check tells you.

## Time to read

The person watching does not know the text. What gets away is always the last line of a page, because it lands late and the cut comes at once.

- After its last words a page needs about a second, up to 1.7 s for a long line. The check measures it and says how many beats are missing.
- The pause is made of beats added at the end of the scene: the words stand still, the dots keep dancing, the song goes on.
- One or two beats are enough. A pause on every page, or a long one, makes the film heavy.
- No pause where speed is the point: names of a `words` scene, ribbons of a `wall`, the title. More beats there only make the names slower.
- When you change the length of a scene, everything after it moves along the song. Look again at what falls on the drop and on the quiet part, and take a beat away elsewhere if a big moment has moved.

## Scene types

| Type | Picture | Extra fields |
|---|---|---|
| `ball` | all the dots pressed in a trembling ball. The opening | |
| `wave` | a halftone sea. Good for the title, after a `burst` | |
| `bars` | one column per month, one dot per thing | `values`, `labels`, `highlight: { "bar": 5, "count": 14 }` |
| `shape` | the dots fill a figure | `shape`, `count` (how many dots take part, the others rest on the floor) |
| `groups` | one cluster per company, team or repo | `groups` (how many) or `sizes` (dots in each) |
| `rings` | the first set in the middle, the others around it | `sets: [12, 80, 34]` |
| `words` | a shape, and words that go by faster and faster | `words`, `slow` (how many can be read), `shape` |
| `wall` | ribbons of names that run across the page in opposite directions, pushed by the beat, each behind its own dot. Best with 20 to 60 items | `items` |

Shapes: `person`, `heart`, `flask`, `factory`, `code`, `rocket`, `bulb`, `star`, `globe`, `check`, `bolt`, `chat`, `mark` (the company's own symbol, from the kit), or your own: `{ "box": [0,0,100,100], "paths": [ { "d": "M...", "tone": "lit" }, { "d": "M...", "tone": "dot" } ] }`.

In a `wide` film the picture sits to the right of the words, and the ribbons of a `wall` still cross the whole page.

On a `wall`, a line with `"at"` 2 or later does not sit at the top: a band sweeps in over the ribbons on that beat and the line lands on it, as large as the page allows. One to four words a line, two lines at most:

```json
{ "type": "wall", "page": "main", "beats": 9, "items": ["Voice agent", "Churn radar", "..."],
  "text": [ { "t": "Do you ever", "at": 6 }, { "t": "*sleep?*", "at": 6.5 } ] }
```

Leave the band at least three beats, and the ribbons at least four before it. Under the band the ribbons brake to a fifth of their speed and never stop.

The last scene can carry `"sign": { "name": "Alex Doe", "note": "Happy 2027", "at": 5 }`: name, closing words and the logo of the kit.

## An order that works

Greeting (2 beats), title on the explosion, the big number month by month, people, companies, tools at full speed, the hard part, thanks to the team, what was tried, the wall, one sentence to take away, signature.

## The words

- Someone else is telling the person their year: "you", never "I". Warm, a bit cheeky, short.
- One idea per scene. A number, then the wink: "16 in a single day. Lunch break: safe."
- Turn problems into challenges and give the credit to the team.
- The last sentence is not a number. It is what changed. Ask the person for it: it is always better than yours.
- Balance the lines: about the same length, and never a longer line in a smaller size under the others.
- Items on a wall: two or three words, understandable to someone outside the trade.
