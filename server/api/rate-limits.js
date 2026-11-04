// Per-endpoint rate limits shared by route handlers.
export const RATE = {
  registerIp: { windowMs: 15 * 60 * 1000, max: 5 },
  registerEmail: { windowMs: 15 * 60 * 1000, max: 3 },
  verifyIp: { windowMs: 15 * 60 * 1000, max: 10 },
  verifyEmail: { windowMs: 15 * 60 * 1000, max: 10 },
  loginIp: { windowMs: 15 * 60 * 1000, max: 20 },
  loginEmail: { windowMs: 15 * 60 * 1000, max: 5 },
  forgotIp: { windowMs: 15 * 60 * 1000, max: 5 },
  forgotEmail: { windowMs: 15 * 60 * 1000, max: 3 },
  resetIp: { windowMs: 15 * 60 * 1000, max: 10 },
  tutorUser: { windowMs: 15 * 60 * 1000, max: 40 },
  tutorIp: { windowMs: 15 * 60 * 1000, max: 120 },
  extractUser: { windowMs: 15 * 60 * 1000, max: 20 },
  extractIp: { windowMs: 15 * 60 * 1000, max: 60 },
};
