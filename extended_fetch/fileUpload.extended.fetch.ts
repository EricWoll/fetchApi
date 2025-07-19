import {
    buildQueryString,
    createApiError,
    handleFetchError,
    parseResponse,
} from '../utils/helpers.fetch.utils';
import {
    ApiFileUploadOptions,
    ApiFileUploadResult,
} from './types/types.extended.fetch';

/**
 *  -- File Upload Function --
 *
 * Performs a file upload to the specified URL with optional form data and headers.
 * Returns a promise that resolves to an ApiFileUploadResult containing the response data or error.
 */
export async function apiFileUpload<T>({
    url,
    files,
    formData,
    urlQueryParams,
    requestHeaders,
    responseType = 'json',
    operation = 'File upload',
    timeout = 60000, // Longer timeout for file uploads
}: ApiFileUploadOptions): Promise<ApiFileUploadResult<T>> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiFileUploadResult<T> = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        uploadProgress: 0,
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'POST',
        },
    };

    // Prepare form data
    const form = new FormData();

    // Add files
    if (files instanceof FileList) {
        Array.from(files).forEach((file, index) => {
            form.append(`file${index}`, file);
        });
    } else if (Array.isArray(files)) {
        files.forEach((file, index) => {
            form.append(`file${index}`, file);
        });
    } else {
        form.append('file', files);
    }

    // Add additional form data
    if (formData) {
        Object.entries(formData).forEach(([key, value]) => {
            form.append(key, value.toString());
        });
    }

    let headers: Record<string, string> = {};
    if (requestHeaders) {
        headers = { ...headers, ...requestHeaders };
    }
    // Don't set Content-Type for FormData - let browser set it with boundary

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(fullUrl, {
            method: 'POST',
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
            result.uploadProgress = 100;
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
