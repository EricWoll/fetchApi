import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { apiError, messageOf } from './internal.js';
import type { ApiError, ApiResult } from './types.js';

export interface UseApiState<T> {
    data: T | null;
    error: ApiError | null;
    isFetching: boolean;
    refetch: () => void;
}

/**
 * Runs `load` on mount and whenever `deps` change. Pass the signal on to the request
 * so it is cancelled on unmount or when superseded.
 *
 *   const user = useApi((signal) => apiGet<User>({ url: `/users/${id}`, signal }), [id]);
 */
export function useApi<T>(
    load: (signal: AbortSignal) => Promise<ApiResult<T>>,
    deps: DependencyList
): UseApiState<T> {
    const loadRef = useRef(load);
    loadRef.current = load;
    const [version, setVersion] = useState(0);
    const [state, setState] = useState<Omit<UseApiState<T>, 'refetch'>>({
        data: null,
        error: null,
        isFetching: true,
    });

    useEffect(() => {
        const controller = new AbortController();
        setState((s) => ({ ...s, isFetching: true }));
        loadRef.current(controller.signal).then(
            (result) => {
                if (controller.signal.aborted) return;
                setState({ data: result.data, error: result.error, isFetching: false });
            },
            (cause) => {
                if (controller.signal.aborted) return;
                const error = apiError('UNKNOWN_ERROR', messageOf(cause), 'useApi', '', 0, cause);
                setState({ data: null, error, isFetching: false });
            }
        );
        return () => controller.abort();
    }, [...deps, version]);

    const refetch = useCallback(() => setVersion((v) => v + 1), []);
    return { ...state, refetch };
}
