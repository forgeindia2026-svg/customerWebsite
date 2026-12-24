import { initRedis } from './services/redisService';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import http from 'http';
import path from 'path';
import compression from 'compression';

import productRoutes from './routes/productRoutes';
import jobRoutes from './routes/jobRoutes';
import orderRoutes from './routes/orderRoutes';
import authRoutes from './routes/authRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import notificationRoutes from './routes/notificationRoutes';
import categoryRoutes from './routes/categoryRoutes';
import paymentRoutes from './routes/paymentRoutes';
import uploadRoutes from './routes/uploadRoutes';
import reportRoutes from './routes/reportRoutes';
import { seedDatabase } from './seed';
import { initSocket } from './socket';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const server = http.createServer(app);

// Initialize Socket.io Real-time Gateway
initSocket(server);
initRedis();

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization']
}));
app.use(compression()); // ⚡ Gzip all responses - reduces payload size by 70-80%
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use('/images', express.static(path.join(__dirname, '../public/images')));
app.use('/apk', express.static(path.join(__dirname, '../public/apk')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', version: '2.6.1', message: 'CCTV eCommerce Backend API & Socket Server is running', timestamp: new Date() });
});

import attendanceRoutes, { autoCloseStaleAttendances } from './routes/attendanceRoutes';
import queryRoutes from './routes/queryRoutes';
import qrRoutes from './routes/qrRoutes';
import orderTypeRoutes from './routes/orderTypeRoutes';
import messagesRoutes from './routes/messagesRoutes';
import usersRoutes from './routes/usersRoutes';
import agoraRoutes from './routes/agoraRoutes';
import groupRoutes from './routes/groupRoutes';
import expenseRoutes from './routes/expenseRoutes';
import videoRoutes from './routes/videoRoutes';

// API Routes
app.use('/api/products', productRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/queries', queryRoutes);
app.use('/api/qrcodes', qrRoutes);
app.use('/api/order-types', orderTypeRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/agora', agoraRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/videos', videoRoutes);

import Job from './models/Job';
import { clearDashboardCache } from './routes/dashboardRoutes';

// Database connection & Server start
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cctv-ecommerce';

mongoose
  .connect(mongoUri)
  .then(async () => {
    console.log('✅ Connected to MongoDB successfully.');
    try {
      await Job.syncIndexes();
      console.log('⚡ Job database indexes synchronized.');
    } catch (e: any) {
      console.warn('Index sync note:', e.message);
    }
    // await seedDatabase();

    // ⚡ Warm the dashboard cache immediately after DB connects
    // so the first real user request is instant
    setTimeout(() => {
      clearDashboardCache();
      fetch(`http://localhost:${port}/api/dashboard`)
        .then(() => console.log('🔥 Dashboard cache warmed on startup'))
        .catch((e) => console.warn('Cache warm failed:', e.message));
    }, 2000); // Wait 2s for server to fully start

    // 🕒 Setup automatic EOD attendance auto-close timer (checks every minute, triggers at 11:59 PM IST)
    setInterval(() => {
      try {
        const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        if (istNow.getHours() === 23 && istNow.getMinutes() === 59) {
          console.log('🌙 Running 11:59 PM EOD Attendance Auto-Close routine...');
          autoCloseStaleAttendances(undefined, true);
        }
      } catch (err) {
        console.error('Error in EOD cron ticker:', err);
      }
    }, 60 * 1000);
  })
  .catch((err) => {
    console.error('⚠️ MongoDB Connection Note:', err.message || err);
    console.log('ℹ️ Operating in fallback mode or waiting for MongoDB service startup...');
  });

server.listen(Number(port), '0.0.0.0', () => {
  console.log(`🚀 Shared Backend API & Socket Server is running at http://0.0.0.0:${port}`);
});
