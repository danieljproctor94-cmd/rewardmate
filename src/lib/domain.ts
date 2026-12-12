export const APP_DOMAIN = 'app.rewardmate.com.au';
export const LANDING_DOMAIN = 'rewardmate.com.au';
export const CLICK_DOMAIN = 'click.rewardmate.com.au';

export function isClickDomain(): boolean {
    const cleanHostname = window.location.hostname.replace(/^www\./, '').toLowerCase();
    return cleanHostname === CLICK_DOMAIN || cleanHostname.startsWith('click.');
}

export function isAppDomain(): boolean {
    const hostname = window.location.hostname;
    const cleanHostname = hostname.replace(/^www\./, '');

    // Allow explicit landing preview override on localhost
    if (window.location.search.includes('domain=landing')) {
        return false;
    }

    // Allow testing locally on localhost, 127.0.0.1, or sub-routing
    return cleanHostname === APP_DOMAIN ||
        cleanHostname === 'localhost' ||
        cleanHostname === '127.0.0.1' ||
        cleanHostname === 'app.localhost' ||
        cleanHostname.startsWith('app.') ||
        // Support path-based routing check in local dev so we can easily toggle views
        window.location.search.includes('domain=app') ||
        window.localStorage.getItem('simulate_app_subdomain') === 'true';
}

export function getAppUrl(path: string = '/'): string {
    const hostname = window.location.hostname;

    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        // Local simulation path override
        const separator = path.includes('?') ? '&' : '?';
        return `${path}${separator}domain=app`;
    }

    return `https://${APP_DOMAIN}${path}`;
}

export function getLandingUrl(path: string = '/'): string {
    const hostname = window.location.hostname;

    if (hostname === 'localhost' || hostname === '127.0.0.1') {
        return path;
    }

    return `https://${LANDING_DOMAIN}${path}`;
}

export function slugify(text: string): string {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')           // Replace spaces with -
        .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
        .replace(/\-\-+/g, '-')         // Replace multiple - with single -
        .replace(/^-+/, '')             // Trim - from start of text
        .replace(/-+$/, '');            // Trim - from end of text
}
