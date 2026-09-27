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

    // =========================
    // CHAT
    // =========================

    // User joins their private room
    socket.on("joinRoom", (userId) => {
      socket.join(userId);

      console.log(
        `User ${userId} joined their room`,
      );
    });

    // Send chat message
    socket.on("sendMessage", async (message) => {
      try {
        console.log(
          "Message received:",
          message,
        );

        // Send message to receiver
        io.to(message.receiver).emit(
          "receiveMessage",
          message,
        );

        // Create notification
        await Notification.create({
          user: message.receiver,
          message:
            "You received a new chat message",
          type: "chat",
        });

        console.log(
          "Notification created successfully",
        );
      } catch (error) {
        console.error(
          "Socket message error:",
          error,
        );
      }
    });

    // =========================
    // WEBRTC VIDEO CALLING
    // =========================

    // -------------------------
    // INCOMING VIDEO CALL
    // -------------------------

    socket.on(
      "videoCallNotification",
      async ({
        receiverId,
        callerName,
        roomId,
      }) => {
        try {
          console.log(
            `Video call from ${callerName} to ${receiverId}`,
          );

          // Send incoming call to receiver
          io.to(receiverId).emit(
            "incomingVideoCall",
            {
              callerName,
              roomId,
            },
          );

          // Save notification
          await Notification.create({
            user: receiverId,
            message: `${callerName} is calling you`,
            type: "video",
          });

          console.log(
            "Video call notification sent",
          );
        } catch (error) {
          console.error(
            "Video call notification error:",
            error,
          );
        }
      },
    );

    // -------------------------
    // REJECT VIDEO CALL
    // -------------------------

    socket.on(
      "rejectVideoCall",
      ({
        roomId,
        receiverId,
      }) => {
        try {
          console.log(
            `Video call rejected by ${receiverId}`,
          );

          // Tell caller that the call was rejected
          socket
            .to(roomId)
            .emit("videoCallRejected", {
              receiverId,
            });

          console.log(
            "Video call rejection sent",
          );
        } catch (error) {
          console.error(
            "Video call rejection error:",
            error,
          );
        }
      },
    );

    // -------------------------
    // ACCEPT VIDEO CALL
    // -------------------------

    socket.on(
      "acceptVideoCall",
      ({
        roomId,
        receiverId,
      }) => {
        try {
          console.log(
            `Video call accepted by ${receiverId}`,
          );

          // Tell caller that receiver accepted
          socket
            .to(roomId)
            .emit("videoCallAccepted", {
              receiverId,
            });

          console.log(
            "Video call acceptance sent",
          );
        } catch (error) {
          console.error(
            "Video call acceptance error:",
            error,
          );
        }
      },
    );

    // -------------------------
    // JOIN VIDEO CALL ROOM
    // -------------------------

    socket.on(
      "joinVideoCall",
      ({
        roomId,
        userId,
      }) => {
        socket.join(roomId);

        console.log(
          `User ${userId} joined video call room: ${roomId}`,
        );

        // Tell the other user that someone joined
        socket
          .to(roomId)
          .emit(
            "userJoinedVideoCall",
            {
              userId,
            },
          );
      },
    );

    // -------------------------
    // SEND WEBRTC OFFER
    // -------------------------

    socket.on(
      "offer",
      ({
        roomId,
        offer,
      }) => {
        console.log(
          "WebRTC offer received",
        );

        socket
          .to(roomId)
          .emit("offer", {
            offer,
          });
      },
    );

    // -------------------------
    // SEND WEBRTC ANSWER
    // -------------------------

    socket.on(
      "answer",
      ({
        roomId,
        answer,
      }) => {
        console.log(
          "WebRTC answer received",
        );

        socket
          .to(roomId)
          .emit("answer", {
            answer,
          });
      },
    );

    // -------------------------
    // SEND ICE CANDIDATE
    // -------------------------

    socket.on(
      "iceCandidate",
      ({
        roomId,
        candidate,
      }) => {
        console.log(
          "ICE candidate received",
        );

        socket
          .to(roomId)
          .emit(
            "iceCandidate",
            {
              candidate,
            },
          );
      },
    );

    // -------------------------
    // LEAVE VIDEO CALL
    // -------------------------

    socket.on(
      "leaveVideoCall",
      ({
        roomId,
        userId,
      }) => {
        console.log(
          `User ${userId} left video call room: ${roomId}`,
        );

        socket
          .to(roomId)
          .emit(
            "userLeftVideoCall",
            {
              userId,
            },
          );

        socket.leave(roomId);
      },
    );

    // =========================
    // DISCONNECT
    // =========================

    socket.on(
      "disconnect",
      () => {
        console.log(
          "User disconnected:",
          socket.id,
        );
      },
    );
  });

  return io;
};

module.exports = setupSocket;