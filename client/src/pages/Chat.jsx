import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io("http://10.116.157.62:5000");
function Chat() {
  const [connections, setConnections] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");

  const [loadingConnections, setLoadingConnections] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // =========================
  // VIDEO CALL STATE
  // =========================

  const [inCall, setInCall] = useState(false);
  const [calling, setCalling] = useState(false);

  const [incomingCall, setIncomingCall] = useState(null);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);

  const pendingIceCandidatesRef = useRef([]);
  const pendingOfferRef = useRef(null);
  const acceptedIncomingCallRef = useRef(false);

  // =========================
  // CURRENT USER
  // =========================

  const user = JSON.parse(
    localStorage.getItem("user") || "{}",
  );

  const senderId = user._id || user.id;

  // =========================
  // VIDEO ROOM ID
  // =========================

  const videoRoomId = selectedUser?._id
    ? [String(senderId), String(selectedUser._id)]
        .sort()
        .join("-")
    : null;

  // =========================
  // LOAD CONNECTIONS
  // =========================

  useEffect(() => {
    if (!senderId) return;

    const joinUserRoom = () => {
      socket.emit("joinRoom", senderId);
    };

    if (socket.connected) {
      joinUserRoom();
    } else {
      socket.once("connect", joinUserRoom);
    }

    const loadConnections = async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await axios.get(
          "http://localhost:5000/api/requests/connections",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        setConnections(response.data);

        if (response.data.length > 0) {
          setSelectedUser(response.data[0].user);
        }
      } catch (error) {
        console.error(
          "Failed to load connections:",
          error,
        );
      } finally {
        setLoadingConnections(false);
      }
    };

    loadConnections();

    return () => {
      socket.off("connect", joinUserRoom);
    };
  }, [senderId]);

  // =========================
  // LOAD MESSAGES
  // =========================

  useEffect(() => {
    if (!senderId || !selectedUser?._id) {
      setMessages([]);
      return;
    }

    const loadMessages = async () => {
      setLoadingMessages(true);

      try {
        const response = await axios.get(
          `http://localhost:5000/api/chat?user1=${senderId}&user2=${selectedUser._id}`,
        );

        setMessages(response.data);
      } catch (error) {
        console.error(
          "Failed to load messages:",
          error,
        );
      } finally {
        setLoadingMessages(false);
      }
    };

    loadMessages();
  }, [senderId, selectedUser]);

  // =========================
  // RECEIVE REAL-TIME MESSAGES
  // =========================

  useEffect(() => {
    const handleReceiveMessage = (newMessage) => {
      const messageSenderId =
        typeof newMessage.sender === "object"
          ? newMessage.sender._id
          : newMessage.sender;

      const messageReceiverId =
        typeof newMessage.receiver === "object"
          ? newMessage.receiver._id
          : newMessage.receiver;

      const belongsToCurrentChat =
        (String(messageSenderId) === String(senderId) &&
          String(messageReceiverId) ===
            String(selectedUser?._id)) ||
        (String(messageSenderId) ===
          String(selectedUser?._id) &&
          String(messageReceiverId) ===
            String(senderId));

      if (belongsToCurrentChat) {
        setMessages((previousMessages) => {
          const alreadyExists = previousMessages.some(
            (msg) => msg._id === newMessage._id,
          );

          if (alreadyExists) {
            return previousMessages;
          }

          return [...previousMessages, newMessage];
        });
      }
    };

    socket.on(
      "receiveMessage",
      handleReceiveMessage,
    );

    return () => {
      socket.off(
        "receiveMessage",
        handleReceiveMessage,
      );
    };
  }, [senderId, selectedUser]);

  // =====================================================
  // WEBRTC
  // =====================================================

  // =========================
  // CREATE PEER CONNECTION
  // =========================

  const createPeerConnection = () => {
    if (peerConnectionRef.current) {
      return peerConnectionRef.current;
    }

    const peerConnection =
      new RTCPeerConnection({
        iceServers: [
          {
            urls: "stun:stun.l.google.com:19302",
          },
        ],
      });

    // ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate && videoRoomId) {
        socket.emit("iceCandidate", {
          roomId: videoRoomId,
          candidate: event.candidate,
        });
      }
    };

    // Remote video
    peerConnection.ontrack = (event) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject =
          event.streams[0];
      }
    };

    // Connection state
    peerConnection.onconnectionstatechange = () => {
      console.log(
        "WebRTC connection state:",
        peerConnection.connectionState,
      );

      if (
        peerConnection.connectionState ===
          "failed" ||
        peerConnection.connectionState ===
          "disconnected" ||
        peerConnection.connectionState ===
          "closed"
      ) {
        console.log(
          "Video connection ended",
        );
      }
    };

    peerConnectionRef.current =
      peerConnection;

    return peerConnection;
  };

  // =========================
  // START VIDEO CALL
  // =========================

  const startVideoCall = async () => {
    if (
      !selectedUser?._id ||
      !videoRoomId
    ) {
      return;
    }

    // Send incoming call notification
    socket.emit(
      "videoCallNotification",
      {
        receiverId: selectedUser._id,
        callerName: user.name,
        roomId: videoRoomId,
      },
    );

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia(
          {
            video: true,
            audio: true,
          },
        );

      localStreamRef.current = stream;

      if (localVideoRef.current) {
        localVideoRef.current.srcObject =
          stream;
      }

      const peerConnection =
        createPeerConnection();

      stream.getTracks().forEach((track) => {
        const alreadyAdded =
          peerConnection
            .getSenders()
            .some(
              (sender) =>
                sender.track === track,
            );

        if (!alreadyAdded) {
          peerConnection.addTrack(
            track,
            stream,
          );
        }
      });

      socket.emit("joinVideoCall", {
        roomId: videoRoomId,
        userId: senderId,
      });

      const offer =
        await peerConnection.createOffer();

      await peerConnection.setLocalDescription(
        offer,
      );

      socket.emit("offer", {
        roomId: videoRoomId,
        offer,
      });

      setCalling(true);
      setInCall(true);
    } catch (error) {
      console.error(
        "Failed to start video call:",
        error,
      );

      alert(
        "Camera or microphone permission is required.",
      );
    }
  };

  // =========================
  // ACCEPT INCOMING CALL
  // =========================

  const acceptIncomingCall = async () => {
  if (!incomingCall) {
    return;
  }

  console.log(
    "Accepted incoming video call:",
    incomingCall.roomId,
  );

  try {
    const stream =
      localStreamRef.current ||
      (await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      }));

    localStreamRef.current = stream;

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }

    socket.emit("acceptVideoCall", {
      roomId: incomingCall.roomId,
      receiverId: senderId,
    });
    acceptedIncomingCallRef.current = true;

if (pendingOfferRef.current) {
  const offer = pendingOfferRef.current;
  pendingOfferRef.current = null;

  await handleOffer({ offer });
}

    setIncomingCall(null);

    console.log("Video call accepted successfully");
  } catch (error) {
    console.error(
      "Failed to access camera/microphone:",
      error,
    );

    alert(
      "Could not access your camera or microphone. Please close other apps using them and try again.",
   );
  }
};

  // =========================
  // REJECT INCOMING CALL
  // =========================

  const rejectIncomingCall = () => {
    if (!incomingCall) {
      return;
    }

    console.log(
      "Rejected incoming video call:",
      incomingCall.roomId,
    );

    socket.emit("rejectVideoCall", {
      roomId: incomingCall.roomId,
      receiverId: senderId,
    });

    setIncomingCall(null);
  };

  // =========================
  // END VIDEO CALL
  // =========================

  const endVideoCall = () => {
    console.log("Ending video call");

    if (localStreamRef.current) {
      localStreamRef.current
        .getTracks()
        .forEach((track) => {
          track.stop();
        });

      localStreamRef.current = null;
    }

    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    pendingIceCandidatesRef.current = [];

    if (videoRoomId) {
      socket.emit("leaveVideoCall", {
        roomId: videoRoomId,
        userId: senderId,
      });
    }

    setCalling(false);
    setInCall(false);
  };

  // =========================
  // JOIN VIDEO ROOM
  // =========================

  useEffect(() => {
    if (
      !senderId ||
      !selectedUser?._id ||
      !videoRoomId
    ) {
      return;
    }

    socket.emit("joinVideoCall", {
      roomId: videoRoomId,
      userId: senderId,
    });
  }, [
    senderId,
    selectedUser,
    videoRoomId,
  ]);

  // =========================
  // WEBRTC SOCKET EVENTS
  // =========================

  useEffect(() => {
    if (!selectedUser?._id || !videoRoomId) {
      return;
    }

    // -------------------------
    // RECEIVE OFFER
    // -------------------------

    const handleOffer = async ({ offer }) => {
      try {
        console.log(
          "Received WebRTC offer",
        );

        if (!acceptedIncomingCallRef.current) {
  console.log("Offer received. Waiting for Accept.");
  pendingOfferRef.current = offer;
  return;
}

const stream =
  localStreamRef.current ||
  (await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: true,
  }));

        localStreamRef.current = stream;

        if (localVideoRef.current) {
          localVideoRef.current.srcObject =
            stream;
        }

        const peerConnection =
          peerConnectionRef.current ||
          createPeerConnection();

        stream
          .getTracks()
          .forEach((track) => {
            const alreadyAdded =
              peerConnection
                .getSenders()
                .some(
                  (sender) =>
                    sender.track ===
                    track,
                );

            if (!alreadyAdded) {
              peerConnection.addTrack(
                track,
                stream,
              );
            }
          });

        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(
            offer,
          ),
        );

        for (const candidate of
          pendingIceCandidatesRef.current) {
          try {
            await peerConnection.addIceCandidate(
              candidate,
            );
          } catch (error) {
            console.error(
              "Failed to add queued ICE candidate:",
              error,
            );
          }
        }

        pendingIceCandidatesRef.current =
          [];

        const answer =
          await peerConnection.createAnswer();

        await peerConnection.setLocalDescription(
          answer,
        );

        socket.emit("answer", {
          roomId: videoRoomId,
          answer,
        });

        setCalling(false);
        setInCall(true);
      } catch (error) {
        console.error(
          "Failed to handle video offer:",
          error,
        );

        alert(
          "Could not accept the video call.",
        );
      }
    };

    // -------------------------
    // RECEIVE ANSWER
    // -------------------------

    const handleAnswer = async ({
      answer,
    }) => {
      try {
        console.log(
          "Received WebRTC answer",
        );

        if (!peerConnectionRef.current) {
          return;
        }

        // Prevent duplicate / late answer error
        if (
          peerConnectionRef.current
            .signalingState !==
          "have-local-offer"
        ) {
          console.log(
            "Ignoring duplicate/late video answer. Current state:",
            peerConnectionRef.current
              .signalingState,
          );

          return;
        }

        await peerConnectionRef.current.setRemoteDescription(
          new RTCSessionDescription(
            answer,
          ),
        );

        for (const candidate of
          pendingIceCandidatesRef.current) {
          try {
            await peerConnectionRef.current.addIceCandidate(
              candidate,
            );
          } catch (error) {
            console.error(
              "Failed to add queued ICE candidate:",
              error,
            );
          }
        }

        pendingIceCandidatesRef.current =
          [];

        setCalling(false);
        setInCall(true);
      } catch (error) {
        console.error(
          "Failed to handle video answer:",
          error,
        );
      }
    };

    // -------------------------
    // RECEIVE ICE CANDIDATE
    // -------------------------

    const handleIceCandidate = async ({
      candidate,
    }) => {
      try {
        console.log(
          "Received ICE candidate",
        );

        const iceCandidate =
          new RTCIceCandidate(candidate);

        if (
          peerConnectionRef.current &&
          peerConnectionRef.current
            .remoteDescription
        ) {
          await peerConnectionRef.current.addIceCandidate(
            iceCandidate,
          );
        } else {
          pendingIceCandidatesRef.current.push(
            iceCandidate,
          );
        }
      } catch (error) {
        console.error(
          "Failed to add ICE candidate:",
          error,
        );
      }
    };

    // -------------------------
    // OTHER USER LEFT
    // -------------------------

    const handleUserLeftVideoCall = () => {
      console.log(
        "Other user left video call",
      );

      if (localStreamRef.current) {
        localStreamRef.current
          .getTracks()
          .forEach((track) => {
            track.stop();
          });

        localStreamRef.current = null;
      }

      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
        peerConnectionRef.current =
          null;
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject =
          null;
      }

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject =
          null;
      }

      pendingIceCandidatesRef.current =
        [];

      setCalling(false);
      setInCall(false);
    };

    socket.on("offer", handleOffer);
    socket.on("answer", handleAnswer);
    socket.on(
      "iceCandidate",
      handleIceCandidate,
    );
    socket.on(
      "userLeftVideoCall",
      handleUserLeftVideoCall,
    );

    return () => {
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off(
        "iceCandidate",
        handleIceCandidate,
      );
      socket.off(
        "userLeftVideoCall",
        handleUserLeftVideoCall,
      );
    };
  }, [
    selectedUser,
    videoRoomId,
  ]);

  // =========================
  // INCOMING VIDEO CALL
  // =========================

  useEffect(() => {
    const handleIncomingVideoCall = ({
      callerName,
      roomId,
    }) => {
      console.log(
        "Incoming video call:",
        roomId,
      );

      setIncomingCall({
        callerName,
        roomId,
      });
    };

    socket.on(
      "incomingVideoCall",
      handleIncomingVideoCall,
    );

    return () => {
      socket.off(
        "incomingVideoCall",
        handleIncomingVideoCall,
      );
    };
  }, []);

  // =========================
  // SEND CHAT MESSAGE
  // =========================

  const handleSend = async (e) => {
    e.preventDefault();

    if (
      !message.trim() ||
      !selectedUser?._id
    ) {
      return;
    }

    try {
      const response =
        await axios.post(
          "http://localhost:5000/api/chat/send",
          {
            sender: senderId,
            receiver: selectedUser._id,
            message: message.trim(),
          },
        );

      socket.emit(
        "sendMessage",
        response.data,
      );

      setMessages(
        (previousMessages) => {
          const alreadyExists =
            previousMessages.some(
              (msg) =>
                msg._id ===
                response.data._id,
            );

          if (alreadyExists) {
            return previousMessages;
          }

          return [
            ...previousMessages,
            response.data,
          ];
        },
      );

      setMessage("");
    } catch (error) {
      console.error(
        "Failed to send message:",
        error,
      );
    }
  };

  // =========================
  // UI
  // =========================

  return (
    <div className="chat-page">

      {/* ========================= */}
      {/* INCOMING CALL NOTIFICATION */}
      {/* ========================= */}

      {incomingCall && (
        <div className="incoming-call-notification">
          <div>
            📹 Incoming video call from{" "}
            <strong>
              {incomingCall.callerName}
            </strong>
          </div>

          <div className="incoming-call-actions">

            <button
              type="button"
              className="accept-call-button"
              onClick={
                acceptIncomingCall
              }
            >
              Accept
            </button>

            <button
              type="button"
              className="reject-call-button"
              onClick={
                rejectIncomingCall
              }
            >
              Reject
            </button>

          </div>
        </div>
      )}

      <div className="chat-container">

        {/* ========================= */}
        {/* LEFT SIDE */}
        {/* ========================= */}

        <div className="chat-sidebar">

          <div className="chat-sidebar-header">
            <h2>Chats</h2>
          </div>

          {loadingConnections ? (
            <div className="chat-sidebar-empty">
              Loading connections...
            </div>
          ) : connections.length ===
            0 ? (
            <div className="chat-sidebar-empty">
              <div>👥</div>

              <p>
                No connections yet.
              </p>

              <span>
                Accept a skill request
                to start chatting.
              </span>
            </div>
          ) : (
            <div className="chat-contact-list">

              {connections.map(
                (connection) => {
                  const connectionUser =
                    connection.user;

                  const isSelected =
                    selectedUser?._id ===
                    connectionUser?._id;

                  return (
                    <button
                      key={
                        connection.requestId
                      }
                      className={`chat-contact ${
                        isSelected
                          ? "active"
                          : ""
                      }`}
                      onClick={() => {
                        if (inCall) {
                          endVideoCall();
                        }

                        setSelectedUser(
                          connectionUser,
                        );
                      }}
                    >

                      <div className="chat-contact-avatar">
                        {connectionUser?.name
                          ? connectionUser.name
                              .charAt(0)
                              .toUpperCase()
                          : "U"}
                      </div>

                      <div className="chat-contact-info">
                        <strong>
                          {connectionUser?.name ||
                            "User"}
                        </strong>

                        <span>
                          {connection.skill}
                        </span>
                      </div>

                    </button>
                  );
                },
              )}

            </div>
          )}

        </div>

        {/* ========================= */}
        {/* RIGHT SIDE */}
        {/* ========================= */}

        <div className="chat-main">

          {!selectedUser ? (
            <div className="chat-no-selection">

              <div className="chat-empty-icon">
                💬
              </div>

              <h3>
                Select a conversation
              </h3>

              <p>
                Choose an accepted
                connection to start
                chatting.
              </p>

            </div>
          ) : (
            <>

              {/* ========================= */}
              {/* CHAT HEADER */}
              {/* ========================= */}

              <div className="chat-header">

                <div className="chat-avatar">
                  {selectedUser.name
                    ? selectedUser.name
                        .charAt(0)
                        .toUpperCase()
                    : "U"}
                </div>

                <div>
                  <h2>
                    {selectedUser.name ||
                      "User"}
                  </h2>

                  <p>
                    <span className="online-dot"></span>
                    Connected
                  </p>
                </div>

                {!inCall ? (
                  <button
                    type="button"
                    className="video-call-button"
                    onClick={
                      startVideoCall
                    }
                  >
                    📹 Video Call
                  </button>
                ) : (
                  <button
                    type="button"
                    className="video-end-button"
                    onClick={
                      endVideoCall
                    }
                  >
                    ❌ End Call
                  </button>
                )}

              </div>

              {/* ========================= */}
              {/* VIDEO CALL */}
              {/* ========================= */}

              {inCall && (
                <div className="video-call-container">

                  <div className="video-status">
                    {calling
                      ? "Calling..."
                      : "Video call connected"}
                  </div>

                  <div className="video-grid">

                    <div className="video-box">

                      <video
                        ref={
                          localVideoRef
                        }
                        autoPlay
                        muted
                        playsInline
                      />

                      <span className="video-label">
                        You
                      </span>

                    </div>

                    <div className="video-box">

                      <video
                        ref={
                          remoteVideoRef
                        }
                        autoPlay
                        playsInline
                      />

                      <span className="video-label">
                        {selectedUser.name ||
                          "User"}
                      </span>

                    </div>

                  </div>

                  <button
                    type="button"
                    className="video-end-button"
                    onClick={
                      endVideoCall
                    }
                  >
                    End Video Call
                  </button>

                </div>
              )}

              {/* ========================= */}
              {/* MESSAGES */}
              {/* ========================= */}

              <div className="messages-container">

                {loadingMessages ? (
                  <div className="chat-empty">
                    <p>
                      Loading messages...
                    </p>
                  </div>
                ) : messages.length ===
                  0 ? (
                  <div className="chat-empty">

                    <div className="chat-empty-icon">
                      💬
                    </div>

                    <h3>
                      No messages yet
                    </h3>

                    <p>
                      Start a conversation
                      and exchange
                      knowledge.
                    </p>

                  </div>
                ) : (
                  messages.map((msg) => {

                    const messageSenderId =
                      typeof msg.sender ===
                      "object"
                        ? msg.sender._id
                        : msg.sender;

                    const isMine =
                      String(
                        messageSenderId,
                      ) ===
                      String(senderId);

                    return (
                      <div
                        key={msg._id}
                        className={`message-row ${
                          isMine
                            ? "mine"
                            : "theirs"
                        }`}
                      >

                        <div className="message-bubble">

                          <p>
                            {msg.message}
                          </p>

                          <span>
                            {msg.createdAt
                              ? new Date(
                                  msg.createdAt,
                                ).toLocaleTimeString(
                                  [],
                                  {
                                    hour: "2-digit",
                                    minute:
                                      "2-digit",
                                  },
                                )
                              : ""}
                          </span>

                        </div>

                      </div>
                    );
                  })
                )}

              </div>

              {/* ========================= */}
              {/* MESSAGE INPUT */}
              {/* ========================= */}

              <form
                className="chat-input-area"
                onSubmit={handleSend}
              >

                <input
                  type="text"
                  placeholder={`Message ${
                    selectedUser.name ||
                    "User"
                  }...`}
                  value={message}
                  onChange={(e) =>
                    setMessage(
                      e.target.value,
                    )
                  }
                />

                <button type="submit">
                  Send
                </button>

              </form>

            </>
          )}

        </div>
      </div>
    </div>
  );
}

export default Chat;