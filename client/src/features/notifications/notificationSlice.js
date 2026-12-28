import { createResourceSlice } from "../../app/resourceSlice.js";
import { get, post } from "../../services/api.js";

export const notificationApi = {
  read: (id) => post(`/notifications/${id}/read`),
  readAll: () => post("/notifications/read-all"),
};

const { reducer, thunks } = createResourceSlice("notifications", {
  feed: { request: () => get("/notifications"), initial: { items: [], unread: 0 } },
});

export const fetchNotifications = thunks.feed;
export default reducer;
