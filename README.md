# Healthcare Application Backend

This is the backend for the Healthcare Application, built with Node.js, Express, and MongoDB.

## Features

- Doctor registration and authentication
- OTP verification via SMS (Twilio integration)
- JWT-based authentication
- Protected routes
- Error handling and logging
- MongoDB integration with Mongoose

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or Atlas)
- npm or yarn

## Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables**
   - Copy `.env.example` to `.env`
   - Update the environment variables in `.env` with your configuration

4. **Start the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```

   The server will start on `http://localhost:5000`

## API Endpoints

### Authentication

- `POST /api/v1/doctors/register` - Register a new doctor
- `POST /api/v1/doctors/verify-otp` - Verify OTP
- `POST /api/v1/doctors/login` - Login

## Environment Variables

- `PORT` - Server port (default: 5000)
- `MONGO_URI` - MongoDB connection string
- `JWT_SECRET` - Secret key for JWT
- `JWT_EXPIRES_IN` - JWT expiration time
- `TWILIO_ACCOUNT_SID` - Twilio account SID
- `TWILIO_AUTH_TOKEN` - Twilio auth token
- `TWILIO_PHONE_NUMBER` - Twilio phone number

## Development

- Use `npm run dev` for development with hot-reload
- The server will automatically restart when you make changes

## Production

- Set `NODE_ENV=production` in your environment variables
- Use a process manager like PM2 to run the application in production

## License

This project is licensed under the MIT License.
