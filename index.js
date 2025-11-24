require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const axios = require("axios");
const app = express();

app.use(bodyParser.json());

// VERIFY TOKEN
app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = "myverify123";

  let mode = req.query["hub.mode"];
  let token = req.query["hub.verify_token"];
  let challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("WEBHOOK_VERIFIED");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
    
  }
});

// RECEIVE MESSAGES
app.post("/webhook", (req, res) => {
  const body = req.body;

  if (body.object === "page") {
    body.entry.forEach(entry => {
      const event = entry.messaging[0];

      if (event.message && event.message.text) {
        const senderId = event.sender.id;
        const userText = event.message.text;

        console.log("User:", senderId);
        console.log("Message:", userText);

        handleMessage(senderId, userText);
      }
    });

    res.sendStatus(200);
  } else {
    res.sendStatus(404);
  }
});

// SHOW TYPING INDICATOR
async function sendTyping(senderId, isTyping = true) {
  const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;

  try {
    await axios.post(
      `https://graph.facebook.com/v17.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
      {
        recipient: { id: senderId },
        sender_action: isTyping ? "typing_on" : "typing_off"
      }
    );
  } catch (error) {
    console.error("Typing indicator error:", error.response?.data || error.message);
  }
}

// AI REPLY GENERATION
async function generateAIReply(text) {
  try {
    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: text }]
      },
      {
        headers: {
          "Authorization": `Bearer ${process.env.OPENROUTER_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const aiText = response.data.choices[0].message.content?.trim();

    return aiText && aiText.length > 0
      ? aiText
      : "Hmm... I didn’t quite get that. Could you repeat?";
  } catch (error) {
    console.error("AI Error:", error.response?.data || error.message);
    return "Sorry, I'm having trouble responding right now.";
  }
}

// SEND MESSAGE TO FACEBOOK USER
async function sendMessageToUser(recipientId, message) {
  const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;

  try {
    await axios.post(
      `https://graph.facebook.com/v17.0/me/messages?access_token=${PAGE_ACCESS_TOKEN}`,
      {
        recipient: { id: recipientId },
        message: { text: message }
      }
    );
  } catch (error) {
    console.error("Facebook API Error:", error.response?.data || error.message);
  }
}

// HANDLE INCOMING MESSAGE
async function handleMessage(senderId, userText) {
  // 1. Typing ON
  await sendTyping(senderId, true);

  // 2. Generate AI reply
  const aiReply = await generateAIReply(userText);

  console.log("AI Reply:", aiReply);

  // Simulate thinking (1.5 seconds)
  await new Promise(resolve => setTimeout(resolve, 1500));

  // 3. Typing OFF
  await sendTyping(senderId, false);

  // 4. Send final reply
  await sendMessageToUser(senderId, aiReply);
}

// START SERVER
app.listen(3000, () => console.log("Server running on port 3000"));
