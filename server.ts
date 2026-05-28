import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = 3000;

// Body parsing with 20MB limit for uploading captured or loaded images
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ limit: "20mb", extended: true }));

// Lazy initializer for Gemini client to prevent crash during start if GEMINI_API_KEY is not defined
let aiClient: GoogleGenAI | null = null;
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured. Please add your API key in the Secrets panel in AI Studio.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// API endpoint to check if Gemini key is set
app.get("/api/config-check", (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const isConfigured = !!apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.length > 10;
  res.json({ ok: isConfigured });
});

// API endpoint: Extract words from picture (photo/OCR) via Gemini
app.post("/api/gemini/parse-image", async (req, res) => {
  try {
    const ai = getAiClient();
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: "Missing image data (imageBase64)" });
    }

    // Strip out potential base64 prefixes if present on sever side
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

    const imagePart = {
      inlineData: {
        mimeType: mimeType || "image/jpeg",
        data: cleanBase64,
      },
    };

    const promptText = "Extract all separate English vocabulary words, terms, or short phrases from this image. Only output the unique English words themselves as a JSON array of strings. Do not include page numbers, random single letters (unless 'a', 'I'), or punctuation. Just return a raw list of words for learning.";

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        imagePart,
        { text: promptText }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.STRING
          }
        }
      }
    });

    const text = response.text || "[]";
    const words = JSON.parse(text);
    res.json({ success: true, words });
  } catch (error: any) {
    console.error("Gemini parse-image error:", error);
    res.status(500).json({ error: error.message || "Failed to process image OCR" });
  }
});

// API endpoint: Auto-generate phonetic IPA, translations, and bilingual example sentences
app.post("/api/gemini/enrich-words", async (req, res) => {
  try {
    const ai = getAiClient();
    const { words } = req.body;
    if (!words || !Array.isArray(words) || words.length === 0) {
      return res.status(400).json({ error: "Missing array of words" });
    }

    const trimmedWords = words.map((w: any) => String(w).trim()).filter(Boolean);
    if (trimmedWords.length === 0) {
      return res.json({ success: true, enriched: [] });
    }

    const promptText = `For each of the English words in this list: ${JSON.stringify(trimmedWords)}, generate:
1. Standard International Phonetic Alphabet (IPA) transcription (e.g., /ˌdɪkˈteɪ.ʃən/).
2. A brief, accurate Chinese translation containing parts of speech (e.g., 'n. 听写，默写').
3. An interesting, natural English example sentence showing typical usage of the word.
4. A precise Chinese translation of that example sentence.

Optimize the output for student vocabulary study. Output MUST strictly match the requested JSON schema.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING, description: "The original English word input" },
              phonetic: { type: Type.STRING, description: "IPA phonetic representation wrapped in /.../" },
              translation: { type: Type.STRING, description: "Chinese parts of speech with definitions" },
              sentenceEn: { type: Type.STRING, description: "A high-quality English example sentence" },
              sentenceZh: { type: Type.STRING, description: "The Chinese translation of the example sentence" }
            },
            required: ["word", "phonetic", "translation", "sentenceEn", "sentenceZh"]
          }
        }
      }
    });

    const text = response.text || "[]";
    const enriched = JSON.parse(text);
    res.json({ success: true, enriched });
  } catch (error: any) {
    console.error("Gemini enrich-words error:", error);
    res.status(500).json({ error: error.message || "Failed to generate word details" });
  }
});

// Integrate Vite DEV middle-ware or serve static folders in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Serve index.html as a fallback for unknown routes
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server starting on http://localhost:${PORT}`);
  });
}

startServer();
