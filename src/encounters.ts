// Distance in metres along Harbor Circuit. Offsets are local right and up.
export const waves = [
  {
    at: 52,
    formation: [
      [-5, 1],
      [0, 0],
      [5, 1],
    ],
  },
  {
    at: 184,
    formation: [
      [-5, -2],
      [0, 1],
      [5, 3],
    ],
  },
  {
    at: 405,
    formation: [
      [-5, 2],
      [0, -2],
      [5, 2],
    ],
  },
  {
    at: 568,
    formation: [
      [-5, 3],
      [0, 0],
      [5, -3],
    ],
  },
  {
    at: 722,
    formation: [
      [-5, -2],
      [-2, 2],
      [2, 2],
      [5, -2],
    ],
  },
  {
    at: 850,
    formation: [
      [-5, 1],
      [0, -1],
      [5, 1],
    ],
  },
];
export const barriers = [
  { at: 354, x: -4, y: 0, w: 10, h: 11, cue: "Move right" },
  { at: 529, x: 0, y: -2.75, w: 18, h: 5.5, cue: "Climb" },
  { at: 700, x: 4, y: 0, w: 10, h: 11, cue: "Move left" },
  { at: 829, x: 0, y: 2.75, w: 18, h: 5.5, cue: "Dive" },
];
