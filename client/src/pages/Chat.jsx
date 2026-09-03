import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";

const socket = io("http://localhost:5000");

function Chat() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const senderId = user.id;

  // Keep Vijay as the current test receiver.
  // Later we can replace this with a selected user.
  const receiverId = "6a8721f91f872a28fa841665";

  useEffect(() => {
    if (!senderId) return;

    socket.emit("joinRoom", senderId);

    const loadMessages = async () => {
      try {
        const response = await axios.get(
          `http://localhost:5000/api/chat?user1=${senderId}&user2=${receiverId}`
        );

        setMessages(response.data);
      } catch (error) {
        console.error("Failed to load messages:", error);
      }
    };

    loadMessages();

    const handleReceiveMessage = (newMessage) => {
      setMessages((previousMessages) => [
        ...previousMessages,
        newMessage,
      ]);
    };

    socket.on("receiveMessage", handleReceiveMessage);

    return () => {
      socket.off("receiveMessage", handleReceiveMessage);
    };
  }, [senderId]);

  const handleSend = async (e) => {
    e.preventDefault();

    if (!message.trim()) return;

    try {
      const response = await axios.post(
        "http://localhost:5000/api/chat/send",
        {
          sender: senderId,
          receiver: receiverId,
          message: message.trim(),
        }
      );

      socket.emit("sendMessage", response.data);

      setMessages((previousMessages) => {
        const alreadyExists = previousMessages.some(
          (msg) => msg._id === response.data._id
        );

        if (alreadyExists) {
          return previousMessages;
        }

        return [...previousMessages, response.data];
      });

      setMessage("");
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  };

  return (
    <div className="chat-page">
      <div className="chat-container">

        <div className="chat-header">
          <div className="chat-avatar">V</div>

          <div>
            <h2>SkillHub Chat</h2>
            <p>
              <span className="online-dot"></span>
              Connected
            </p>
          </div>
        </div>

        <div className="messages-container">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty-icon">💬</div>

              <h3>No messages yet</h3>

              <p>
                Start a conversation and exchange knowledge.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine =
                String(msg.sender) === String(senderId) ||
                String(msg.sender?._id) === String(senderId);

              return (
                <div
                  key={msg._id}
                  className={`message-row ${
                    isMine ? "mine" : "theirs"
                  }`}
                >
                  <div className="message-bubble">
                    <p>{msg.message}</p>

                    <span>
                      {msg.createdAt
                        ? new Date(
                            msg.createdAt
                          ).toLocaleTimeString([], {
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

        <form
          className="chat-input-area"
          onSubmit={handleSend}
        >
          <input
            type="text"
            placeholder="Type a message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          <button type="submit">
            Send
          </button>
        </form>

      </div>
    </div>
  );
}

export default Chat;