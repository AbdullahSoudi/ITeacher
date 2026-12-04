// Advisory form validation; the backend remains authoritative.
export function extractYouTubeVideoId(value) {
    if (typeof value !== 'string' || value.length > 2048 || /[\x00-\x20\x7f\\]/.test(value)) return null;

    let url;
    try {
        url = new URL(value);
    } catch {
        return null;
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;

    let id = null;
    if (['youtu.be', 'www.youtu.be'].includes(url.hostname)) {
        id = url.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
        if (url.pathname === '/watch') {
            const values = url.searchParams.getAll('v');
            if (values.length === 1) id = values[0];
        } else {
            id = url.pathname.match(/^\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
        }
    }
    return typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
