// Test SVGs for the display-svg-test page: each is drawn by the browser and by the display (after svgToSpriteSheet).
// { name, svg (markup) or url, numberOfColors, options (svgToSpriteSheet's, eg { fit: true }), colors (a palette to
// draw with, eg ["black", "white"]) }
export const sections = [
  {
    name: "Colors and styles",
    cases: [
      {
        name: "two colors",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="5" y="5" width="50" height="50" fill="red"/><circle cx="70" cy="70" r="25" fill="blue"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "default black fill, 2 colors",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="white"/><circle cx="50" cy="50" r="30"/></svg>`,
        numberOfColors: 2,
      },
      {
        name: "group fill ends",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ccc"/><g fill="red"><rect x="10" y="10" width="30" height="30"/></g><rect x="60" y="10" width="30" height="30" fill="white"/><rect x="35" y="60" width="30" height="30"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "style beats attribute",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="10" y="10" width="80" height="80" fill="red" style="fill: lime"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "color spellings",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="25" height="100" fill="red"/><rect x="25" width="25" height="100" fill="#f00"/><rect x="50" width="25" height="100" fill="rgb(255,0,0)"/><rect x="75" width="25" height="100" fill="hsl(120, 100%, 50%)"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "gradient + opacity",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="yellow"/></linearGradient></defs><rect x="5" y="5" width="90" height="40" fill="url(#g)"/><rect x="5" y="55" width="90" height="40" fill="white" opacity="0"/><circle cx="50" cy="75" r="15" fill="white" fill-opacity="0.8"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "defs not drawn",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><clipPath id="c"><rect width="100" height="100"/></clipPath><rect id="r" width="100" height="100" fill="red"/></defs><circle cx="50" cy="50" r="30" fill="white"/></svg>`,
        numberOfColors: 2,
      },
    ],
  },
  {
    name: "Transforms and sizing",
    cases: [
      {
        name: "rotate(30) rect",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="20" y="40" width="60" height="20" fill="orange" transform="rotate(30 50 50)"/><rect x="5" y="5" width="20" height="10" fill="white"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "skew + scale(2,1)",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="25" cy="50" r="20" fill="cyan" transform="scale(2,1)"/><rect x="10" y="10" width="30" height="20" fill="magenta" transform="skewX(30)"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "aspect (meet)",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="yellow"/></svg>`,
        numberOfColors: 2,
      },
      {
        name: "fit (circles only)",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="30" fill="white"/><circle cx="140" cy="100" r="10" fill="red"/></svg>`,
        numberOfColors: 4,
        options: {fit: true},
      },
      {
        name: "nested svg viewport",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#333"/><svg x="50" y="0" width="50" height="50" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="orange"/></svg><svg x="0" y="50" width="100" height="50" viewBox="0 0 10 10" preserveAspectRatio="xMinYMid meet"><rect width="10" height="10" fill="white"/></svg></svg>`,
        numberOfColors: 4,
      },
    ],
  },
  {
    name: "Strokes",
    cases: [
      {
        name: "rotated stroke",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><g transform="rotate(90 50 50)"><path d="M10 50 L90 50" stroke="white" stroke-width="10" fill="none"/></g></svg>`,
        numberOfColors: 2,
      },
      {
        name: "stroke icon (feather)",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" color="white"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`,
        numberOfColors: 2,
      },
      {
        name: "polygon star + polyline",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><polygon points="50,5 61,38 95,38 67,58 78,92 50,71 22,92 33,58 5,38 39,38" fill="gold" stroke="white" stroke-width="3"/><polyline points="5,95 30,80 55,95" fill="none" stroke="lime" stroke-width="4"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "stroked rects touching",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="10" y="10" width="40" height="40" fill="red" stroke="white" stroke-width="4"/><rect x="50" y="10" width="40" height="40" fill="blue" stroke="white" stroke-width="4"/><rect x="10" y="60" width="80" height="30" rx="8" fill="green"/></svg>`,
        numberOfColors: 4,
      },
    ],
  },
  {
    name: "CSS and <use>",
    cases: [
      {
        name: "css classes (Illustrator style)",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><defs><style>.cls-1{fill:#e30613;}.cls-2{fill:#fff;stroke:#1d71b8;stroke-width:6px;}.cls-3{fill:none;stroke:#3aaa35;stroke-linecap:round;stroke-width:8px;}</style></defs><rect class="cls-1" x="5" y="5" width="40" height="40"/><circle class="cls-2" cx="72" cy="27" r="18"/><path class="cls-3" d="M10 80 Q50 50 90 80"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "css selectors",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><style>
        rect { fill: gray } #special { fill: red } g.a rect { fill: lime } g > .b { fill: blue } .c.d { fill: yellow }
        [data-x="1"] { fill: magenta } .imp { fill: cyan !important } a:hover rect { fill: orange }
        @media screen { .m { fill: white } }
        </style>
        <rect x="0" y="0" width="30" height="30"/><rect id="special" x="35" y="0" width="30" height="30"/>
        <g class="a"><rect x="70" y="0" width="30" height="30"/><g><rect x="0" y="35" width="30" height="30"/></g></g>
        <g><rect class="b" x="35" y="35" width="30" height="30"/></g><rect class="c d" x="70" y="35" width="30" height="30"/>
        <rect data-x="1" x="0" y="70" width="30" height="30"/><rect class="imp" style="fill: red" x="35" y="70" width="30" height="30"/><rect class="m" x="70" y="70" width="30" height="30"/></svg>`,
        numberOfColors: 16,
      },
      {
        name: "use + symbol sprite",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100" height="100"><defs><symbol id="star" viewBox="0 0 10 10"><polygon points="5,0 6.2,3.6 10,3.8 7,6.2 8,10 5,7.8 2,10 3,6.2 0,3.8 3.8,3.6"/></symbol><circle id="dot" r="8"/></defs>
        <use href="#star" x="0" y="0" width="45" height="45" fill="gold"/><use xlink:href="#star" x="50" y="5" width="30" height="30" fill="white" transform="rotate(20 65 20)"/>
        <use href="#dot" x="20" y="75" fill="red"/><use href="#dot" x="50" y="75" fill="lime"/><use href="#dot" x="80" y="75" style="fill: cyan"/></svg>`,
        numberOfColors: 8,
      },
    ],
  },
  {
    name: "Holes",
    cases: [
      {
        name: "donut evenodd over a rect",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="0" y="40" width="100" height="20" fill="red"/><path fill="white" fill-rule="evenodd" d="M50 10 A40 40 0 1 1 49.9 10 Z M50 30 A20 20 0 1 1 49.9 30 Z"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "donut nonzero, opposite directions",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="0" y="40" width="100" height="20" fill="red"/><path fill="white" d="M10 10 H90 V90 H10 Z M30 30 V70 H70 V30 Z"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "nonzero, same direction: solid",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="white" d="M10 10 H90 V90 H10 Z M30 30 H70 V70 H30 Z"/></svg>`,
        numberOfColors: 2,
      },
      {
        name: "hole listed first",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect x="40" y="0" width="20" height="100" fill="red"/><path fill="white" fill-rule="evenodd" d="M30 30 H70 V70 H30 Z M10 10 H90 V90 H10 Z"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "island in a hole, 3 holes",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="white" fill-rule="evenodd" d="M5 5 H95 V95 H5 Z M15 15 H55 V85 H15 Z M25 35 H45 V65 H25 Z M65 15 H85 V45 H65 Z M65 55 H85 V85 H65 Z"/><circle cx="75" cy="70" r="4" fill="red"/></svg>`,
        numberOfColors: 4,
      },
      {
        name: "stroked shape with a hole",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="orange" stroke="white" stroke-width="4" fill-rule="evenodd" d="M50 10 A40 40 0 1 1 49.9 10 Z M50 35 A15 15 0 1 1 49.9 35 Z"/></svg>`,
        numberOfColors: 4,
      },
    ],
  },
  {
    name: "Text",
    cases: [
      {
        name: "text, start / middle / end",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><text x="10" y="30" font-size="20" fill="white">start</text><text x="100" y="60" font-size="20" fill="yellow" text-anchor="middle">middle</text><text x="190" y="90" font-size="20" fill="cyan" text-anchor="end">end</text></svg>`,
        numberOfColors: 4,
      },
      {
        name: "rotated text and shapes",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect x="10" y="80" width="60" height="30" fill="red"/><text x="100" y="60" font-size="24" fill="white" text-anchor="middle" transform="rotate(-20 100 60)">rotated</text></svg>`,
        numberOfColors: 4,
      },
      {
        name: "tspans in their own colors",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><text x="10" y="40" font-size="26" fill="white">one <tspan fill="lime">two</tspan> <tspan fill="orange" font-weight="bold">three</tspan></text></svg>`,
        numberOfColors: 4,
      },
      {
        name: "serif font, 2 colors",
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="60"><text x="110" y="42" font-size="30" font-family="serif" font-style="italic" fill="white" text-anchor="middle">Allegro</text></svg>`,
        numberOfColors: 2,
        colors: ["black", "white"],
      },
    ],
  },
  {
    name: "Files (from display-svg)",
    cases: [
      {
        name: "owl.svg",
        url: "../display-svg/owl.svg",
        numberOfColors: 2,
      },
      {
        name: "owl.svg (palette black/white)",
        url: "../display-svg/owl.svg",
        numberOfColors: 2,
        colors: ["black","white"],
      },
      {
        name: "insole.svg",
        url: "../display-svg/insole.svg",
        numberOfColors: 4,
      },
      {
        name: "insole.svg (palette)",
        url: "../display-svg/insole.svg",
        numberOfColors: 2,
        colors: ["black","white"],
      },
      {
        name: "music.svg",
        url: "../display-svg/music.svg",
        numberOfColors: 2,
      },
      {
        name: "music.svg (palette)",
        url: "../display-svg/music.svg",
        numberOfColors: 2,
        colors: ["black","white"],
      },
    ],
  },
];
