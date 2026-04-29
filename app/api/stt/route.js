export async function POST(request) {
  try {
    const apiKey = process.env.DEEPGRAM_API_KEY;
    if (!apiKey) {
      return Response.json(
        { error: "Server is missing DEEPGRAM_API_KEY. Add it to .env.local and restart." },
        { status: 500 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    // Next.js/FETCH formData returns File/Blob-like objects. We avoid strict instanceof checks.
    if (!file || typeof file.size !== "number" || typeof file.arrayBuffer !== "function") {
      return Response.json({ error: "Audio file missing." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();

    // Deepgram's transcription endpoint accepts raw audio bytes in the request body.
    // Tuned for lower latency: disable punctuation/extra formatting and language detection.
    const url =
      "https://api.deepgram.com/v1/listen?model=nova-2&language=en&detect_language=false&punctuate=false";

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": file.type || "audio/webm",
      },
      body: arrayBuffer,
    });

    const data = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      return Response.json(
        { error: data?.error?.message || data?.message || "Deepgram transcription failed." },
        { status: resp.status },
      );
    }

    const transcript =
      data?.results?.channels?.[0]?.alternatives?.[0]?.transcript || "";

    return Response.json({ transcript });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Speech-to-text failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}

