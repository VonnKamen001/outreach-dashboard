// Step-by-step directions for each key someone can paste into Callback, with direct links.
// One place, so Settings, first-time setup and Automation always say the same thing.
// Checked December 2026; these sites move things around, so re-check the links now and then.
export const KEY_GUIDES = {
  anthropic: {
    name: "AI key (Claude)",
    unlocks: "Scout, and a plain-language breakdown of every email you write.",
    cost: "Pay as you go: add a few dollars of credit and it lasts a long time. A Claude Pro or Max plan doesn't cover it; this is billed separately.",
    time: "About 3 minutes",
    links: [
      { label: "Add credit", href: "https://platform.claude.com/settings/billing" },
      { label: "Create a key", href: "https://platform.claude.com/settings/keys" },
    ],
    steps: [
      "Open the Claude Console and sign in (Continue with Google is quickest).",
      "Add credit: open Billing, add a card and buy a small amount of credit.",
      "Open API keys, click Create key and name it Callback.",
      "Copy the key straight away (it starts with sk-ant- and is only shown once), then paste it below.",
    ],
    placeholder: "Paste your AI key (starts with sk-ant-)",
  },
  brave: {
    name: "Web search (Brave)",
    unlocks: "Lets Scout look things up online, and lets Automation find people when Apollo can't.",
    cost: "Brave needs a card on file and gives $5 of free credit each month, about 1,000 searches. Most students stay inside that.",
    time: "About 3 minutes",
    links: [
      { label: "Sign up", href: "https://api-dashboard.search.brave.com/register" },
      { label: "Your API keys", href: "https://api-dashboard.search.brave.com/app/keys" },
    ],
    steps: [
      "Sign up for the Brave Search API and confirm your email.",
      "Choose the Search plan and add a card. The $5 monthly credit is applied automatically.",
      "Open API keys, click Add API key, and name it Callback.",
      "Copy the key and paste it below.",
    ],
    placeholder: "Paste your Brave Search API key",
  },
  apollo: {
    name: "Apollo (find work emails)",
    unlocks: "Finds people's work email addresses in Compose and Automation.",
    cost: "What the API can do depends on your Apollo plan. Each email it finds uses one of your Apollo credits.",
    time: "About 2 minutes",
    links: [
      { label: "Sign up", href: "https://app.apollo.io/#/signup" },
      { label: "Create a key", href: "https://developer.apollo.io/#/keys" },
    ],
    steps: [
      "Sign in to Apollo (or make an account).",
      "Open API keys (Settings → Integrations → API keys).",
      "Click Create new key, name it Callback, and turn on Set as master key.",
      "Copy the key and paste it below.",
    ],
    placeholder: "Paste your Apollo API key",
  },
  musixmatch: {
    name: "Lyrics (Musixmatch)",
    unlocks: "Shows the words to the song playing in the island.",
    cost: "Free key shows part of each song; a paid Musixmatch plan shows all of it.",
    time: "About 3 minutes",
    links: [{ label: "Get a key", href: "https://developer.musixmatch.com" }],
    steps: [
      "Sign up on the Musixmatch developer site.",
      "Open your account page and copy your API key.",
      "Paste it below.",
    ],
    placeholder: "Paste your Musixmatch API key",
  },
};
