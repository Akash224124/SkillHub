import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io("http://localhost:5000");

const cleanupVideoMedia = ({
  localStreamRef,
  remoteStreamRef,
  peerConnectionRef,
  localVideoRef,
  remoteVideoRef,
  pendingIceCandidatesRef,
  pendingOfferRef,
  acceptedIncomingCallRef,
}) => {
  const tracks = new Set(localStreamRef.current?.getTracks() || []);
  const peerConnection = peerConnectionRef.current;

  peerConnection?.getSenders().forEach((sender) => {
    if (sender.track) tracks.add(sender.track);
  });

  const attachedLocalStream = localVideoRef.current?.srcObject;
  if (attachedLocalStream instanceof MediaStream) {
    attachedLocalStream.getTracks().forEach((track) => tracks.add(track));
  }

  tracks.forEach((track) => track.stop());
  peerConnection?.close();

  localStreamRef.current = null;
  remoteStreamRef.current = null;
  peerConnectionRef.current = null;
  pendingIceCandidatesRef.current = [];
  pendingOfferRef.current = null;
  acceptedIncomingCallRef.current = false;

  if (localVideoRef.current) localVideoRef.current.srcObject = null;
  if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
};

function Chat() {
  const navigate = useNavigate();
  const [connections, setConnections] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [sendError, setSendError] = useState("");
  const attachmentInputRef = useRef(null);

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
  const remoteStreamRef = useRef(null);

  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const activeVideoRoomRef = useRef(null);
  const callAttemptRef = useRef(0);
  const callConnectedRef = useRef(false);

  const pendingIceCandidatesRef = useRef([]);
  const pendingOfferRef = useRef(null);
  const acceptedIncomingCallRef = useRef(false);
  const handleOfferRef = useRef(null);

  // =========================
  // CURRENT USER
  // =========================

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const senderId = user._id || user.id;

  // =========================
  // VIDEO ROOM ID
  // =========================

  const videoRoomId = selectedUser?._id
    ? [String(senderId), String(selectedUser._id)].sort().join("-")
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

        const uniqueConnections = response.data.filter(
          (connection, index, self) => {
            const userId = connection.user?._id || connection.user;

            return (
              index ===
              self.findIndex((item) => {
                const itemUserId = item.user?._id || item.user;

                return String(itemUserId) === String(userId);
              })
            );
          },
        );

        setConnections(uniqueConnections);

        if (uniqueConnections.length > 0) {
  setSelectedUser(uniqueConnections[0].user);
}
        }
       catch (error) {
        console.error("Failed to load connections:", error);
      } finally {
        setLoadingConnections(false);
      }
    };

    loadConnections();

    return () => {
      socket.off("connect", joinUserRoom);
    };
  }, [senderId]);

  useEffect(
    () => () => {
      callAttemptRef.current += 1;
      if (activeVideoRoomRef.current) {
        socket.emit("leaveVideoCall", {
          roomId: activeVideoRoomRef.current,
          userId: senderId,
        });
        activeVideoRoomRef.current = null;
      }
      cleanupVideoMedia({
        localStreamRef,
        remoteStreamRef,
        peerConnectionRef,
        localVideoRef,
        remoteVideoRef,
        pendingIceCandidatesRef,
        pendingOfferRef,
        acceptedIncomingCallRef,
      });
    },
    [senderId],
  );
  useEffect(() => {
    if (!inCall) return;

    const localVideo = localVideoRef.current;
    const localStream = localStreamRef.current;

    if (localVideo && localStream && localVideo.srcObject !== localStream) {
      localVideo.srcObject = localStream;
      localVideo.play().catch((error) => {
        console.warn("Local video playback:", error);
      });
    }

    const video = remoteVideoRef.current;
    const stream = remoteStreamRef.current;

    if (video && stream && video.srcObject !== stream) {
      video.srcObject = stream;

      video.play().catch((error) => {
        console.warn("Remote video playback:", error);
      });
    }
  }, [inCall]);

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
        console.error("Failed to load messages:", error);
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
          String(messageReceiverId) === String(selectedUser?._id)) ||
        (String(messageSenderId) === String(selectedUser?._id) &&
          String(messageReceiverId) === String(senderId));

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

    socket.on("receiveMessage", handleReceiveMessage);

    return () => {
      socket.off("receiveMessage", handleReceiveMessage);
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

    const peerConnection = new RTCPeerConnection({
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

    // Remote audio/video tracks
    // Remote audio/video tracks
    peerConnection.ontrack = (event) => {
      console.log("REMOTE TRACK RECEIVED:", event.track.kind);

      const remoteStream = event.streams?.[0] || new MediaStream([event.track]);

      remoteStreamRef.current = remoteStream;

      const attachRemoteStream = () => {
        const video = remoteVideoRef.current;

        if (!video) {
          console.log("Waiting for remote video element...");
          return;
        }

        if (video.srcObject !== remoteStream) {
          video.srcObject = remoteStream;
        }

        video.play().catch((error) => {
          console.warn("Remote video playback:", error);
        });
      };

      attachRemoteStream();
    };

    // Connection state
    peerConnection.onconnectionstatechange = () => {
      console.log("WebRTC connection state:", peerConnection.connectionState);

      if (peerConnection.connectionState === "failed") {
        console.log("Video connection ended");
        callAttemptRef.current += 1;
        if (activeVideoRoomRef.current) {
          socket.emit("leaveVideoCall", {
            roomId: activeVideoRoomRef.current,
            userId: senderId,
          });
          activeVideoRoomRef.current = null;
        }
        cleanupVideoMedia({
          localStreamRef,
          remoteStreamRef,
          peerConnectionRef,
          localVideoRef,
          remoteVideoRef,
          pendingIceCandidatesRef,
          pendingOfferRef,
          acceptedIncomingCallRef,
        });
        setCalling(false);
        setInCall(false);
      }
    };

    peerConnectionRef.current = peerConnection;

    return peerConnection;
  };

  // =========================
  // START VIDEO CALL
  // =========================

  const startVideoCall = async () => {
    if (!selectedUser?._id || !videoRoomId) {
      return;
    }

    const callAttempt = ++callAttemptRef.current;
    callConnectedRef.current = false;
    activeVideoRoomRef.current = videoRoomId;
    setCalling(true);
    setInCall(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      if (callAttemptRef.current !== callAttempt) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      localStreamRef.current = stream;
      const localVideo = localVideoRef.current;
      if (localVideo) {
        localVideo.srcObject = stream;
        localVideo.play().catch((error) => {
          console.warn("Local video playback:", error);
        });
      }

      const peerConnection = createPeerConnection();

      console.log(
        "LOCAL TRACKS BEFORE OFFER:",
        stream.getTracks().map((track) => ({
          kind: track.kind,
          enabled: track.enabled,
          readyState: track.readyState,
        })),
      );

      stream.getTracks().forEach((track) => {
        const alreadyAdded = peerConnection
          .getSenders()
          .some((sender) => sender.track === track);

        if (!alreadyAdded) {
          peerConnection.addTrack(track, stream);
        }
      });

      socket.emit("joinVideoCall", {
        roomId: videoRoomId,
        userId: senderId,
      });

      socket.emit("videoCallNotification", {
        receiverId: selectedUser._id,
        callerName: user.name,
        roomId: videoRoomId,
      });

      const offer = await peerConnection.createOffer();

      await peerConnection.setLocalDescription(offer);
      console.log(
        "Created offer with local tracks:",
        peerConnection
          .getSenders()
          .map((sender) => sender.track?.kind)
          .filter(Boolean),
      );

      socket.emit("offer", {
        roomId: videoRoomId,
        offer,
      });
    } catch (error) {
      console.error("Failed to start video call:", error);

      if (callAttemptRef.current === callAttempt) {
        cleanupVideoMedia({
          localStreamRef,
          remoteStreamRef,
          peerConnectionRef,
          localVideoRef,
          remoteVideoRef,
          pendingIceCandidatesRef,
          pendingOfferRef,
          acceptedIncomingCallRef,
        });
        activeVideoRoomRef.current = null;
        setCalling(false);
        setInCall(false);
      }

      alert("Camera or microphone permission is required.");
    }
  };

  // =========================
  // ACCEPT INCOMING CALL
  // =========================

  const acceptIncomingCall = async () => {
    if (!incomingCall) {
      return;
    }

    console.log("Accepted incoming video call:", incomingCall.roomId);

    const callAttempt = ++callAttemptRef.current;
    callConnectedRef.current = false;
    activeVideoRoomRef.current = incomingCall.roomId;
    setCalling(true);
    setInCall(true);

    try {
      const stream =
        localStreamRef.current ||
        (await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        }));

      if (callAttemptRef.current !== callAttempt) {
        if (stream !== localStreamRef.current) {
          stream.getTracks().forEach((track) => track.stop());
        }
        return;
      }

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

        if (handleOfferRef.current) {
          await handleOfferRef.current({ offer });
        } else {
          console.error("Offer handler is not ready yet.");
          pendingOfferRef.current = offer;
        }
      }

      setIncomingCall(null);

      console.log("Video call accepted successfully");
    } catch (error) {
      console.error("Failed to access camera/microphone:", error);

      if (callAttemptRef.current === callAttempt) {
        cleanupVideoMedia({
          localStreamRef,
          remoteStreamRef,
          peerConnectionRef,
          localVideoRef,
          remoteVideoRef,
          pendingIceCandidatesRef,
          pendingOfferRef,
          acceptedIncomingCallRef,
        });
        activeVideoRoomRef.current = null;
        setCalling(false);
        setInCall(false);
      }

      alert(
        "Could not access your camera or microphone. Please close other apps using them and try again.",
      );
    }
  };

  // =========================
  // REJECT INCOMING CALL
  // =========================

  const rejectIncomingCall = () => {
    if (!incomingCall) return;

    callAttemptRef.current += 1;
    socket.emit("rejectVideoCall", {
      roomId: incomingCall.roomId,
      receiverId: senderId,
      callerId: incomingCall.callerId,
    });

    if (activeVideoRoomRef.current === incomingCall.roomId) {
      activeVideoRoomRef.current = null;
      cleanupVideoMedia({
        localStreamRef,
        remoteStreamRef,
        peerConnectionRef,
        localVideoRef,
        remoteVideoRef,
        pendingIceCandidatesRef,
        pendingOfferRef,
        acceptedIncomingCallRef,
      });
      setCalling(false);
      setInCall(false);
    }

    setIncomingCall(null);
  };

  // =========================
  // END VIDEO CALL
  // =========================

  const endVideoCall = () => {
    console.log("Ending video call");

    const shouldRateSession = callConnectedRef.current;
    callAttemptRef.current += 1;
    callConnectedRef.current = false;
    if (incomingCall && !acceptedIncomingCallRef.current) {
      socket.emit("rejectVideoCall", {
        roomId: incomingCall.roomId,
        receiverId: senderId,
        callerId: incomingCall.callerId,
      });
    }
    const roomId = activeVideoRoomRef.current || videoRoomId;
    if (roomId) {
      socket.emit("leaveVideoCall", {
        roomId,
        userId: senderId,
      });
    }
    activeVideoRoomRef.current = null;
    cleanupVideoMedia({
      localStreamRef,
      remoteStreamRef,
      peerConnectionRef,
      localVideoRef,
      remoteVideoRef,
      pendingIceCandidatesRef,
      pendingOfferRef,
      acceptedIncomingCallRef,
    });

    setCalling(false);
    setInCall(false);
    setIncomingCall(null);

    if (shouldRateSession && selectedUser?._id) {
      navigate(
        `/rate-user?userId=${selectedUser._id}&userName=${encodeURIComponent(
          selectedUser.name || "SkillHub member",
        )}&source=video-call`,
      );
    }
  };

  // =========================
  // JOIN VIDEO ROOM
  // =========================

  useEffect(() => {
    if (!senderId || !selectedUser?._id || !videoRoomId) {
      return;
    }

    socket.emit("joinVideoCall", {
      roomId: videoRoomId,
      userId: senderId,
    });
  }, [senderId, selectedUser, videoRoomId]);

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
        console.log("Received WebRTC offer");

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

        const peerConnection =
          peerConnectionRef.current || createPeerConnection();

        stream.getTracks().forEach((track) => {
          const alreadyAdded = peerConnection
            .getSenders()
            .some((sender) => sender.track === track);

          if (!alreadyAdded) {
            peerConnection.addTrack(track, stream);
          }
        });

        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(offer),
        );

        for (const candidate of pendingIceCandidatesRef.current) {
          try {
            await peerConnection.addIceCandidate(candidate);
          } catch (error) {
            console.error("Failed to add queued ICE candidate:", error);
          }
        }

        pendingIceCandidatesRef.current = [];

        const answer = await peerConnection.createAnswer();

        await peerConnection.setLocalDescription(answer);

        socket.emit("answer", {
          roomId: videoRoomId,
          answer,
        });

        callConnectedRef.current = true;
        setCalling(false);
        setInCall(true);
      } catch (error) {
        console.error("Failed to handle video offer:", error);

        alert("Could not accept the video call.");
      }
    };

    // -------------------------
    // RECEIVE ANSWER
    // -------------------------

    const handleAnswer = async ({ answer }) => {
      try {
        console.log("Received WebRTC answer");

        if (!peerConnectionRef.current) {
          return;
        }

        // Prevent duplicate / late answer error
        if (peerConnectionRef.current.signalingState !== "have-local-offer") {
          console.log(
            "Ignoring duplicate/late video answer. Current state:",
            peerConnectionRef.current.signalingState,
          );

          return;
        }

        await peerConnectionRef.current.setRemoteDescription(
          new RTCSessionDescription(answer),
        );

        for (const candidate of pendingIceCandidatesRef.current) {
          try {
            await peerConnectionRef.current.addIceCandidate(candidate);
          } catch (error) {
            console.error("Failed to add queued ICE candidate:", error);
          }
        }

        pendingIceCandidatesRef.current = [];

        callConnectedRef.current = true;
        setCalling(false);
        setInCall(true);
      } catch (error) {
        console.error("Failed to handle video answer:", error);
      }
    };

    // -------------------------
    // RECEIVE ICE CANDIDATE
    // -------------------------

    const handleIceCandidate = async ({ candidate }) => {
      try {
        console.log("Received ICE candidate");

        const iceCandidate = new RTCIceCandidate(candidate);

        if (
          peerConnectionRef.current &&
          peerConnectionRef.current.remoteDescription
        ) {
          await peerConnectionRef.current.addIceCandidate(iceCandidate);
        } else {
          pendingIceCandidatesRef.current.push(iceCandidate);
        }
      } catch (error) {
        console.error("Failed to add ICE candidate:", error);
      }
    };

    // -------------------------
    // OTHER USER LEFT
    // -------------------------

    const handleUserLeftVideoCall = () => {
      console.log("Other user left video call");
      const shouldRateSession = callConnectedRef.current;
      callAttemptRef.current += 1;
      callConnectedRef.current = false;
      activeVideoRoomRef.current = null;
      cleanupVideoMedia({
        localStreamRef,
        remoteStreamRef,
        peerConnectionRef,
        localVideoRef,
        remoteVideoRef,
        pendingIceCandidatesRef,
        pendingOfferRef,
        acceptedIncomingCallRef,
      });
      setCalling(false);
      setInCall(false);

      if (shouldRateSession && selectedUser?._id) {
        navigate(
          `/rate-user?userId=${selectedUser._id}&userName=${encodeURIComponent(
            selectedUser.name || "SkillHub member",
          )}&source=video-call`,
        );
      }
    };

    // Make the offer handler available to acceptIncomingCall (outside this effect).
    handleOfferRef.current = handleOffer;

    socket.on("offer", handleOffer);
    socket.on("answer", handleAnswer);
    socket.on("iceCandidate", handleIceCandidate);
    socket.on("userLeftVideoCall", handleUserLeftVideoCall);

    return () => {
      socket.off("offer", handleOffer);
      socket.off("answer", handleAnswer);
      socket.off("iceCandidate", handleIceCandidate);
      socket.off("userLeftVideoCall", handleUserLeftVideoCall);
      if (handleOfferRef.current === handleOffer) {
        handleOfferRef.current = null;
      }
    };
  }, [navigate, selectedUser, videoRoomId]);

  // =========================
  // INCOMING VIDEO CALL
  // =========================

  useEffect(() => {
    const handleIncomingVideoCall = ({ callerId, callerName, roomId }) => {
      console.log("Incoming video call:", roomId);

      setIncomingCall({
        callerId,
        callerName,
        roomId,
      });
    };

    socket.on("incomingVideoCall", handleIncomingVideoCall);

    return () => {
      socket.off("incomingVideoCall", handleIncomingVideoCall);
    };
  }, []);

  useEffect(() => {
    const handleCallRejected = ({ roomId }) => {
      if (roomId !== videoRoomId) return;

      console.log("The other user rejected the video call.");

      endVideoCall();
    };

    socket.on("videoCallRejected", handleCallRejected);

    return () => {
      socket.off("videoCallRejected", handleCallRejected);
    };
  }, [videoRoomId]);

  // =========================
  // SEND CHAT MESSAGE
  // =========================

  const handleSend = async (e) => {
    e.preventDefault();

    if (
      (!message.trim() && !selectedFile) ||
      !selectedUser?._id ||
      sendingMessage
    ) {
      return;
    }

    try {
      setSendingMessage(true);
      setSendError("");

      let response;
      if (selectedFile) {
        const formData = new FormData();
        formData.append("attachment", selectedFile);
        formData.append("receiver", selectedUser._id);
        formData.append("message", message.trim());

        response = await axios.post(
          "http://localhost:5000/api/chat/attachment",
          formData,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          },
        );
      } else {
        response = await axios.post("http://localhost:5000/api/chat/send", {
          sender: senderId,
          receiver: selectedUser._id,
          message: message.trim(),
        });
      }

      socket.emit("sendMessage", response.data);

      setMessages((previousMessages) => {
        const alreadyExists = previousMessages.some(
          (msg) => msg._id === response.data._id,
        );

        if (alreadyExists) {
          return previousMessages;
        }

        return [...previousMessages, response.data];
      });

      setMessage("");
      setSelectedFile(null);
      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      setSendError(
        error.response?.data?.message ||
          "Could not send your message. Please try again.",
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const handleAttachmentChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setSendError("Files must be 20 MB or smaller.");
      setSelectedFile(null);
      event.target.value = "";
      return;
    }

    setSendError("");
    setSelectedFile(file);
  };

  const getAttachmentUrl = (url) =>
    url.startsWith("http") ? url : `http://localhost:5000${url}`;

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
            <strong>{incomingCall.callerName}</strong>
          </div>

          <div className="incoming-call-actions">
            <button
              type="button"
              className="accept-call-button"
              onClick={acceptIncomingCall}
            >
              Accept
            </button>

            <button
              type="button"
              className="reject-call-button"
              onClick={rejectIncomingCall}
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
            <div className="chat-sidebar-empty">Loading connections...</div>
          ) : connections.length === 0 ? (
            <div className="chat-sidebar-empty">
              <div>👥</div>

              <p>No connections yet.</p>

              <span>Accept a skill request to start chatting.</span>
            </div>
          ) : (
            <div className="chat-contact-list">
              {connections.map((connection) => {
                const connectionUser = connection.user;

                const isSelected = selectedUser?._id === connectionUser?._id;

                return (
                  <button
                    key={connection.requestId}
                    className={`chat-contact ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      if (inCall) {
                        endVideoCall();
                      }

                      setSelectedUser(connectionUser);
                    }}
                  >
                    <div className="chat-contact-avatar">
                      {connectionUser?.name
                        ? connectionUser.name.charAt(0).toUpperCase()
                        : "U"}
                    </div>

                    <div className="chat-contact-info">
                      <strong>{connectionUser?.name || "User"}</strong>

                      <span>{connection.skill}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ========================= */}
        {/* RIGHT SIDE */}
        {/* ========================= */}

        <div className="chat-main">
          {!selectedUser ? (
            <div className="chat-no-selection">
              <div className="chat-empty-icon">💬</div>

              <h3>Select a conversation</h3>

              <p>Choose an accepted connection to start chatting.</p>
            </div>
          ) : (
            <>
              {/* ========================= */}
              {/* CHAT HEADER */}
              {/* ========================= */}

              <div className="chat-header">
                <div className="chat-avatar">
                  {selectedUser.name
                    ? selectedUser.name.charAt(0).toUpperCase()
                    : "U"}
                </div>

                <div>
                  <h2>{selectedUser.name || "User"}</h2>

                  <p>
                    <span className="online-dot"></span>
                    Connected
                  </p>
                </div>

                {!inCall ? (
                  <button
                    type="button"
                    className="video-call-button"
                    onClick={startVideoCall}
                  >
                    📹 Video Call
                  </button>
                ) : (
                  <button
                    type="button"
                    className="video-end-button"
                    onClick={endVideoCall}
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
                    {calling ? "Calling..." : "Video call connected"}
                  </div>

                  <div className="video-grid">
                    <div className="video-box">
                      <video ref={localVideoRef} autoPlay muted playsInline />
                    </div>

                    <div className="video-box">
                      <video ref={remoteVideoRef} autoPlay playsInline />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="video-end-button"
                    onClick={endVideoCall}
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
                    <p>Loading messages...</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="chat-empty">
                    <div className="chat-empty-icon">💬</div>

                    <h3>No messages yet</h3>

                    <p>Start a conversation and exchange knowledge.</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const messageSenderId =
                      typeof msg.sender === "object"
                        ? msg.sender._id
                        : msg.sender;

                    const isMine = String(messageSenderId) === String(senderId);

                    return (
                      <div
                        key={msg._id}
                        className={`message-row ${isMine ? "mine" : "theirs"}`}
                      >
                        <div className="message-bubble">
                          {msg.message && <p>{msg.message}</p>}

                          {msg.attachment && (
                            <div className="chat-attachment">
                              {msg.attachment.type?.startsWith("image/") ? (
                                <a
                                  href={getAttachmentUrl(msg.attachment.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <img
                                    src={getAttachmentUrl(msg.attachment.url)}
                                    alt={msg.attachment.name || "Shared image"}
                                    loading="lazy"
                                  />
                                </a>
                              ) : msg.attachment.type?.startsWith("video/") ? (
                                <video
                                  controls
                                  playsInline
                                  preload="metadata"
                                  src={getAttachmentUrl(msg.attachment.url)}
                                />
                              ) : msg.attachment.type?.startsWith("audio/") ? (
                                <audio
                                  controls
                                  preload="metadata"
                                  src={getAttachmentUrl(msg.attachment.url)}
                                />
                              ) : (
                                <a
                                  className="chat-file-link"
                                  href={getAttachmentUrl(msg.attachment.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  download={msg.attachment.name}
                                >
                                  <span aria-hidden="true">📎</span>
                                  <span>
                                    <strong>
                                      {msg.attachment.name || "Shared file"}
                                    </strong>
                                    <small>
                                      {msg.attachment.size
                                        ? `${(msg.attachment.size / (1024 * 1024)).toFixed(2)} MB`
                                        : "Shared file"}
                                    </small>
                                  </span>
                                </a>
                              )}
                              {msg.attachment.type?.startsWith("image/") && (
                                <a
                                  className="chat-file-name"
                                  href={getAttachmentUrl(msg.attachment.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  download={msg.attachment.name}
                                >
                                  {msg.attachment.name || "Shared image"}
                                </a>
                              )}
                            </div>
                          )}

                          <span>
                            {msg.createdAt
                              ? new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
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

              <form className="chat-input-area" onSubmit={handleSend}>
                <input
                  ref={attachmentInputRef}
                  className="chat-attachment-input"
                  type="file"
                  accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.txt,.doc,.docx,.mp4,.webm,.mp3,.m4a,.wav,image/jpeg,image/png,image/gif,image/webp,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/wav"
                  onChange={handleAttachmentChange}
                  aria-label="Choose an image, document, audio, or video file"
                />
                <button
                  type="button"
                  className="chat-attach-button"
                  onClick={() => attachmentInputRef.current?.click()}
                  disabled={sendingMessage}
                  aria-label="Attach a file"
                  title="Attach image, document, audio, or video (up to 20 MB)"
                >
                  📎
                </button>

                <input
                  type="text"
                  placeholder={`Message ${selectedUser.name || "User"}...`}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={sendingMessage}
                />

                <button
                  type="submit"
                  disabled={
                    sendingMessage || (!message.trim() && !selectedFile)
                  }
                >
                  {sendingMessage ? "Sending..." : "Send"}
                </button>

                {selectedFile && (
                  <div className="chat-selected-file">
                    <span aria-hidden="true">📎</span>
                    <span>{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        if (attachmentInputRef.current) {
                          attachmentInputRef.current.value = "";
                        }
                      }}
                      aria-label={`Remove ${selectedFile.name}`}
                    >
                      ×
                    </button>
                  </div>
                )}
                {sendError && (
                  <p className="chat-send-error" role="alert">
                    {sendError}
                  </p>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Chat;
