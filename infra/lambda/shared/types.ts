import { z } from "zod";

export const EVENT_TYPES = ["FEEDING", "DIAPER", "SOLIDS"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const FeedingDetailsSchema = z
  .object({
    amountMl: z.number().positive(),
  })
  .strict();

export const DiaperDetailsSchema = z
  .object({
    wet: z.boolean(),
    dirty: z.boolean(),
  })
  .strict();

// Health Canada's priority food allergens.
// https://www.canada.ca/en/health-canada/services/food-allergies-intolerances/food-allergies.html
export const ALLERGENS = [
  "MILK",
  "EGGS",
  "PEANUTS",
  "TREE_NUTS",
  "SOY",
  "WHEAT",
  "FISH",
  "SHELLFISH",
  "SESAME",
  "MUSTARD",
  "SULPHITES",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const SolidsDetailsSchema = z
  .object({
    description: z.string().trim().min(1).max(200),
    // Deduplicated so one event never counts as two exposures to an allergen.
    allergens: z.array(z.enum(ALLERGENS)).transform((list) => [...new Set(list)]),
  })
  .strict();

export function detailsSchemaFor(type: EventType) {
  switch (type) {
    case "FEEDING":
      return FeedingDetailsSchema;
    case "DIAPER":
      return DiaperDetailsSchema;
    case "SOLIDS":
      return SolidsDetailsSchema;
  }
}

export type FeedingDetails = z.infer<typeof FeedingDetailsSchema>;
export type DiaperDetails = z.infer<typeof DiaperDetailsSchema>;
export type SolidsDetails = z.infer<typeof SolidsDetailsSchema>;
export type EventDetails = FeedingDetails | DiaperDetails | SolidsDetails;

export interface EventRecord {
  PK: string;
  SK: string;
  GSI1PK: string;
  GSI1SK: string;
  id: string;
  babyId: string;
  type: EventType;
  startTime: string;
  endTime: string | null;
  createdBy: string;
  notes?: string;
  details: EventDetails;
  createdAt: string;
}

export interface EventResponse {
  id: string;
  babyId: string;
  type: EventType;
  startTime: string;
  endTime: string | null;
  createdBy: string;
  notes?: string;
  details: EventDetails;
  createdAt: string;
}

export function toEventResponse(item: EventRecord): EventResponse {
  return {
    id: item.id,
    babyId: item.babyId,
    type: item.type,
    startTime: item.startTime,
    endTime: item.endTime ?? null,
    createdBy: item.createdBy,
    notes: item.notes,
    details: item.details,
    createdAt: item.createdAt,
  };
}

export const BABY_ID = "default";
export const BABY_PK = `BABY#${BABY_ID}`;

export function eventSK(startTime: string, id: string): string {
  return `EVENT#${startTime}#${id}`;
}

export function gsi1pkForType(type: EventType): string {
  return `${BABY_PK}#TYPE#${type}`;
}

export const CreateEventBodySchema = z.object({
  type: z.enum(EVENT_TYPES),
  startTime: z.string().min(1),
  endTime: z.string().min(1).nullable().optional(),
  notes: z.string().max(2000).optional(),
  details: z.unknown(),
});

export const UpdateEventBodySchema = z.object({
  startTime: z.string().min(1),
  /** If provided and different from `startTime`, moves the event to a new time (changes its sort key). */
  newStartTime: z.string().min(1).optional(),
  endTime: z.string().min(1).nullable().optional(),
  notes: z.string().max(2000).optional(),
  details: z.unknown().optional(),
});

// -------- Allergen exposures --------

export interface AllergenExposure {
  allergen: Allergen;
  count: number;
  firstAt: string | null;
  lastAt: string | null;
}

export interface ExposuresResponse {
  exposures: AllergenExposure[];
}

// -------- Milestones --------

// Ids are stored in the table, so never rename one that has shipped. Labels,
// groups and typical ages live in frontend/src/utils/milestones.ts.
export const MILESTONE_IDS = [
  // Smiles & social
  "SOCIAL_SMILE",
  "LAUGHS",
  "KNOWS_FAMILIAR_PEOPLE",
  "RESPONDS_TO_NAME",
  "ENJOYS_PEEKABOO",
  "PLAYS_PAT_A_CAKE",
  "CLAPS",
  "SHOWS_AFFECTION",
  "HELPS_GET_DRESSED",
  // Sounds & words
  "COOS",
  "SQUEALS_OR_RASPBERRIES",
  "BABBLES",
  "WAVES_BYE_BYE",
  "SAYS_MAMA_OR_DADA",
  "FIRST_OTHER_WORD",
  "POINTS_TO_ASK",
  "FOLLOWS_ONE_STEP_DIRECTION",
  "TWO_WORDS_TOGETHER",
  // Moving
  "LIFTS_HEAD",
  "HOLDS_HEAD_STEADY",
  "ROLLS_TUMMY_TO_BACK",
  "ROLLS_BACK_TO_TUMMY",
  "SITS_WITHOUT_SUPPORT",
  "CRAWLS",
  "PULLS_TO_STAND",
  "WALKS_HOLDING_FURNITURE",
  "STANDS_ALONE",
  "FIRST_STEPS",
  "WALKS_ALONE",
  "CLIMBS_ONTO_FURNITURE",
  "RUNS",
  "KICKS_BALL",
  // Hands & play
  "HANDS_TO_MOUTH",
  "REACHES_FOR_TOY",
  "PASSES_TOY_BETWEEN_HANDS",
  "PINCER_GRASP",
  "STACKS_TWO_OBJECTS",
  "FEEDS_SELF_WITH_FINGERS",
  "SCRIBBLES",
  "EATS_WITH_SPOON",
  // Keepsakes
  "FIRST_TOOTH",
  "FIRST_SOLID_FOOD",
  "FIRST_BATH",
  "FIRST_HAIRCUT",
  "FIRST_FULL_NIGHTS_SLEEP",
  "FIRST_OUTING",
  "FIRST_TRIP_AWAY",
  "FIRST_SWIM",
  "FIRST_SHOES",
  "MEETS_GRANDPARENTS",
  "FIRST_HOLIDAY",
  "FIRST_BIRTHDAY",
] as const;
export type MilestoneId = (typeof MILESTONE_IDS)[number];

export function isMilestoneId(value: string | undefined): value is MilestoneId {
  return (MILESTONE_IDS as readonly (string | undefined)[]).includes(value);
}

export const MAX_PHOTOS_PER_MILESTONE = 6;

/** Both links expire after an hour. */
export interface PhotoResponse {
  id: string;
  url: string;
  thumbnailUrl: string;
}

/** A form to POST a file to, with the file as its last field. */
export interface PresignedUpload {
  url: string;
  fields: Record<string, string>;
}

export interface PhotoUploadResponse {
  id: string;
  photo: PresignedUpload;
  thumbnail: PresignedUpload;
}

/** A milestone that has been reached; ones not reached yet have no record. */
export interface MilestoneResponse {
  id: MilestoneId;
  /** Calendar date (yyyy-mm-dd) with no time or timezone, unlike an event's startTime. */
  date: string;
  description?: string;
  /** In the order they were added; left out when there are none. */
  photos?: PhotoResponse[];
  createdBy: string;
  createdAt: string;
}

export interface MilestoneRecord extends Omit<MilestoneResponse, "photos"> {
  PK: string;
  SK: string;
  /** Left out when there are none. The files are in S3 (see photos.ts). */
  photoIds?: string[];
}

export interface MilestonesResponse {
  milestones: MilestoneResponse[];
}

export const MILESTONE_SK_PREFIX = "MILESTONE#";

export function milestoneSK(id: MilestoneId): string {
  return `${MILESTONE_SK_PREFIX}${id}`;
}

export function toMilestoneResponse(item: MilestoneRecord, photos: PhotoResponse[]): MilestoneResponse {
  return {
    id: item.id,
    date: item.date,
    description: item.description,
    photos: photos.length > 0 ? photos : undefined,
    createdBy: item.createdBy,
    createdAt: item.createdAt,
  };
}

const PhotoIdsSchema = z.array(z.uuid()).max(MAX_PHOTOS_PER_MILESTONE);

// Photos are sent as changes rather than a full list, so that saving from a
// stale page can't delete a photo someone else just added.
export const SetMilestoneBodySchema = z
  .object({
    date: z.iso.date(),
    description: z.string().trim().max(2000).optional(),
    addPhotoIds: PhotoIdsSchema.optional(),
    removePhotoIds: PhotoIdsSchema.optional(),
  })
  .strict();

// -------- Household config --------

export interface ReminderThresholds {
  feedingMin: number;
  diaperMin: number;
}

export interface LastNotifiedAt {
  feeding: string | null;
  diaper: string | null;
}

export interface ConfigRecord {
  PK: "CONFIG";
  SK: "HOUSEHOLD";
  babyName: string;
  babyBirthDate: string | null;
  reminderThresholds: ReminderThresholds;
  lastNotifiedAt: LastNotifiedAt;
}

export interface ConfigResponse {
  babyName: string;
  babyBirthDate: string | null;
  reminderThresholds: ReminderThresholds;
}

export const CONFIG_PK = "CONFIG";
export const CONFIG_SK = "HOUSEHOLD";

export function defaultConfig(): ConfigRecord {
  return {
    PK: CONFIG_PK,
    SK: CONFIG_SK,
    babyName: "Baby",
    babyBirthDate: null,
    reminderThresholds: { feedingMin: 180, diaperMin: 180 },
    lastNotifiedAt: { feeding: null, diaper: null },
  };
}

export function toConfigResponse(config: ConfigRecord): ConfigResponse {
  return {
    babyName: config.babyName,
    babyBirthDate: config.babyBirthDate,
    reminderThresholds: config.reminderThresholds,
  };
}

export const UpdateConfigBodySchema = z.object({
  babyName: z.string().trim().min(1).max(60).optional(),
  babyBirthDate: z.string().nullable().optional(),
  reminderThresholds: z
    .object({
      feedingMin: z.number().positive().optional(),
      diaperMin: z.number().positive().optional(),
    })
    .optional(),
});

// -------- Push subscriptions --------

export interface PushSubscriptionRecord {
  PK: "PUSHSUB";
  SK: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdBy: string;
  createdAt: string;
}

export const PUSHSUB_PK = "PUSHSUB";

// Known Web Push service hosts. reminderCheck later fetches `endpoint` as a
// URL on a schedule -- without this allowlist, an authenticated caller could
// register an arbitrary internal/external URL as a subscription (SSRF).
const ALLOWED_PUSH_ENDPOINT_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge, Opera, Samsung Internet, etc.
  "android.googleapis.com", // legacy GCM
  "updates.push.services.mozilla.com", // Firefox
  "web.push.apple.com", // Safari / WebKit
];

export function isAllowedPushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  return ALLOWED_PUSH_ENDPOINT_HOSTS.some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
}

export const PushSubscribeBodySchema = z.object({
  endpoint: z
    .string()
    .min(1)
    .refine(isAllowedPushEndpoint, {
      message: "endpoint must be an https URL from a known push service",
    }),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

