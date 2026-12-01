// Figure controllers. Each figure runtime registers a `set(state)` here when it mounts,
// so the deck can drive a figure the same way its own controls do.
export const controllers = new Map();
export const register = (name, controller) => controllers.set(name, controller);
