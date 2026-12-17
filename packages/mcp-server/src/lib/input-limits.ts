/** Max points per `track` call (points[], or rows from points_csv / points_json). */
export const TRACK_MAX_POINTS_PER_CALL = 10_000;

/** Hosted `/track/batch` chunk size (documented API cap). */
export const HOSTED_TRACK_BATCH_SIZE = 1_000;

export const TRACK_MAX_POINTS_ERROR = `At most ${TRACK_MAX_POINTS_PER_CALL} points per track call. Split the backfill into multiple track calls (each with ≤ ${TRACK_MAX_POINTS_PER_CALL} points) instead of one huge payload.`;

/** Rough cap for bulk string inputs (~200 B/row at TRACK_MAX_POINTS_PER_CALL). */
export const TRACK_BULK_TEXT_MAX_CHARS = 2_000_000;

export const TRACK_BULK_TEXT_MAX_ERROR = `points_csv / points_json must be at most ${TRACK_BULK_TEXT_MAX_CHARS} characters. Split the backfill into multiple track calls (each with ≤ ${TRACK_MAX_POINTS_PER_CALL} points).`;

/** Metric names are stored as-is; keep bounded for tool payloads. */
export const METRIC_NAME_MAX_LEN = 256;

/** Hosted schedule `metric` field (matches web API). */
export const SCHEDULE_METRIC_MAX_LEN = 200;

export const SCHEDULE_METRIC_MAX_ERROR = `metric must be at most ${SCHEDULE_METRIC_MAX_LEN} characters for schedules.`;

export const METRIC_NAME_MAX_ERROR = `metric must be at most ${METRIC_NAME_MAX_LEN} characters.`;