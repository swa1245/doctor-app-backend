import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const connectDB = async () => {
  try {
    // Try different MongoDB connection strings in order
    const connectionStrings = [
      process.env.MONGO_URI, // Try the .env setting first
      'mongodb://localhost:27017/doctor-app', // Local MongoDB
      'mongodb://127.0.0.1:27017/doctor-app' // Alternative local address
    ];
    
    let conn;
    let lastError;
    
    // Try each connection string until one works
    for (const connectionString of connectionStrings) {
      if (!connectionString) continue;
      
      try {
        console.log(`Attempting to connect to MongoDB with: ${connectionString.split('@')[0]}...`);
        conn = await mongoose.connect(connectionString);
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return; // Connection successful, exit function
      } catch (error) {
        console.log(`Failed to connect with ${connectionString.split('@')[0]}: ${error.message}`);
        lastError = error;
      }
    }
    
    // If we get here, all connection attempts failed
    throw lastError || new Error('All MongoDB connection attempts failed');
  } catch (error) {
    console.error(`Error: ${error.message}`);
    console.log('\nPlease make sure MongoDB is installed and running locally,');
    console.log('or update your .env file with a valid MONGO_URI.\n');
    process.exit(1);
  }
};

export default connectDB;
