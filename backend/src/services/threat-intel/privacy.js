// The provider receives only a URL's origin and path, never credentials,
// query parameters, or a fragment.
export function buildPrivacySafeLookupUrl(parsedUrl) {
  const hostname = parsedUrl.hostname.includes(':')
    ? `[${parsedUrl.hostname.replace(/^\[|\]$/g, '')}]`
    : parsedUrl.hostname;
  const port = parsedUrl.port ? `:${parsedUrl.port}` : '';
  return `${parsedUrl.scheme}://${hostname}${port}${parsedUrl.pathname}`;
}
