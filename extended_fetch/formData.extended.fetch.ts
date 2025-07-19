import {
    buildQueryString,
    createApiError,
    handleFetchError,
    parseResponse,
} from '../utils/helpers.fetch.utils';
import {
    ApiFormDataOptions,
    ApiFormDataResult,
} from './types/types.extended.fetch';

/**
 *  -- Extended Fetch for Form Data Requests --
 *
 * This function handles form data requests, allowing for file uploads and other form data submissions.
 * It supports custom headers, response types, and error handling.
 */
export async function apiFormData<T>({
    url,
    formData,
    urlQueryParams,
    requestHeaders,
    responseType = 'json',
    operation = 'Form data request',
    timeout = 30000,
    method = 'POST',
}: ApiFormDataOptions): Promise<ApiFormDataResult<T>> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiFormDataResult<T> = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method,
        },
    };

    // Prepare form data
    let form: FormData;

    if (formData instanceof FormData) {
        form = formData;
    } else {
        form = new FormData();
        Object.entries(formData).forEach(([key, value]) => {
            if (value instanceof File) {
                form.append(key, value);
            } else {
                form.append(key, value.toString());
            }
        });
    }

    let headers: Record<string, string> = {};
    if (requestHeaders) {
        headers = { ...headers, ...requestHeaders };
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(fullUrl, {
            method,
            headers,
            body: form,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        if (!response.ok) {
            let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            let errorDetails: any = null;

            try {
                const errorText = await response.text();
                errorDetails = errorText;
                try {
                    const errorJson = JSON.parse(errorText);
                    errorDetails = errorJson;
                    if (errorJson.message) errorMessage = errorJson.message;
                } catch {}
            } catch {}

            const apiError = createApiError(
                `${operation} failed: ${errorMessage}`,
                response.status,
                response.status.toString(),
                errorDetails,
                operation,
                fullUrl
            );

            result.error = apiError;
            result.errors.push(apiError);
            return result;
        }

        const { data, error } = await parseResponse<T>(
            response,
            responseType,
            operation,
            fullUrl
        );

        if (error) {
            result.error = error;
            result.errors.push(error);
        } else {
            result.data = data;
            result.success = true;
        }

        return result;
    } catch (error: any) {
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        const apiError = handleFetchError(error, operation, fullUrl, timeout);
        result.error = apiError;
        result.errors.push(apiError);

        return result;
    }
}
