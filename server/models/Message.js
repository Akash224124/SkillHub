const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    message: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    attachment: {
      url: {
        type: String,
        trim: true,
      },
      name: {
        type: String,
        trim: true,
        maxlength: 255,
      },
      type: {
        type: String,
        trim: true,
      },
      size: {
        type: Number,
        min: 0,
      },
    },
    certificate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Certificate",
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.pre("validate", function validateMessageContent() {
  if (!this.message && !this.attachment?.url && !this.certificate) {
    this.invalidate("message", "A message or attachment is required.");
  }
});

messageSchema.index({ certificate: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Message", messageSchema);