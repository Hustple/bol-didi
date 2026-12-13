// The projector frame must never read the normal profile, inbox, drafts or vault.
// A top-level visit to / still takes the usual PIN path.
export function presenting() {
  return typeof window !== "undefined" && window.parent !== window && location.search === "?present=1";
}

export function appStorage() {
  return presenting() ? window.sessionStorage : window.localStorage;
}
