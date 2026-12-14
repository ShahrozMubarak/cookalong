export const BRAND = "Cookalong";

export const colors = {
  paper: "#F7F4EE",
  white: "#FFFFFF",
  ink: "#0B0B0C",
  dark: "#0B0B0C",
  cream: "#F3E7D3",
  basil: "#BFD8B4",
  butter: "#F6E3A1",
  blush: "#F6D2C9",
  tomato: "#F2705C",
};

export const chapters = [
  {
    start: 0,
    name: "Hero",
    title: "Cook it by ear.",
    text: "Listen to a real person walk you through any dish while your hands stay in the food.",
  },
  {
    start: 0.16,
    name: "Lid lift",
    title: "Lift the lid on any recipe.",
    text: "Home cooks from everywhere record how they actually make it.",
  },
  {
    start: 0.36,
    name: "Ingredients",
    title: "Every dish, one voice at a time.",
    text: "Hear which spice goes in, when, and how it should sound in the pan.",
  },
  {
    start: 0.6,
    name: "Steam to sound",
    title: "Steam becomes sound.",
    text: "Press play and the recipe talks you through every step.",
  },
  {
    start: 0.8,
    name: "Phone",
    title: "Read it. Hear it. Cook it.",
    text: "Words light up as the voice moves, so you never lose your place.",
  },
];

export const copy = {
  listen: "Start listening",
  share: "Share a recipe",
  signInGoogle: "Sign in with Google",
  how: "How it works",
  explore: "Explore",
  modes: "Two ways to follow along.",
  modesBody: "Switch seamlessly between hands-free voice guidance and crisp full-screen step text.",
  upload: "Your recipe, in your voice.",
  features: "Made for messy hands.",
  items: [
    ["Hands-free voice", "Pause, replay, and jump steps without touching glass.", "hand"],
    ["Live timer sync", "Sculpted 3D clock & Dynamic Island stay on every route.", "timer"],
    ["Audio step cues", "Hear exact sizzle and simmer transitions as they happen.", "steps"],
    ["Works offline", "Save full dish audio and timers before heading off-grid.", "offline"],
    ["Single-scroll upload", "Drop voice notes and studio photos in under a minute.", "upload"],
    ["Any playback speed", "Slow tricky emulsions or speed through mise en place.", "speed"],
  ],
  closing: "Your kitchen has a voice.",
  scroll: "Scroll to explore",
  modeLabels: ["Listen mode", "Read mode"],
  demoTitle: "Truffle Mushroom Tagliatelle",
  demoMeta: "25m · 4 steps · Chef Zainab",
  demoImage: "/images/recipes/truffle-tagliatelle.jpg",
  footer: ["Product", "Community", "Company"],
  about: "About",
  back: "Back to top",
};

export interface LandingFeaturedDish {
  slug: string;
  title: string;
  cook: string;
  cuisine: string;
  duration: string;
  steps: string;
  image: string;
  tone: "basil" | "butter" | "blush";
}

export const featuredDishes: readonly LandingFeaturedDish[] = [
  {
    slug: "truffle-tagliatelle",
    title: "Truffle Mushroom Tagliatelle",
    cook: "@chef_zainab",
    cuisine: "Italian",
    duration: "25m",
    steps: "4 steps",
    image: "/images/recipes/truffle-tagliatelle.jpg",
    tone: "blush",
  },
  {
    slug: "saffron-risotto",
    title: "Saffron Risotto Milanese",
    cook: "@chef_zainab",
    cuisine: "Italian",
    duration: "35m",
    steps: "4 steps",
    image: "/images/recipes/saffron-risotto.jpg",
    tone: "butter",
  },
  {
    slug: "miso-glazed-salmon",
    title: "Miso-Glazed Seared Salmon",
    cook: "@chef_zainab",
    cuisine: "Japanese",
    duration: "20m",
    steps: "3 steps",
    image: "/images/recipes/miso-glazed-salmon.jpg",
    tone: "basil",
  },
];

export const motion = {
  breakpoint: 900,
  desktopHeight: 700,
  mobileHeight: 650,
  solidNavAt: 40,
  scrub: 0.8,
  fade: 0.03,
  darken: [0.38, 0.48],
  lighten: [0.95, 1],
  ease: "power2.inOut",
  desktop: { fov: 35, pixelCap: 2, frameX: 0.235, frameY: -0.015 },
  mobile: {
    fov: 45,
    pixelCap: 1.5,
    frameX: 0,
    frameY: 0.1,
    zOffset: 1.4,
    potY: 0.55,
  },
  shots: [
    [0, [0.5, 1.6, 6.2], [1.4, 0.6, 0], [1.4, 0, 0], 0],
    [0.16, [0.8, 2, 5], [1.2, 0.7, 0], [1.3, 0, 0], 0.6],
    [0.3, [0.6, 3.2, 3.6], [1.1, 0.8, 0], [1.1, 0, 0], 1.2],
    [0.4, [0, 3.4, 3.8], [0.8, 0.8, 0], [0.8, 0, 0], 1.6],
    [0.6, [0.4, 2.4, 4.6], [0.6, 1, 0], [0.6, 0, 0], 2.4],
    [0.78, [0, 1.4, 6.4], [0, 1.4, 0], [-0.8, -0.4, -0.5], 3.1],
    [0.9, [0, 1.2, 6], [0, 1.1, 0], [-3.2, -0.4, -1.5], 3.4],
    [1, [0, 1.1, 5.4], [0, 1.1, 0], [-12, -0.4, -2], 3.4],
  ],
  mobileExit: [
    [0.78, -0.6],
    [0.9, -6],
    [1, -8],
  ],
  lid: [
    [0, 0, 0, 0],
    [0.16, 0, 0, 0],
    [0.3, 1.4, 0, 25],
    [0.36, 4.8, -2, 25],
    [0.4, 9, -4, 30],
  ],
};

export const lighting = {
  sky: colors.white,
  ground: colors.cream,
  hemisphere: 0.9,
  key: 1.6,
  keyPosition: [-3, 6, 5],
  shadowOpacity: 0.25,
};
