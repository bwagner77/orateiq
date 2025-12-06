import mongoose from 'mongoose';

export default async function globalTeardown() {
  try {
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  } catch {}

  // Clear any remaining timers to prevent open handles
  try {
    jest.clearAllTimers();
  } catch {}
}
