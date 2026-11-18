export const isAPIReady = async (): Promise<boolean> => {
  try {
    const base = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8080';
    const response = await fetch(`${base}/health/ready`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    return response.ok;
  } catch {
    return false;
  }
};
