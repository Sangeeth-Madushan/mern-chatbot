
import express from "express";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, { 
  useNewUrlParser: true, 
  useUnifiedTopology: true 
})
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// Updated Chat Schema 
const chatSchema = new mongoose.Schema({
  user: String,
  message: String,
  reply: String,
  sessionId: String, 
  timestamp: { type: Date, default: Date.now },
  sender: { type: String, default: 'user' } 
});

const Chat = mongoose.model("Chat", chatSchema);


app.post("/chat", async (req, res) => {
  try {
    const { message, user, sessionId } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // Call Gemini API
    const response = await axios.post(
      `${process.env.GEMINI_API_URL}?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text: message }] }]
      },
      { headers: { "Content-Type": "application/json" } }
    );

    const botReply = response.data.candidates[0].content.parts[0].text;

    // Save user message 
    const userChat = new Chat({ 
      user: user || "Guest", 
      message, 
      reply: "", 
      sessionId: sessionId || "default_session",
      sender: "user"
    });
    await userChat.save();

    // Save bot response 
    const botChat = new Chat({ 
      user: user || "Guest", 
      message: "", 
      reply: botReply, 
      sessionId: sessionId || "default_session",
      sender: "bot"
    });
    await botChat.save();

    res.json({ 
      reply: botReply,
      sessionId: sessionId || "default_session"
    });
  } catch (error) {
    console.error("Chat error:", error.response?.data || error.message);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// Get chat history 
app.get("/history", async (req, res) => {
  try {
    const chats = await Chat.find().sort({ timestamp: 1 }).limit(100);
    
    const formattedChats = chats.map(chat => ({
      _id: chat._id,
      user: chat.user,
      message: chat.message,
      reply: chat.reply,
      sessionId: chat.sessionId,
      sender: chat.sender,
      timestamp: chat.timestamp
    }));
    
    res.json(formattedChats);
  } catch (error) {
    console.error("History error:", error);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});


app.get("/sessions", async (req, res) => {
  try {
    const sessions = await Chat.aggregate([
      {
        $group: {
          _id: "$sessionId",
          lastMessage: { $last: "$$ROOT" },
          messageCount: { $sum: 1 },
          createdAt: { $min: "$timestamp" }
        }
      },
      { $sort: { "lastMessage.timestamp": -1 } }
    ]);
    
    res.json(sessions);
  } catch (error) {
    console.error("Sessions error:", error);
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));