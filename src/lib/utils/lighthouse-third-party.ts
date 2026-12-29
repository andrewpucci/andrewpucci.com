export interface AuditedRequest {
  url: string;
  statusCode?: number;
}

/**
 * Lists the off-origin requests an audit was exposed to: any host that isn't
 * blocked, and any blocked host that answered anyway.
 */
export function findThirdPartyRequests(
  requests: AuditedRequest[],
  baseUrl: string,
  blockedHosts: string[]
): string[] {
  const siteOrigin = new URL(baseUrl).origin;

  return requests
    .filter(({ url, statusCode = -1 }) => {
      const { protocol, origin } = new URL(url);
      if (protocol === 'data:' || origin === siteOrigin) return false;

      // Blocked requests stay in Lighthouse's report, with no HTTP status.
      const blocked = blockedHosts.some((host) => origin === `https://${host}`) && statusCode <= 0;
      return !blocked;
    })
    .map(({ url }) => url);
}
