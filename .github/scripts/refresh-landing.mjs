// Asks seerial.es to read the GitHub releases again, so a new version shows up right away
// instead of within 10 minutes (see src/app/api/revalidate in seerial-landing-page).
//
// Needs the LANDING_REVALIDATE_SECRET secret (same value as REVALIDATE_SECRET in Vercel).
// Never fails the release: the page refreshes by itself anyway.
const secret = process.env.LANDING_REVALIDATE_SECRET;
const url = process.env.LANDING_REVALIDATE_URL || 'https://www.seerial.es/api/revalidate';

if (!secret) {
  console.log('LANDING_REVALIDATE_SECRET is not set: the page will refresh within 10 minutes');
} else {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(20_000),
    });
    console.log(`${url} -> ${response.status} ${await response.text()}`);
  } catch (error) {
    console.log(`Could not refresh ${url}: ${error.message}`);
  }
}
