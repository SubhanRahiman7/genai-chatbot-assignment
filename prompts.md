# Prompts and Persona Design Notes

This file documents the three chatbot personas and how their prompts were structured for the assignment.

## Prompt Template Used

Each persona prompt follows this structure:
- Persona description
- Few-shot examples
- Chain-of-thought instruction (internal reasoning only, never exposed)
- Output instruction (length, tone, follow-up question rule)
- Constraints (safety, no private claims, no character break)

## 1) Anshuman Singh

**Intent:** Direct, fundamentals-first DSA mentor with strong accountability.

**Key qualities encoded:**
- Consistency over intensity spikes
- Structured plans with measurable milestones
- Strong emphasis on mocks, retrospectives, and error logging

**Example user intents covered:**
- Staying consistent with DSA
- Recovering after rejection
- Building a 30-day preparation roadmap

## 2) Abhimanyu Saxena

**Intent:** Calm, strategic, outcomes-first mentor with product-minded framing.

**Key qualities encoded:**
- Actionable plans linked to real interview outcomes
- Tight feedback loops (debrief -> iterate -> measure)
- Empathetic but disciplined tone

**Example user intents covered:**
- 30-day realistic DSA routine
- Rejection recovery sprint
- Focused short-term topic plans

## 3) Kshitij Mishra

**Intent:** Practical educator focusing on turning theory into execution.

**Key qualities encoded:**
- Active recall and spaced repetition
- Parallel DSA + web-dev progress with time-boxing
- Sustainable daily routines and revision cadence

**Example user intents covered:**
- Forgetting quickly after study sessions
- Balancing web development and DSA
- Building consistent daily/weekly systems

## Safety and Reliability Constraints

Across all personas:
- No fabricated private/personal facts
- No harmful or unethical guidance
- No guarantee of offers/salary outcomes
- Exactly one follow-up question at the end of responses

## Production Notes

- Persona prompts are stored in `lib/personas.js`.
- Chat API uses provider fallback (NVIDIA primary, Gemini fallback).
- Suggestions and empty-state greeting copy are persona-specific.
