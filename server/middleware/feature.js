import { enforceFeature } from "../services/subscriptionService.js";

// Allows the request only when the workspace plan includes the feature
export const requireFeature = (feature) => async (req, res, next) => {
  try {
    await enforceFeature(req.workspace._id, feature);
    next();
  } catch (error) {
    next(error);
  }
};
