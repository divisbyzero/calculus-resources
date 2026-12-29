# Projections and Components

Practice with vector projections, orthogonal parts and components in the plane, especially drawing them and telling
when a component is positive, negative or zero. Students answer on the picture itself, by drawing a vector, or with
buttons. Nothing is graded or recorded.

<https://divisbyzero.github.io/calculus-resources/projections/>

## The problems

Each problem shows two vectors, **a** and **b**, from the same point *O*:

- **on a grid** (`grid-…` codes): with whole-number coordinates, given, so that students can compute;
- **by eye** (`eye-…`): no grid and no coordinates, so that students reason from the picture (drop a perpendicular).

The vectors are chosen so that the questions are clear. The angle between them is between 22° and 68°, or 112° and
158°. Neither projection, and neither perpendicular part, is short. The two vectors have clearly different
lengths. And every likely mistake in drawing a projection ends well away from the right answer and from the other
mistakes, so the feedback can say which mistake it was.

Each problem has nine questions, in random order. (Drawing proj_b a and proj_a b comes before the questions that
show them: picking the projection.)

**Drawing a vector.** The student draws the whole vector: they press where it starts and drag to its tip, or click
its tail and then its tip (a faint vector follows the pointer in between). Nothing on the picture says where either
end goes. On the keyboard, the arrow keys move a cursor, Space places the tail and then the tip, and Enter checks.

| Question | The student |
| --- | --- |
| Draw proj_b a | draws it from *O* |
| Draw proj_a b | the same, the other way around (to catch always projecting onto the same vector) |
| Draw orth_b a | draws it from the tip of proj_b a, so that proj_b a + orth_b a = a (proj_b a isn't shown) |
| A vector u with comp_u a negative (or zero, or positive) | draws any vector u that has it, from anywhere |
| The sign of comp_u a | chooses positive, negative or zero, for a vector u shown with a and b (when u is perpendicular to a, the picture marks the right angle) |
| The sign of comp_a v | the same for the component of another vector v onto a |
| Pick the projection | chooses which of three gray vectors is proj_b a (the others are proj_a b, −proj_b a, or orth_b a moved to *O*) |
| What changes | chooses how proj_b a or comp_b a changes when b or a is replaced by 2, −1 or −2 times itself |
| On a grid: compute comp_b a (or comp_a b) | types it, exactly (`7/sqrt(5)`) or to two decimal places |
| By eye: which projection is longer | chooses proj_b a or proj_a b |

**Wiggle room.** A drawn vector counts if its tail and its tip-minus-tail are each within 15% of the length of the
projected vector of the right ones (and at least 0.4 units, two fifths of a grid square). For "comp_u a is zero", the vector u may be up to 10° from
perpendicular to a; for negative or positive, its angle with a must be at least 10° past 90°. A typed component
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
length of a.

Each question has hints. On the drawing questions, the second hint also draws the line to project onto (or the
perpendicular line, for the orthogonal part) on the picture. After a question is done, or the answer is shown, the
picture shows the answer: the projection, the dashed perpendicular from the tip, and a right-angle mark (for the
orthogonal part, proj_b a in gray and orth_b a from its tip).

Notation: proj_b a, comp_b a and orth_b a = a − proj_b a, with
comp_b a = (a · b)/|b| and proj_b a = ((a · b)/(b · b)) b.

## Embedding in course notes

Add `?embed` to the address to show just the problem (no title, reference or credits), for putting in a frame, for
example a PreTeXt `<interactive iframe="...">`. Under the problem is a small link that opens the same problem in the
full app. Each address below starts with `https://divisbyzero.github.io/calculus-resources/projections/`.

| Address | Shows |
| --- | --- |
| `index.html?embed` | problems of both kinds; **New problem** alternates between them |
| `index.html?embed&types=grid` | only problems on a grid, with coordinates (`types=eye`: only by eye) |
| `index.html?embed&questions=draw,sign` | only the questions in these groups: `draw` (the three projections and the vector u), `sign` (the two signs), `pick`, `change`, `number` (compute the component, or which projection is longer) |
| `index.html?embed#grid-4821` | that exact problem first |

The `types` and `questions` settings work in the full app's address too.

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
