// Hobbies you can turn on in setup or Settings. Each opens its own page from the Hobbies flyout in the left bar.
import { Bitcoin, Dices, Dumbbell, Fish, Flag, GraduationCap, Medal, Mountain, Snowflake, TrendingUp, Waves } from "lucide-react";

export const HOBBIES = [
  { id: "stocks", label: "Stock deck", icon: TrendingUp, blurb: "Live charts for stocks you follow, plus your pitch decks" },
  { id: "surfing", label: "Surfing", icon: Waves, blurb: "Wave height, swell, wind, water temp and tides" },
  { id: "hiking", label: "Hiking", icon: Mountain, blurb: "Trail weather, air quality and the best hours to go" },
  { id: "snow", label: "Snowboarding", icon: Snowflake, blurb: "Fresh snow, summit temps and wind at the mountains" },
  { id: "golf", label: "Golf", icon: Flag, blurb: "Course weather, wind and the best tee times" },
  { id: "fishing", label: "Fishing", icon: Fish, blurb: "Tides, moon phase, water temp and bite windows" },
  { id: "fitness", label: "Running & gym", icon: Dumbbell, blurb: "Log runs and workouts, weekly totals and streak" },
  { id: "sports", label: "Sports teams", icon: Medal, blurb: "Latest scores and next games for your teams" },
  { id: "school", label: "School sports", icon: GraduationCap, blurb: "College teams in every sport, plus high school teams on MaxPreps" },
  { id: "betting", label: "Sports betting", icon: Dices, blurb: "Live lines and odds, and a tracker for your picks" },
  { id: "crypto", label: "Crypto", icon: Bitcoin, blurb: "Live charts for the coins you follow" },
];
export const HOBBY_IDS = HOBBIES.map((h) => h.id);
export const hobbyPath = (id) => `/hobbies/${id}`;
export const myHobbies = (settings) => (Array.isArray(settings?.hobbies) ? HOBBIES.filter((h) => settings.hobbies.includes(h.id)) : []);
