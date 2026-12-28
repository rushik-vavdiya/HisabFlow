import crypto from "node:crypto";
import { env } from "../config/env.js";
import { apiError } from "../utils/api.js";

// Each gateway implements charge({ amount, workspaceId, planCode }) and returns { reference }
const gateways = {
  sandbox: {
    charge: async () => ({ reference: `sandbox_${crypto.randomUUID()}` }),
  },
  none: {
    charge: async () => {
      throw apiError(503, "Online payments are not configured. Contact support to change your plan.", { code: "GATEWAY_UNAVAILABLE" });
    },
  },
};

export const getGateway = () => ({ name: env.PAYMENT_GATEWAY, ...gateways[env.PAYMENT_GATEWAY] });
