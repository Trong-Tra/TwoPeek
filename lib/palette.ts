// Every colour on the site comes from here: the CSS tokens (set on <html> in
// app/layout.tsx), the 3D objects and the canvas drawings. To change the look,
// change `palette` at the bottom.

export type Palette = {
  /** The first and second leader of a batch. */
  leaderA: string;
  leaderB: string;
  /** Text and orders on both leader colours. */
  on: string;
  /** The same two on 3D objects: stronger, because studio light washes them out. */
  solidA: string;
  solidB: string;
  /** Side walls of the room behind the hero's door, a shade deeper than its back. */
  insideA: string;
  insideB: string;
  /** The leaders' colours on the dark sealed panel. */
  brightA: string;
  brightB: string;
  /** The visitor's own order, and nothing else. */
  you: string;
  /** Text on it. */
  onYou: string;
  /** Text, main buttons, the sealed state. */
  ink: string;
  muted: string;
  /** The page itself. */
  page: string;
  line: string;
  surface: string;
  mist: string;
  /** Backdrop of the 3D scenes, middle to edge, open and sealed. */
  stage: [string, string];
  night: [string, string];
  /** Price moves only. */
  up: string;
  upText: string;
  down: string;
  /** Grey metal in the 3D scenes. */
  steel: string;
};

/** The page, its text and its price colours stay neutral whatever the palette. */
const neutral = {
  ink: "#141414", muted: "#5f5f61", page: "#ffffff", line: "#dededf", surface: "#f4f4f4", mist: "#ececec",
  stage: ["#fafafa", "#e6e6e7"], night: ["#2c2c2e", "#0e0e0f"], up: "#17a05a", upText: "#0b7540", down: "#d9263a", steel: "#cfcfd1",
} satisfies Partial<Palette>;

const palettes = {
  /** Clear water: sky blue and lagoon aqua. Your order is black. */
  water: {
    ...neutral, on: "#141414",
    leaderA: "#3aa5ff", leaderB: "#3bdcd3", solidA: "#009cff", solidB: "#00cdc2", insideA: "#007fe6", insideB: "#00b3a9", brightA: "#6dbcff", brightB: "#6fe9e1", you: "#141414", onYou: "#ffffff",
  },
  /** The first look: blue, teal and orange on cool grey. */
  classic: {
    leaderA: "#1a5fd0", leaderB: "#07798a", solidA: "#1a5fd0", solidB: "#07798a", insideA: "#dbe7fb", insideB: "#d5eff0", brightA: "#5f98ff", brightB: "#35b7c6",
    you: "#ff5a2b", onYou: "#11181d", ink: "#11181d", muted: "#56636d", page: "#ffffff", on: "#ffffff", line: "#d7dee3", surface: "#f0f3f5", mist: "#e6ebee",
    stage: ["#f0f3f5", "#d9e0e5"], night: ["#222c34", "#0d1216"], up: "#16a35a", upText: "#0f7d43", down: "#dc2f4c", steel: "#c9d2d8",
  },
} satisfies Record<string, Palette>;

export const palette: Palette = palettes[(process.env.NEXT_PUBLIC_PALETTE as keyof typeof palettes) || "water"];

/** A coin's metal, top left to bottom right, the colour its raised mark leans towards, and the name lettered round it. */
export type Coin = { metal: [string, string]; mark: string; name: string };

/** Each token in the colour it is known by, on its coin and nowhere else: gold for bitcoin, purple into green for Solana. */
const known: Record<string, [name: string, from: string, to?: string]> = {
  BTC: ["Bitcoin", "#f5a01d"], cbBTC: ["Bitcoin", "#f5a01d"], WBTC: ["Bitcoin", "#f5a01d"], ETH: ["Ethereum", "#627eea"], SOL: ["Solana", "#9945ff", "#14f195"],
  USDC: ["USD Coin", "#2775ca"], ZEC: ["Zcash", "#f3b724"], AVAX: ["Avalanche", "#e84142"], HYPE: ["Hyperliquid", "#97fce4"], JitoSOL: ["Jito Staked SOL", "#80d088", "#389878"],
  mSOL: ["Marinade", "#308d8a"], wECX: ["Wrapped ECX", "#1355ae"], RUSH: ["Sat Rush", "#ffffff"], GLDx: ["Gold", "#f1b32b"], SPYx: ["S&P 500", "#ffffff"], QQQx: ["Nasdaq", "#193989"],
  TSLA: ["Tesla", "#cc0000"], META: ["Meta", "#0467df"], GOOGLx: ["Alphabet", "#4285f4"], AMZN: ["Amazon", "#ff9900"], NVDA: ["Nvidia", "#76b900"], NVDAx: ["Nvidia", "#76b900"],
  GMEx: ["GameStop", "#fd0000"], BABA: ["Alibaba", "#ff6a00"], RBLX: ["Roblox", "#2c2c2e"], IBM: ["IBM", "#052fad"],
};
/** Metals pale enough to need a dark mark. */
const pale = new Set(["HYPE", "ZEC", "GLDx", "RUSH", "SPYx"]);

/** The coin of a token; silver where it isn't known here. */
export function coinOf(symbol: string): Coin {
  const c = known[symbol];
  if (!c) return { metal: [palette.page, palette.page], mark: palette.ink, name: symbol };
  return { metal: [c[1], c[2] ?? c[1]], mark: pale.has(symbol) ? palette.ink : palette.page, name: c[0] };
}

/** The same colours as CSS tokens. */
export const paletteVars = {
  "--leader-a": palette.leaderA,
  "--leader-b": palette.leaderB,
  "--on": palette.on,
  "--bright-a": palette.brightA,
  "--bright-b": palette.brightB,
  "--you": palette.you,
  "--on-you": palette.onYou,
  "--bg": palette.page,
  "--text": palette.ink,
  "--ink": palette.ink,
  "--muted": palette.muted,
  "--line": palette.line,
  "--surface": palette.surface,
  "--mist": palette.mist,
  "--steel": palette.steel,
  "--stage": palette.stage.join(","),
  "--night": palette.night.join(","),
} as Record<string, string>;
