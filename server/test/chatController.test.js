const test = require("node:test");
const assert = require("node:assert/strict");
const Message = require("../models/Message");
const { getMessages } = require("../controllers/chatController");

function responseRecorder() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("chat history populates saved certificate details", async () => {
  const originalFind = Message.find;
  const savedMessage = {
    _id: "507f1f77bcf86cd799439011",
    message: "Certificate earned for Python.",
    certificate: {
      certificateId: `SH-${"A".repeat(48)}`,
      skillName: "Python",
      durationSeconds: 1800,
    },
  };
  let filter;
  let populatedPath;

  try {
    Message.find = (query) => {
      filter = query;
      return {
        populate(path) {
          populatedPath = path;
          return this;
        },
        sort: async () => [savedMessage],
      };
    };

    const response = responseRecorder();
    await getMessages(
      { query: { user1: "learner-id", user2: "instructor-id" } },
      response,
    );

    assert.deepEqual(filter, {
      $or: [
        { sender: "learner-id", receiver: "instructor-id" },
        { sender: "instructor-id", receiver: "learner-id" },
      ],
    });
    assert.equal(populatedPath, "certificate");
    assert.equal(response.body[0].certificate.durationSeconds, 1800);
  } finally {
    Message.find = originalFind;
  }
});

test("certificate chat messages have a unique persistent certificate reference", () => {
  const uniqueCertificateIndex = Message.schema.indexes().some(
    ([fields, options]) =>
      fields.certificate === 1 && options.unique === true && options.sparse === true,
  );
  assert.equal(uniqueCertificateIndex, true);
});
