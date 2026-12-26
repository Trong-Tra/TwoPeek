// The one scale the landing page is built on. DESIGN.md says how to use it.
export const DISPLAY = "font-display font-medium leading-[0.96] tracking-[-0.045em] text-balance";
/** Every section's headline. */
export const H2 = "font-display font-medium leading-none tracking-[-0.04em] text-balance text-[clamp(2.6rem,min(5.3vw,11.5vh),6.2rem)]";
/** Running text. */
export const LEAD = "text-[clamp(1.0625rem,1.45vw,1.5rem)] leading-[1.35] text-pretty";
/** Labels and small print. */
export const LABEL = "text-[15px] text-muted sm:text-base";
/** Figures that matter. */
export const NUMBER = "font-display font-medium leading-none tracking-[-0.045em] tabular-nums text-[clamp(1.7rem,3vw,3.4rem)]";
export const GUTTER = "px-5 sm:px-10 lg:px-16";
/** One window tall on a wide screen, clear of the header. */
export const SCREEN = "py-24 lg:h-[100svh] lg:min-h-[640px] lg:pb-10 lg:pt-24";
/** Corners of every card and frame. */
export const CORNER = "rounded-[28px]";
/** The one curve things move on. */
export const EASE = [0.22, 1, 0.36, 1] as const;
