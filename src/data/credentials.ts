// Single source for the headline numbers shown across the site.
// Update these here; pages must not hard-code them.

export const YEARS_OF_EXPERIENCE = 10;

export const TEACHING_TOTALS = {
  // Eight host units: six physical teaching sites, 接案人生研究所, and 資策會.
  // A grouped engagement is not the same thing as a host unit.
  venues: 8,
  // Seven hospital sessions, the two-day 中正高工 workshop (one engagement),
  // the 2026-10-22 community talk, and the three 資策會 talks (11/05, 11/13, 11/17).
  sessions: 12,
  // Conservative existing floor of 250+, plus 40+ at 接案人生研究所
  // (attendance supplied by the speaker, not an inferred count from photos).
  // 資策會 attendance is not recorded, so those talks do not raise the floor.
  attendees: '290+',
} as const;
