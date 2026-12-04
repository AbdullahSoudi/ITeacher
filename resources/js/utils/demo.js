export function isDemoMode() {
    return typeof document !== 'undefined' && document.querySelector?.('meta[name="iteacher-demo"]')?.content === 'true';
}
