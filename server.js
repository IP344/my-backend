import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());

const FRONTEND_KEY = "yourFrontendKey123";

// Hugging Face Model (text2text)
const HF_MODEL = "google/flan-t5-base";

// Instruction for Hugging Face
const INSTRUCTION = `Convert the following user prompt into a professional Image Generation JSON Schema. 
Include these keys:
- prompt (string, user idea rewritten clearly),
- size (string, e.g., "512x512", "1024x1024"),
- style (string: realistic, anime, cartoon, fantasy, etc.),
- lighting (string: cinematic, natural, studio, dark, neon, etc.),
- camera_angle (string: close-up, wide shot, aerial, etc.),
- color_palette (string: pastel, neon cyberpunk, monochrome, etc.),
- mood (string: calm, energetic, dark, futuristic, etc.),
- details (string: short description of extra detailing),
- format (string: JPG, PNG, WEBP).

Return only valid JSON, nothing else.`;

// ==================
// API endpoint
// ==================
app.post("/api/chat", async (req, res) => {
  const clientKey = req.headers["x-api-key"];

  if (clientKey !== FRONTEND_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Message is required" });
  }

  try {
    // Hugging Face API Call
    const response = await fetch(`https://api-inference.huggingface.co/models/${HF_MODEL}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.HF_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: `${INSTRUCTION}\nUser: ${message}`,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("❌ HF API Error:", errText);
      return res.status(500).json({ error: "Hugging Face API failed", details: errText });
    }

    const hfData = await response.json();

    let output;

    // Case 1: Array with generated_text
    if (Array.isArray(hfData) && hfData[0]?.generated_text) {
      try {
        output = JSON.parse(hfData[0].generated_text);
      } catch {
        output = { raw: hfData[0].generated_text };
      }
    }
    // Case 2: Direct JSON
    else if (hfData.generated_text) {
      try {
        output = JSON.parse(hfData.generated_text);
      } catch {
        output = { raw: hfData.generated_text };
      }
    }
    // Case 3: Error object from HF
    else if (hfData.error) {
      return res.status(500).json({ error: hfData.error });
    }
    // Case 4: Unexpected response
    else {
      output = hfData;
    }

    return res.json({ provider: "huggingface", output });
  } catch (err) {
    console.error("❌ Server Error:", err);
    return res.status(500).json({ error: "Something went wrong", details: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
