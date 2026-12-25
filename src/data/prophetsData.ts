import nabiHeroBanner from '../assets/images/nabi_hero_banner_1798027266586.jpg';
import { PROPHETS_PART_1 } from './prophets/part1_adam_shaleh';
import { PROPHETS_PART_2 } from './prophets/part2_ibrahim_yaqub';
import { PROPHETS_PART_3 } from './prophets/part3_yusuf_harun';
import { PROPHETS_PART_4 } from './prophets/part4_zulkifli_yunus';
import { PROPHETS_PART_5 } from './prophets/part5_zakaria_muhammad';

export type { ProphetArtTheme, ProphetStory } from './prophets/types';

export const NABI_HERO_IMAGE = nabiHeroBanner;

export const PROPHETS_LIST = [
  ...PROPHETS_PART_1,
  ...PROPHETS_PART_2,
  ...PROPHETS_PART_3,
  ...PROPHETS_PART_4,
  ...PROPHETS_PART_5,
];
