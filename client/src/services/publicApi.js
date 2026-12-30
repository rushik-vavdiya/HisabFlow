import { get, post, readBootJson } from "./api.js";

export const publicApi = {
  plans: async () => {
    try {
      return (await readBootJson("plans")) ?? get("/public/plans");
    } catch {
      return get("/public/plans");
    }
  },
  contact: (body) => post("/public/contact", body),
};
