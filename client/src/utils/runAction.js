import toast from "react-hot-toast";
import { getErrorMessage } from "../services/api.js";

// Runs an action and shows a toast for the result
export const runAction = async (action, success) => {
  try {
    const result = await action();
    if (success) toast.success(success);
    return result ?? true;
  } catch (error) {
    toast.error(getErrorMessage(error));
    return false;
  }
};
