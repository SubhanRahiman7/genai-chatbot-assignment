# Reflection

This assignment was a useful exercise in combining prompt engineering with practical product integration. The initial challenge was not just writing persona prompts, but making sure each persona felt distinct in real usage while still staying safe, concise, and useful. I found that adding clear structure to each prompt (description, few-shots, output rules, constraints) made behavior more reliable than relying on “style-only” instructions.

One major learning was that UI and prompt design are tightly connected. For example, persona-specific suggestion chips and empty-state greetings directly influence the kind of first message users send, which then impacts model output quality. The chat experience became noticeably better once persona identity was reflected consistently in multiple places: selector, greeting, assistant label, and avatar.

Another key learning was about system reliability. During testing, API rate limits and quota exhaustion caused failures that looked like generic client errors. Improving the backend flow with provider fallback, in-flight deduplication, and short-lived caching helped reduce repeated calls and made behavior more production-friendly. Better frontend error propagation also made debugging much easier because users now see meaningful API errors instead of opaque HTTP status messages.

Speech-to-text integration was also educational. Browser-native speech recognition was inconsistent, so moving to a backend STT provider and tuning payload/latency parameters was a practical trade-off for reliability. This reinforced the importance of graceful degradation and clear user feedback for non-deterministic features.

If I had more time, I would add usage analytics for prompt quality (for example, measuring response relevance and follow-up quality by persona), plus automated tests for chat route fallback scenarios. I would also create a compact “production prompt” variant to lower token usage further without losing persona fidelity.

Overall, this project improved my understanding of prompt architecture, persona consistency, and real-world operational concerns when building LLM-powered products.
