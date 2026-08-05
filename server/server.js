const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");

dotenv.config();      // MUST be here
console.log(process.env.MONGO_URI);
connectDB();          // AFTER dotenv.config()

const app = express();