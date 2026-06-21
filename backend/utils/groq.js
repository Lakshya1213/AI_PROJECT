import { PDFParse } from "pdf-parse";

// Call Groq API with system/user prompt
export const callGroq = async (systemPrompt, userPrompt) => {
  const url = "https://api.groq.com/openai/v1/chat/completions";
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.2,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Groq API error:", data);
    const details = data.error?.message || "Unknown error";
    const err = new Error(`Groq API error (status ${response.status}): ${details}`);
    err.status = response.status;
    throw err;
  }

  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("No response returned from Groq.");
  }

  return text;
};

// Call Groq API with retries for rate limiting
export const callGroqWithRetry = async (systemPrompt, userPrompt, retries = 5, delay = 3000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await callGroq(systemPrompt, userPrompt);
    } catch (err) {
      const errMsg = String(err.message || "").toLowerCase();
      const isRateLimit = err.status === 429 || errMsg.includes("limit") || errMsg.includes("rate") || errMsg.includes("429") || errMsg.includes("too large");
      if (isRateLimit && attempt < retries) {
        console.warn(`Groq rate limit hit. Retrying attempt ${attempt}/${retries} in ${delay * attempt}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay * attempt));
        continue;
      }
      throw err;
    }
  }
};

// Extracts text from base64 PDF
export const extractTextFromPdf = async (pdfBase64) => {
  if (!pdfBase64) return "";
  const pdfBuffer = Buffer.from(pdfBase64, "base64");
  const parser = new PDFParse({ data: pdfBuffer });
  try {
    const result = await parser.getText();
    return result.text || "";
  } finally {
    await parser.destroy().catch(() => {});
  }
};

// Clean helper to parse JSON outputs wrapped in markdown fences
export const parseJsonResponse = (text) => {
  const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  return JSON.parse(cleaned);
};
