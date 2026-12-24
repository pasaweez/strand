// Public build-time settings. Kept here rather than in a .env file, because
// Wrangler would also load a .env file as local secrets.
export const config = {
  /**
   * The app's origin, where the site's forms and buttons lead. Local runs
   * and tests point it elsewhere with PUBLIC_APP_ORIGIN.
   */
  appOrigin: import.meta.env.PUBLIC_APP_ORIGIN || "https://app.strand.example",
};

/** Sign-in, where "Log in", "Start free" and the Free Plan lead. */
export const signInUrl = `${config.appOrigin}/auth`;
