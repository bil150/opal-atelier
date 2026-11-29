/**
 * The mannequin scene's surroundings, in each theme's own colours: the horizon is the frame's colour, so
 * the scene melts into the page; the sky and the floor lean towards the theme's highlight colour (beige for
 * Paper, neutral for Grey and Contrast). A theme whose page has a gradient (Opal's iridescence) gets that
 * very gradient as its sky. Colours are sRGB channels 0–1.
 */

export type Rgb = readonly [r: number, g: number, b: number]

export interface BackdropColours {
  /** Behind the figure, where floor and sky meet; also the fog. */
  readonly horizon: Rgb
  /** Top of the sky dome. */
  readonly top: Rgb
  /**
   * The page's background gradient (top-left to bottom-right), drawn as the sky instead of the
   * horizon-to-top gradient; empty when the page has a plain colour.
   */
  readonly sky: readonly Rgb[]
  /** Diffuse colour of the floor. */
  readonly floor: Rgb
  /**
   * Light the floor gives off on its own (its colour × this share), so it shows light and tinted, not a
   * dull grey, although the sun only grazes it; the figure's shadow stays readable.
   */
  readonly floorGlow: number
  /** Lines of the floor grid. */
  readonly grid: Rgb
  readonly light: boolean
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

/** Perceived lightness, 0 (black) to 1 (white). */
export function luma([r, g, b]: Rgb): number {
  return 0.3 * r + 0.59 * g + 0.11 * b
}

/** Average of colours (the paper when there are none). */
function mean(colours: readonly Rgb[], fallback: Rgb): Rgb {
  if (!colours.length) return fallback
  const sum = colours.reduce<Rgb>((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0])
  return [sum[0] / colours.length, sum[1] / colours.length, sum[2] / colours.length]
}

/**
 * From the frame's background ("paper"), its text ("ink"), the theme's highlight colour, and the stops
 * of the page's background gradient (none for a plain page).
 */
export function backdropColours(
  paper: Rgb,
  ink: Rgb,
  highlight: Rgb,
  gradient: readonly Rgb[] = [],
): BackdropColours {
  const light = luma(paper) > 0.5
  const sky = gradient.length >= 2 ? gradient : []
  // With a gradient sky, the horizon and the fog take its mean tone, so the floor fades into it.
  const ground = mean(sky, paper)
  if (light) {
    return {
      horizon: ground,
      top: highlight,
      sky,
      floor: mix(ground, highlight, 0.6),
      floorGlow: 0.45,
      grid: ink,
      light,
    }
  }
  // Dark themes: lifted from the page's near-black, so the figure and its shadow stay readable.
  const horizon = sky.length ? ground : mix(paper, ink, 0.18)
  return {
    horizon,
    top: mix(paper, highlight, 0.7),
    sky,
    floor: mix(horizon, highlight, 0.5),
    floorGlow: 0.35,
    grid: ink,
    light,
  }
}

/**
 * A computed CSS colour → channels 0–1: "rgb(250, 250, 248)", "rgba(…)", or "color(srgb 0.98 0.98 0.97)"
 * (what browsers give for color-mix()). `fallback` when the string can't be read.
 */
export function parseCssRgb(css: string, fallback: Rgb): Rgb {
  const [r, g, b] = css.match(/-?\d*\.?\d+/g)?.map(Number) ?? []
  if (r === undefined || g === undefined || b === undefined) return fallback
  return /^\s*color\(/.test(css) ? [r, g, b] : [r / 255, g / 255, b / 255]
}

/** The colour stops of a computed CSS background-image ("linear-gradient(135deg, rgb(…) 0%, …)"). */
export function gradientStops(backgroundImage: string): Rgb[] {
  const stops = backgroundImage.match(/rgba?\([^)]*\)|color\([^)]*\)/g) ?? []
  return stops.map((css) => parseCssRgb(css, [1, 1, 1]))
}
