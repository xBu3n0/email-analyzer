import { DependencyList, useEffect, useState } from "react";

interface AsyncDataState<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
}

export function useAsyncData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  dependencies: DependencyList,
  enabled = true
) {
  const [state, setState] = useState<AsyncDataState<T>>({
    data: null,
    error: null,
    isLoading: enabled
  });

  useEffect(() => {
    if (!enabled) {
      setState((current) => ({
        ...current,
        isLoading: false
      }));
      return undefined;
    }

    const controller = new AbortController();

    setState((current) => ({
      ...current,
      error: null,
      isLoading: true
    }));

    void load(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return;
        }

        setState({
          data,
          error: null,
          isLoading: false
        });
      })
      .catch((requestError) => {
        if (controller.signal.aborted) {
          return;
        }

        setState({
          data: null,
          error: requestError instanceof Error ? requestError.message : "Request failed.",
          isLoading: false
        });
      });

    return () => controller.abort();
  }, dependencies);

  return state;
}
