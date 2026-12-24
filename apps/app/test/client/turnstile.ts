/** A Turnstile stand-in that passes at once, handing over `token`. */
export function passingTurnstile(token = "test-turnstile-token"): NonNullable<Window["turnstile"]> {
  return {
    render(_container, options) {
      queueMicrotask(() => options.callback(token));
      return "widget-1";
    },
    remove() {},
  };
}

/** A Turnstile stand-in whose widget fails to run. */
export function failingTurnstile(): NonNullable<Window["turnstile"]> {
  return {
    render(_container, options) {
      queueMicrotask(() => options["error-callback"]());
      return "widget-1";
    },
    remove() {},
  };
}

/** A Turnstile stand-in whose check never finishes. */
export function pendingTurnstile(): NonNullable<Window["turnstile"]> {
  return { render: () => "widget-1", remove() {} };
}
