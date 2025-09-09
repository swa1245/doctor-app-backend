import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import connectDB from './config/db.js';
import doctorRoutes from './routes/doctor.routes.js';
import prescriptionRoutes from './routes/prescription.routes.js';
import { globalErrorHandler, notFound } from './middleware/errorHandler.js';
import patientRoutes from './routes/patient.routes.js';
import { debugAuthMiddleware } from './utils/debugMiddleware.js';

// Load environment variables
dotenv.config();

// Create Express app
const app = express();

// 1) GLOBAL MIDDLEWARES
// Enable CORS
app.use(cors());
app.options('*', cors());

// Development logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Body parser, reading data from body into req.body
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// 2) ROUTES
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Welcome to the Health Management System API',
  });
  console.log('Backend is fine')
});

// Apply debug middleware to all API routes
app.use('/api/v1/*', debugAuthMiddleware);

// API routes
app.use('/api/v1/doctors', doctorRoutes);
app.use('/api/v1/prescriptions', prescriptionRoutes);
app.use('/api/v1/patients', patientRoutes);

// Handle undefined routes
app.all('*', notFound);

// 3) GLOBAL ERROR HANDLING
app.use(globalErrorHandler);

// 4) SERVER
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    
    // Start the server
    const server = app.listen(PORT, () => {
      console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      console.log('server port is => ', process.env.NODE_ENV, PORT)
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (err) => {
      console.log('UNHANDLED REJECTION! 💥 Shutting down...');
      console.log(err.name, err.message);
      server.close(() => {
        process.exit(1);
      });
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server
startServer();

export default app;
