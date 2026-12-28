export async function singleAttempt(fetchImpl, url, signal) {
  let response;

  try {
    response = await fetchImpl(url, { signal });
  } catch (cause) {
    const error = new Error(cause.message, { cause });
    error.retryable = true;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(`request failed: ${response.status}`);
    error.retryable = response.status >= 500;
    throw error;
  }

  return response.json();
}

export async function fetchWithPolicy(url, options = {}) {
  const {
    fetchImpl = fetch,
    timeoutMs = 1000,
    retries = 2,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    createController = () => new AbortController(),
    setTimer = setTimeout,
    clearTimer = clearTimeout,
  } = options;

  const maxAttempts = retries + 1;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Backoff inainte de reincercarea N: 50, 100, 200 ... ms
    if (attempt > 1) await sleep(50 * 2 ** (attempt - 2));

    // Controller NOU la fiecare incercare (un semnal anulat nu se refoloseste).
    const controller = createController();
    const timer = setTimer(() => controller.abort(), timeoutMs);
    try {
      return await singleAttempt(fetchImpl, url, controller.signal);
    } catch (error) {
      if (!error.retryable) throw error; // 4xx si JSON invalid: fara retry
      lastError = error;
    } finally {
      clearTimer(timer); // timerul se elimina mereu, la succes si la esec
    }
  }

  throw new Error(
    `request failed after ${maxAttempts} attempts: ${lastError.message}`,
    { cause: lastError },
  );
}
