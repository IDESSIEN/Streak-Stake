export type PactTemplate = {
  id: string;
  name: string;
  habit: string;
  icon: string;
  category: string;
  stake: number;
  duration: number;
  tint: string;
  verificationType?: "github";
};

export const PACT_TEMPLATES: PactTemplate[] = [
  { id: "gym",       name: "Hit the Gym",     habit: "Gym 3x this week",     icon: "activity",   category: "Move",  stake: 0.10, duration: 30, tint: "#FF6B35" },
  { id: "walk",      name: "Daily Walk",      habit: "Walk 10,000 steps",    icon: "navigation", category: "Move",  stake: 0.05, duration: 14, tint: "#06D6A0" },
  { id: "meditate",  name: "Meditate",        habit: "Meditate 10 minutes",  icon: "heart",      category: "Mind",  stake: 0.05, duration: 21, tint: "#836EF9" },
  { id: "read",      name: "Read More",       habit: "Read 30 minutes",      icon: "book-open",  category: "Mind",  stake: 0.05, duration: 30, tint: "#FFD166" },
  { id: "phone",     name: "Phone Curfew",    habit: "No phone after 9pm",   icon: "smartphone", category: "Focus", stake: 0.10, duration: 14, tint: "#4CC9F0" },
  { id: "code",      name: "Ship Daily",      habit: "Commit code daily",    icon: "github",     category: "Build", stake: 0.10, duration: 30, tint: "#836EF9", verificationType: "github" },
  { id: "water",     name: "Hydrate",         habit: "Drink 2L of water",    icon: "droplet",    category: "Body",  stake: 0.05, duration: 7,  tint: "#4CC9F0" },
  { id: "sugar",     name: "No Sugar",        habit: "No added sugar",       icon: "coffee",     category: "Body",  stake: 0.25, duration: 14, tint: "#FF59A8" },
  { id: "sleep",     name: "Sleep Early",     habit: "In bed by 11pm",       icon: "moon",       category: "Body",  stake: 0.10, duration: 21, tint: "#836EF9" },
  { id: "journal",   name: "Journal",         habit: "Journal one page",     icon: "edit-3",     category: "Mind",  stake: 0.05, duration: 14, tint: "#FFD166" },
  { id: "cold",      name: "Cold Shower",     habit: "Cold shower",          icon: "wind",       category: "Body",  stake: 0.10, duration: 7,  tint: "#4CC9F0" },
  { id: "sober",     name: "Sober Streak",    habit: "No alcohol today",     icon: "x-circle",   category: "Body",  stake: 0.25, duration: 30, tint: "#FF6B35" },
];
