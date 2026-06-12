# Dynamic QR Code Generator

A fully functional, rewritable QR code generator built with Node.js, Express, and MongoDB.

## Features
- **Dynamic QR Codes**: Generate short links and downloadable QR codes.
- **Rewrite**: Change the destination URL of a QR code anytime without changing the QR image.
- **Dashboard**: View, edit, download, and delete your QR codes.
- **Live Search**: Quickly find QR codes by name or URL.
- **Click Tracking**: Tracks how many times your short link has been clicked.
- **Vercel Ready**: Configured to deploy instantly as a serverless app on Vercel.

## Setup Instructions

1. Clone the repository
2. Install dependencies: `npm install`
3. Create a `.env` file in the root directory and add your MongoDB connection string:
   ```env
   MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/dynamic_qr
   PORT=3000
   ```
4. Start the development server: `npm run dev`

## Deployment
This app includes a `vercel.json` file. Simply import the repository into Vercel and add your `MONGO_URI` environment variable to deploy it live.
