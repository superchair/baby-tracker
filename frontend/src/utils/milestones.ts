import type { MilestoneId } from '../api/types';

export interface MilestoneInfo {
  id: MilestoneId;
  label: string;
  /** Neutral context only; the app never calls a milestone late. */
  typicalAge?: string;
}

export interface MilestoneGroup {
  title: string;
  icon: string;
  milestones: MilestoneInfo[];
}

// "Most by" ages are when at least 75% of children do it, per the CDC:
// https://www.cdc.gov/act-early/milestones/index.html
// Crawling and standing alone are the WHO's 1st-99th percentile windows, rounded:
// https://pubmed.ncbi.nlm.nih.gov/16817682/
// First tooth is from MyHealth Alberta:
// https://myhealth.alberta.ca/Health/pages/conditions.aspx?hwid=hw55254
export const MILESTONE_GROUPS: MilestoneGroup[] = [
  {
    title: 'Smiles & social',
    icon: '😊',
    milestones: [
      { id: 'SOCIAL_SMILE', label: 'First social smile', typicalAge: 'Most by 2 months' },
      { id: 'LAUGHS', label: 'Laughs', typicalAge: 'Most by 6 months' },
      { id: 'KNOWS_FAMILIAR_PEOPLE', label: 'Knows familiar people', typicalAge: 'Most by 6 months' },
      { id: 'RESPONDS_TO_NAME', label: 'Responds to their name', typicalAge: 'Most by 9 months' },
      { id: 'ENJOYS_PEEKABOO', label: 'Enjoys peek-a-boo', typicalAge: 'Most by 9 months' },
      { id: 'PLAYS_PAT_A_CAKE', label: 'Plays pat-a-cake', typicalAge: 'Most by 12 months' },
      { id: 'CLAPS', label: 'Claps', typicalAge: 'Most by 15 months' },
      { id: 'SHOWS_AFFECTION', label: 'Shows affection', typicalAge: 'Most by 15 months' },
      { id: 'HELPS_GET_DRESSED', label: 'Helps get dressed', typicalAge: 'Most by 18 months' },
    ],
  },
  {
    title: 'Sounds & words',
    icon: '💬',
    milestones: [
      { id: 'COOS', label: 'First coos', typicalAge: 'Most by 4 months' },
      { id: 'SQUEALS_OR_RASPBERRIES', label: 'Squeals or blows raspberries', typicalAge: 'Most by 6 months' },
      { id: 'BABBLES', label: 'Babbles', typicalAge: 'Most by 9 months' },
      { id: 'WAVES_BYE_BYE', label: 'Waves bye-bye', typicalAge: 'Most by 12 months' },
      { id: 'SAYS_MAMA_OR_DADA', label: 'Says “mama” or “dada”', typicalAge: 'Most by 12 months' },
      { id: 'FIRST_OTHER_WORD', label: 'First other word', typicalAge: 'Most by 15 months' },
      { id: 'POINTS_TO_ASK', label: 'Points to ask for something', typicalAge: 'Most by 15 months' },
      { id: 'FOLLOWS_ONE_STEP_DIRECTION', label: 'Follows a one-step direction', typicalAge: 'Most by 18 months' },
      { id: 'TWO_WORDS_TOGETHER', label: 'Puts two words together', typicalAge: 'Most by 24 months' },
    ],
  },
  {
    title: 'Moving',
    icon: '🤸',
    milestones: [
      { id: 'LIFTS_HEAD', label: 'Lifts head on tummy', typicalAge: 'Most by 2 months' },
      { id: 'HOLDS_HEAD_STEADY', label: 'Holds head steady', typicalAge: 'Most by 4 months' },
      { id: 'ROLLS_TUMMY_TO_BACK', label: 'Rolls from tummy to back', typicalAge: 'Most by 6 months' },
      { id: 'ROLLS_BACK_TO_TUMMY', label: 'Rolls from back to tummy' },
      { id: 'SITS_WITHOUT_SUPPORT', label: 'Sits without support', typicalAge: 'Most by 9 months' },
      { id: 'CRAWLS', label: 'Crawls', typicalAge: 'Usually 5–14 months' },
      { id: 'PULLS_TO_STAND', label: 'Pulls up to stand', typicalAge: 'Most by 12 months' },
      { id: 'WALKS_HOLDING_FURNITURE', label: 'Walks holding furniture', typicalAge: 'Most by 12 months' },
      { id: 'STANDS_ALONE', label: 'Stands alone', typicalAge: 'Usually 7–17 months' },
      { id: 'FIRST_STEPS', label: 'First steps', typicalAge: 'Most by 15 months' },
      { id: 'WALKS_ALONE', label: 'Walks on their own', typicalAge: 'Most by 18 months' },
      { id: 'CLIMBS_ONTO_FURNITURE', label: 'Climbs onto furniture', typicalAge: 'Most by 18 months' },
      { id: 'RUNS', label: 'Runs', typicalAge: 'Most by 24 months' },
      { id: 'KICKS_BALL', label: 'Kicks a ball', typicalAge: 'Most by 24 months' },
    ],
  },
  {
    title: 'Hands & play',
    icon: '🧸',
    milestones: [
      { id: 'HANDS_TO_MOUTH', label: 'Brings hands to mouth', typicalAge: 'Most by 4 months' },
      { id: 'REACHES_FOR_TOY', label: 'Reaches for a toy', typicalAge: 'Most by 6 months' },
      { id: 'PASSES_TOY_BETWEEN_HANDS', label: 'Passes a toy between hands', typicalAge: 'Most by 9 months' },
      { id: 'PINCER_GRASP', label: 'Picks up small things with thumb and finger', typicalAge: 'Most by 12 months' },
      { id: 'STACKS_TWO_OBJECTS', label: 'Stacks two objects', typicalAge: 'Most by 15 months' },
      { id: 'FEEDS_SELF_WITH_FINGERS', label: 'Feeds self with fingers', typicalAge: 'Most by 15 months' },
      { id: 'SCRIBBLES', label: 'Scribbles', typicalAge: 'Most by 18 months' },
      { id: 'EATS_WITH_SPOON', label: 'Eats with a spoon', typicalAge: 'Most by 24 months' },
    ],
  },
  {
    title: 'Keepsakes',
    icon: '🎉',
    milestones: [
      { id: 'FIRST_TOOTH', label: 'First tooth', typicalAge: 'Usually 3–12 months' },
      { id: 'FIRST_SOLID_FOOD', label: 'First solid food' },
      { id: 'FIRST_BATH', label: 'First bath' },
      { id: 'FIRST_HAIRCUT', label: 'First haircut' },
      { id: 'FIRST_FULL_NIGHTS_SLEEP', label: 'First full night’s sleep' },
      { id: 'FIRST_OUTING', label: 'First outing' },
      { id: 'FIRST_TRIP_AWAY', label: 'First trip away' },
      { id: 'FIRST_SWIM', label: 'First swim' },
      { id: 'FIRST_SHOES', label: 'First shoes' },
      { id: 'MEETS_GRANDPARENTS', label: 'Meets grandparents' },
      { id: 'FIRST_HOLIDAY', label: 'First holiday' },
      { id: 'FIRST_BIRTHDAY', label: 'First birthday' },
    ],
  },
];
