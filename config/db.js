const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/expense-tracker', {
      serverSelectionTimeoutMS: 5000 // Time out after 5 seconds instead of 30 seconds
    });
    
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    
    // Handle disconnection events
    mongoose.connection.on('disconnected', () => {
      console.log('MongoDB disconnected. Attempting to reconnect...');
    });
    
    mongoose.connection.on('error', (err) => {
      console.error(`MongoDB connection error: ${err.message}`);
    });
    
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    console.warn('WARNING: Running backend server without active database connection. Database operations will not succeed until a database is started.');
  }
};

module.exports = connectDB;
