# Projections and Components

Practice with vector projections, orthogonal parts and components in the plane, especially drawing them and telling
the sign of a component. Students answer on the picture itself, by drawing a vector, or with
buttons. Nothing is graded or recorded.

<https://divisbyzero.github.io/calculus-resources/projections/>

## The problems

Each problem is one question, with its own picture: two vectors, **a** and **b**, from the same point *O*. Two cards at
the top choose the mode:

- **Geometric**: drawing, recognizing and comparing, all by eye;
- **Computational**: finding a component, or the coordinates of proj_b a and then of orth_b a, on a grid.

Geometric problems have no coordinates, because the numbers wouldn't be used. (The same questions on a grid can still be
had with `types=grid` in the address, or by a problem's code.) So a problem is either

- **on a grid** (`grid-…` codes): with whole-number coordinates, given, so that students can compute;
- **by eye** (`eye-…`): no grid and no coordinates, so that students reason from the picture (drop a perpendicular).

The vectors are chosen so that the questions are clear. The angle between them is between 22° and 68°, or 112° and
158° (or 90°, for some questions about signs). Neither projection, and neither perpendicular part, is short. The two vectors have clearly different
lengths. And every likely mistake in drawing a projection ends well away from the right answer and from the other
mistakes, so the feedback can say which mistake it was.

**Next problem** (or **New problem**, to skip one) goes through all the types of question in the mode,
in random order, before starting over. Half of the geometric problems are drawing, which students find hardest. No other type
comes twice in a row, if that can be helped.

| Type (in the problem's code) | The student |
| --- | --- |
| `draw`: draw proj_b a, and then orth_b a | is asked for one at a time: draws proj_b a from *O* and checks it; once it is right (or shown), it stays on the picture, and the student draws orth_b a from its tip, so that proj_b a + orth_b a = a |
| `sign`: the sign of comp_b a | chooses positive, negative or zero (a and b are perpendicular a third of the time; the picture then marks the right angle) |
| `which`: which vector could be b | is told that comp_b a is positive, negative or zero, and chooses b from three vectors shown with a |
| `pick`: pick proj_b a, or orth_b a | chooses it from three gray vectors that start at *O* (the others are likely mistakes, such as the projection the other way around, or one pointing the wrong way); for orth, the question recalls that it is usually drawn from the tip of the projection |
| `change`: what changes | chooses how proj_b a or comp_b a changes when b or a is replaced by 2, −1 or −2 times itself |
| `number` (on a grid): compute comp_b a | types it, exactly (`7/sqrt(5)`) or to two decimal places |
| `vector` (on a grid): compute proj_b a, and then orth_b a | types the two coordinates of proj_b a, exactly (`-9/25`) or to two decimal places; once they are right (or shown), the same for orth_b a |
| `longer` (by eye): which projection is longer | chooses proj_b a or proj_a b (one vector is at least 1.5 times as long as the other, and so is its projection, by at least one unit) |

In `draw`, `sign`, `pick`, `number` and `vector`, a and b are exchanged half of the time, to catch always projecting onto the
same vector.

**Drawing a vector.** The student draws the whole vector: they press where it starts and drag to its tip, or click
its tail and then its tip (a faint vector follows the pointer in between). Nothing on the picture says where either
end goes. On the keyboard, the arrow keys move a cursor, Space places the tail and then the tip, and Enter checks.

A drawn vector can be adjusted until it is right: drag either end (each has a ring), or drag the shaft to move the
whole vector. Drawing somewhere else starts over. On the keyboard, Space at an end picks it up, and Space again puts
it down.

**Wiggle room.** A drawn vector counts if its tail and its tip-minus-tail are each within 15% of the length of the
projected vector of the right ones (and at least 0.4 units, two fifths of a grid square).
A typed component
counts if it is within 0.006.

**Feedback.** A wrong drawing of a projection is named when it is one of the likely mistakes:
- pointing the wrong way along the line (the angle is obtuse, or acute);
- the projection the other way around (onto a instead of b);
- the perpendicular part instead;
- a itself;
- a turned onto the line of b, keeping its length.

Otherwise the feedback says whether the vector lies along the line and is too long or too short. The right vector
drawn from the wrong place is named: a projection starts at *O*, and the orthogonal part starts at the tip of
proj_b a. For the orthogonal part it also names pointing the wrong way, drawing a again, and drawing −proj_b a. For a typed
component it names the dot product alone, dividing by |b|², dividing by the wrong length, the wrong sign, and the
length of a. For the coordinates of a projection it names the likely mistakes too, such as not dividing, dividing by |b|
instead of b · b, and subtracting the wrong way for orth, and it says when one coordinate is right.

Each question has hints. On the drawing questions, the second hint also draws the line to project onto on
the picture. After a question is done, or the answer is shown, the
picture shows the answer: the projection, the dashed perpendicular from the tip, and a right-angle mark (and
for a drawing question, the orthogonal part from the tip of the projection).

Notation: proj_b a, comp_b a and orth_b a = a − proj_b a, with
comp_b a = (a · b)/|b| and proj_b a = ((a · b)/(b · b)) b.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, reference or credits), for putting in a frame, for
example a PreTeXt `<interactive iframe="...">`. Under the problem is a small link that opens the same problem in the
full app. Each address below starts with `https://divisbyzero.github.io/calculus-resources/projections/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | both modes, with the two cards to choose |
| `index.html?embed&mode=compute` | only computational problems, without the cards (`mode=geometric`: only geometric) |
| `index.html?embed&types=grid` | all types of question on a grid, with coordinates, without the cards (`types=eye`: only by eye) |
| `index.html?embed&questions=draw,sign` | only the types in these groups: `draw`, `sign` (`sign` and `which`), `pick`, `change`, `number` (compute the component or the projection, or which projection is longer) |
| `index.html?embed#grid-draw-4821` | that exact problem first (`#grid-draw`: any problem of that type first) |

The `mode`, `types` and `questions` settings work in the full app's address too.

## Files

- `js/problems.js`: the vectors and the questions.
- `js/check.js`: checking answers and naming mistakes.
- `js/draw.js`: the picture.
- `js/parse.js`: reading a typed number, such as `7/sqrt(5)`.
- `js/vec.js`: vectors in the plane.
- `js/app.js`: the page.
- `js/embed.js`, `js/rng.js`: the same files as in the other apps.
- `tests/problems.test.mjs`: tests that need only Node: `node projections/tests/problems.test.mjs` (300 seeds of
  each kind by default; give another number to change it).
