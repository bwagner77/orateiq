// Ensure fake timers are not lingering between tests
afterEach(() => {
  try {
    jest.clearAllTimers();
    jest.clearAllMocks();
  } catch {}
});
