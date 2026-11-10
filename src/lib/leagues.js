// Leagues the Sports pages can follow (ids match /api/feeds).
export const PRO = [["nfl", "NFL"], ["nba", "NBA"], ["mlb", "MLB"], ["nhl", "NHL"], ["wnba", "WNBA"], ["mls", "MLS"]];
export const COLLEGE = [
  ["cfb", "Football"], ["cbb", "Men's basketball"], ["wcbb", "Women's basketball"], ["cbase", "Baseball"], ["csoft", "Softball"],
  ["wvb", "Women's volleyball"], ["mvb", "Men's volleyball"], ["msoc", "Men's soccer"], ["wsoc", "Women's soccer"],
  ["chock", "Men's hockey"], ["wchock", "Women's hockey"], ["lax", "Men's lacrosse"], ["wlax", "Women's lacrosse"],
];
export const LEAGUE_NAME = Object.fromEntries([...PRO, ...COLLEGE.map(([id, n]) => [id, `College ${n.toLowerCase()}`])]);
