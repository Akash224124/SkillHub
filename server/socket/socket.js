const { Server } = require("socket.io");
const Notification = require("../models/Notification");

const setupSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // User joins their private room
    socket.on("joinRoom", (userId) => {
      socket.join(userId);
      console.log(`User ${userId} joined their room`);
    });

    // Send message to receiver only
    socket.on("sendMessage", async (message) => {
      try {
        console.log("Message received:", message);

        // Send message to receiver's private room
        io.to(message.receiver).emit("receiveMessage", message);

        // Create notification for receiver
        await Notification.create({
          user: message.receiver,
          message: "You received a new chat message",
          type: "chat",
        });

        console.log("Notification created successfully");
      } catch (error) {
        console.error("Socket message error:", error);
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  return io;
};

module.exports = setupSocket;