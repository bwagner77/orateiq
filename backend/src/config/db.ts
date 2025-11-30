import mongoose from 'mongoose';

export async function connectMongo(uri: string) {
  const opts = { serverSelectionTimeoutMS: 5000 } as any;
  await mongoose.connect(uri, opts);
  return mongoose.connection;
}
