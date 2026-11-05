// Site-level access setting, committed with the code.
//
// PRIVATE_SITE = true means the Netlify project's visibility is "Private"
// (Project configuration → General → Visitor access → Project visibility),
// so Netlify itself only lets you in and the app skips its own password.
//
// If you ever make the project Public, set this to false and add
// APP_PASSWORD + SESSION_SECRET in Netlify, or anyone with the URL gets in.
export const PRIVATE_SITE = true;
