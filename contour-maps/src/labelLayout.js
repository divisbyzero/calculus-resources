// labelLayout.js
// A minimal shared occupancy tracker so isotherm number labels, city dots, and
// city name labels can all avoid landing on top of one another. Each render
// pass gets a fresh layout; callers reserve fixed elements (dots) up front,
// then try candidate positions for movable labels, keeping the first one that
// doesn't collide with anything already reserved. If nothing fits, the label
// is simply skipped rather than drawn overlapping - a missing label reads
// better on a printed page than a garbled one.

export function createLabelLayout() {
    const placed = [];

    function overlaps(box) {
        return placed.some(p =>
            box.x0 < p.x1 && box.x1 > p.x0 && box.y0 < p.y1 && box.y1 > p.y0
        );
    }

    function reserve(box) {
        placed.push(box);
    }

    function tryPlace(box) {
        if (overlaps(box)) return false;
        reserve(box);
        return true;
    }

    return { overlaps, reserve, tryPlace };
}

// Axis-aligned box of the given size centered on (cx, cy).
export function boxFromCenter(cx, cy, w, h) {
    return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}

// Rough text width estimate (no live DOM measurement needed) - good enough at
// map scale, and avoids a measure/redraw pass for every label.
export function estimateTextWidth(text, fontSize) {
    return text.length * fontSize * 0.6;
}

// Axis-aligned bounding box of a (possibly rotated) text label's footprint.
export function rotatedLabelBox(cx, cy, width, height, angleDeg) {
    const rad = (angleDeg * Math.PI) / 180;
    const c = Math.abs(Math.cos(rad)), s = Math.abs(Math.sin(rad));
    const bw = width * c + height * s;
    const bh = width * s + height * c;
    return boxFromCenter(cx, cy, bw, bh);
}
