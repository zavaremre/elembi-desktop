/**
 * The second a local session's own clock shows at the place asked for.
 *
 * ffmpeg can only start copying at a key frame, which lies before that place by up to several seconds, and it moves
 * what would fall below zero back to zero without saying by how much. With room below, the first frame keeps its
 * distance: one stamped 597.5 in a session asked for at 40:00 is the picture of 39:57.5.
 */
export const LOCAL_CLOCK_START_S = 600
