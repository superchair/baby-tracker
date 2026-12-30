// Shared types for the Baby Tracker API contract.

export type EventType = 'FEEDING' | 'DIAPER' | 'SOLIDS';

export interface FeedingDetails {
  amountMl: number;
}

export interface DiaperDetails {
  wet: boolean;
  dirty: boolean;
}

export type Allergen =
  | 'MILK'
  | 'EGGS'
  | 'PEANUTS'
  | 'TREE_NUTS'
  | 'SOY'
  | 'WHEAT'
  | 'FISH'
  | 'SHELLFISH'
  | 'SESAME'
  | 'MUSTARD'
  | 'SULPHITES';

export interface SolidsDetails {
  description: string;
  allergens: Allergen[];
}

export type EventDetails = FeedingDetails | DiaperDetails | SolidsDetails;

interface BaseEvent {
  id: string;
  babyId: string;
  startTime: string;
  endTime: string | null;
  createdBy: string;
  notes?: string;
  createdAt: string;
}

export interface FeedingEvent extends BaseEvent {
  type: 'FEEDING';
  details: FeedingDetails;
}

export interface DiaperEvent extends BaseEvent {
  type: 'DIAPER';
  details: DiaperDetails;
}

export interface SolidsEvent extends BaseEvent {
  type: 'SOLIDS';
  details: SolidsDetails;
}

export type Event = FeedingEvent | DiaperEvent | SolidsEvent;

export interface CreateEventRequest {
  type: EventType;
  startTime: string;
  endTime?: string | null;
  notes?: string;
  details: EventDetails;
}

export interface UpdateEventRequest {
  /** The event's original startTime - required, used server-side to locate it. */
  startTime: string;
  /** If provided and different from `startTime`, moves the event to a new time. */
  newStartTime?: string;
  endTime?: string;
  notes?: string;
  details?: EventDetails;
}

export interface GetEventsQuery {
  [key: string]: string | undefined;
  from?: string;
  to?: string;
  type?: EventType;
  /** Caps the number of most-recent events returned (server still sorts newest-first). */
  limit?: string;
}

export interface GetEventsResponse {
  events: Event[];
}

export interface AllergenExposure {
  allergen: Allergen;
  count: number;
  firstAt: string | null;
  lastAt: string | null;
}

export interface ExposuresResponse {
  exposures: AllergenExposure[];
}

export type MilestoneId =
  | 'SOCIAL_SMILE'
  | 'LAUGHS'
  | 'KNOWS_FAMILIAR_PEOPLE'
  | 'RESPONDS_TO_NAME'
  | 'ENJOYS_PEEKABOO'
  | 'PLAYS_PAT_A_CAKE'
  | 'CLAPS'
  | 'SHOWS_AFFECTION'
  | 'HELPS_GET_DRESSED'
  | 'COOS'
  | 'SQUEALS_OR_RASPBERRIES'
  | 'BABBLES'
  | 'WAVES_BYE_BYE'
  | 'SAYS_MAMA_OR_DADA'
  | 'FIRST_OTHER_WORD'
  | 'POINTS_TO_ASK'
  | 'FOLLOWS_ONE_STEP_DIRECTION'
  | 'TWO_WORDS_TOGETHER'
  | 'LIFTS_HEAD'
  | 'HOLDS_HEAD_STEADY'
  | 'ROLLS_TUMMY_TO_BACK'
  | 'ROLLS_BACK_TO_TUMMY'
  | 'SITS_WITHOUT_SUPPORT'
  | 'CRAWLS'
  | 'PULLS_TO_STAND'
  | 'WALKS_HOLDING_FURNITURE'
  | 'STANDS_ALONE'
  | 'FIRST_STEPS'
  | 'WALKS_ALONE'
  | 'CLIMBS_ONTO_FURNITURE'
  | 'RUNS'
  | 'KICKS_BALL'
  | 'HANDS_TO_MOUTH'
  | 'REACHES_FOR_TOY'
  | 'PASSES_TOY_BETWEEN_HANDS'
  | 'PINCER_GRASP'
  | 'STACKS_TWO_OBJECTS'
  | 'FEEDS_SELF_WITH_FINGERS'
  | 'SCRIBBLES'
  | 'EATS_WITH_SPOON'
  | 'FIRST_TOOTH'
  | 'FIRST_SOLID_FOOD'
  | 'FIRST_BATH'
  | 'FIRST_HAIRCUT'
  | 'FIRST_FULL_NIGHTS_SLEEP'
  | 'FIRST_OUTING'
  | 'FIRST_TRIP_AWAY'
  | 'FIRST_SWIM'
  | 'FIRST_SHOES'
  | 'MEETS_GRANDPARENTS'
  | 'FIRST_HOLIDAY'
  | 'FIRST_BIRTHDAY';

export const MAX_PHOTOS_PER_MILESTONE = 6;

/** Both links expire after an hour. */
export interface Photo {
  id: string;
  url: string;
  thumbnailUrl: string;
}

/** A form to POST a file to, with the file as its last field. */
export interface PresignedUpload {
  url: string;
  fields: Record<string, string>;
}

export interface PhotoUpload {
  id: string;
  photo: PresignedUpload;
  thumbnail: PresignedUpload;
}

/** A milestone that has been reached; the API returns nothing for the rest. */
export interface Milestone {
  id: MilestoneId;
  /** Calendar date, yyyy-mm-dd. */
  date: string;
  description?: string;
  /** In the order they were added; left out when there are none. */
  photos?: Photo[];
  createdBy: string;
  createdAt: string;
}

export interface MilestonesResponse {
  milestones: Milestone[];
}

export interface SetMilestoneRequest {
  date: string;
  description?: string;
  /** Ids from uploads. Photos not mentioned in either list stay as they are. */
  addPhotoIds?: string[];
  removePhotoIds?: string[];
}

export interface ReminderThresholds {
  feedingMin: number;
  diaperMin: number;
}

export interface BabyConfig {
  babyName: string;
  babyBirthDate: string | null;
  reminderThresholds: ReminderThresholds;
}

export type UpdateConfigRequest = Partial<Omit<BabyConfig, 'reminderThresholds'>> & {
  reminderThresholds?: Partial<ReminderThresholds>;
};

export interface VapidPublicKeyResponse {
  key: string;
}

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscribeRequest {
  endpoint: string;
  keys: PushSubscriptionKeys;
}
