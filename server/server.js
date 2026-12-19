const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const http = require("http");
const setupSocket = require("./socket/socket");
const notificationRoutes = require("./routes/notificationRoutes");
const chatRoutes = require("./routes/chatRoutes");
const requestRoutes = require("./routes/requestRoutes");
const userRoutes = require("./routes/userRoutes");
const ratingRoutes = require("./routes/ratingRoutes");
const learningGoalRoutes = require("./routes/learningGoalRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const certificateRoutes = require("./routes/certificateRoutes");


dotenv.config();

connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Serve uploaded profile pictures
app.use("/uploads", express.static("uploads"));

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/users", userRoutes);
app.use("/api/ratings", ratingRoutes);
app.use("/api/goals", learningGoalRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/certificates", certificateRoutes);

// Test route
app.get("/", (req, res) => {
  res.send("SkillHub Server is Running");
});

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

setupSocket(server);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});