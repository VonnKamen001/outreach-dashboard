// Site-level settings, committed with the code.

// The owner: the one account that keeps the original data, can set the Google app credentials,
// and is the only one who may use the site's own AI key and sender name from Netlify's settings.
// Everyone else signs in with Google and gets a separate, empty space of their own.
export const OWNER_EMAIL = (process.env.OWNER_EMAIL || "vonnjames@gmail.com").trim().toLowerCase();
