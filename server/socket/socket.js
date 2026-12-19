
const { Server } = require("socket.io");
const Notification = require("../models/Notification");

const setupSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: [
        "http://localhost:5173",
        "http://10.116.157.62:5173",
      ],
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // =========================
    // CHAT
    // =========================

    socket.on("joinRoom", (userId) => {
      socket.join(String(userId));
      console.log(`User ${userId} joined their room`);
    });

    socket.on("sendMessage", async (message) => {
      try {
        console.log("Message received:", message);

        io.to(String(message.receiver)).emit(
          "receiveMessage",
          message
        );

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

    // =========================
    // WEBRTC VIDEO CALLING
    // =========================

    // INCOMING VIDEO CALL
    socket.on(
      "videoCallNotification",
      async ({ receiverId, callerId, callerName, roomId, bookingId }) => {
        try {
          console.log(
            `Video call from ${callerName} (${callerId}) to ${receiverId}`
          );

          io.to(String(receiverId)).emit("incomingVideoCall", {
            callerId,
            callerName,
            roomId,
            bookingId,
          });

          await Notification.create({
            user: receiverId,
            message: `${callerName} is calling you`,
            type: "video",
          });

          console.log("Video call notification sent");
        } catch (error) {
          console.error("Video call notification error:", error);
        }
      }
    );

    // REJECT VIDEO CALL
    socket.on(
      "rejectVideoCall",
      ({ roomId, receiverId, callerId }) => {
        try {
          console.log(`Video call rejected by ${receiverId}`);

          // Notify the caller directly through their private user room.
          if (callerId) {
            io.to(String(callerId)).emit("videoCallRejected", {
              roomId,
              receiverId,
            });
          }

          // Also notify anyone else in the video-call room.
          if (roomId) {
            socket.to(roomId).emit("videoCallRejected", {
              roomId,
              receiverId,
            });
          }

          console.log("Video call rejection sent");
        } catch (error) {
          console.error("Video call rejection error:", error);
        }
      }
    );

    // ACCEPT VIDEO CALL
    socket.on(
      "acceptVideoCall",
      ({ roomId, receiverId }) => {
        try {
          console.log(`Video call accepted by ${receiverId}`);

          socket.to(roomId).emit("videoCallAccepted", {
            receiverId,
          });

          console.log("Video call acceptance sent");
        } catch (error) {
          console.error("Video call acceptance error:", error);
        }
      }
    );

    // JOIN VIDEO CALL ROOM
    socket.on("joinVideoCall", ({ roomId, userId }) => {
      socket.join(roomId);

      console.log(
        `User ${userId} joined video call room: ${roomId}`
      );

      socket.to(roomId).emit("userJoinedVideoCall", {
        userId,
      });
    });

    // WEBRTC OFFER
    socket.on("offer", ({ roomId, offer }) => {
      console.log("WebRTC offer received");

      socket.to(roomId).emit("offer", {
        offer,
      });
    });

    // WEBRTC ANSWER
    socket.on("answer", ({ roomId, answer }) => {
      console.log("WebRTC answer received");

      socket.to(roomId).emit("answer", {
        answer,
      });
    });

    // ICE CANDIDATE
    socket.on("iceCandidate", ({ roomId, candidate }) => {
      console.log("ICE candidate received");

      socket.to(roomId).emit("iceCandidate", {
        candidate,
      });
    });

    // LEAVE VIDEO CALL
    socket.on("leaveVideoCall", ({ roomId, userId }) => {
      console.log(
        `User ${userId} left video call room: ${roomId}`
      );

      socket.to(roomId).emit("userLeftVideoCall", {
        userId,
      });

      socket.leave(roomId);
    });

    // DISCONNECT
    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  return io;
};

module.exports = setupSocket;
