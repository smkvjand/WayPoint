import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize server-side Gemini API client
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    console.warn("WARNING: GEMINI_API_KEY is not defined in the environment. AI features will fallback to rules-based patterns.");
  }

  const ai = geminiApiKey
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      })
    : null;

  // AI Classification endpoint
  app.post("/api/classify", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ error: "Text prompt is required" });
      }

      if (!ai) {
        // Safe backend fallback if API key is not ready yet
        return res.json(getLocalFallback(text));
      }

      const prompt = `Classify this user task: "${text}"`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "You are an intelligent task-to-location mapper. Classify the task into correct category and store_type.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: "Must be exactly one of: groceries | hardware | pharmacy | electronics | food | fitness | other",
              },
              store_type: {
                type: Type.STRING,
                description: "A plain-English store type or facility keyword to search nearby (e.g. 'grocery store', 'hardware store', 'pharmacy', 'electronics store', 'restaurant', 'cafe', 'gym', 'convenience')",
              },
              label: {
                type: Type.STRING,
                description: "A short elegant 2-3 word display label summarizing the task",
              },
            },
            required: ["category", "store_type", "label"],
          },
        },
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("Empty response from AI engine");
      }

      const parsed = JSON.parse(resultText.trim());
      return res.json(parsed);
    } catch (error: any) {
      console.error("AI Classify error:", error);
      // Fail gracefully: fallback to rule-based parsing
      return res.json(getLocalFallback(req.body?.text || ""));
    }
  });

  // Local fallback parsing logic in case GenAI is offline or key is missing
  function getLocalFallback(text: string) {
    const normalized = text.toLowerCase();
    if (normalized.includes("battery") || normalized.includes("screw") || normalized.includes("hardware") || normalized.includes("tool") || normalized.includes("strip")) {
      return {
        category: "hardware",
        store_type: "hardware store",
        label: "Hardware Pickup"
      };
    }
    if (normalized.includes("caffeine") || normalized.includes("pill") || normalized.includes("pharmacy") || normalized.includes("med") || normalized.includes("cvs") || normalized.includes("prescription")) {
      return {
        category: "pharmacy",
        store_type: "pharmacy",
        label: "Pharmacy Care"
      };
    }
    if (normalized.includes("gym") || normalized.includes("workout") || normalized.includes("fitness") || normalized.includes("protein") || normalized.includes("run")) {
      return {
        category: "fitness",
        store_type: "gym",
        label: "Fitness Session"
      };
    }
    if (normalized.includes("apple") || normalized.includes("grocery") || normalized.includes("milk") || normalized.includes("food") || normalized.includes("market") || normalized.includes("prep")) {
      return {
        category: "groceries",
        store_type: "supermarket",
        label: "Grocery Supplies"
      };
    }
    if (normalized.includes("phone") || normalized.includes("charger") || normalized.includes("cable") || normalized.includes("electronics") || normalized.includes("computer")) {
      return {
        category: "electronics",
        store_type: "electronics store",
        label: "Electronics Hub"
      };
    }
    if (normalized.includes("matcha") || normalized.includes("coffee") || normalized.includes("snack") || normalized.includes("cafe") || normalized.includes("eat")) {
      return {
        category: "food",
        store_type: "cafe",
        label: "Cafe Treat"
      };
    }
    if (normalized.includes("cloth") || normalized.includes("dress") || normalized.includes("jeans") || normalized.includes("shirt") || normalized.includes("boutique") || normalized.includes("jacket") || normalized.includes("wear") || normalized.includes("fashion") || normalized.includes("apparel")) {
      return {
        category: "other",
        store_type: "clothing store",
        label: "Fashion Stop"
      };
    }
    if (normalized.includes("book") || normalized.includes("novel") || normalized.includes("read") || normalized.includes("library")) {
      return {
        category: "other",
        store_type: "book store",
        label: "Book Stop"
      };
    }
    if (normalized.includes("pet") || normalized.includes("dog") || normalized.includes("cat") || normalized.includes("vet")) {
      return {
        category: "other",
        store_type: "pet store",
        label: "Pet Stop"
      };
    }
    return {
      category: "other",
      store_type: "convenience store",
      label: "General Stop"
    };
  }

  // Vite middleware setup to handle routing and assets
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
