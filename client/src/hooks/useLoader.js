import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "../services/api.js";

// Loads detail data for a page and exposes a reload function
export const useLoader = (load, deps) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    try {
      setError(null);
      setData(await load());
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, reload, loading: data == null && !error };
};
