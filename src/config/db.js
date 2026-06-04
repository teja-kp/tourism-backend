import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/itinerary-builder');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.warn(`MongoDB Connection Warning: ${error.message}`);
    console.warn('The application will fallback to high-fidelity In-Memory Database mode.');
    // Do NOT exit process. This keeps the server running and functioning via memoryDb!
  }
};

export default connectDB;
