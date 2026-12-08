# BONES INC. — AGENTS.md

## Project Identity

**Brand:** BONES INC.  
**Experience:** ANATOMY VOODOO  
**Tagline:** *Jab it!*

This repository is a focused skeletal-anatomy learning site for GitHub Pages.

The site is intentionally narrow:
- bones
- skeletal regions
- selected bony landmarks required by coursework / x-ray anatomy study
- interactive "jab" identification gameplay

It is **not** a general radiography or medical-learning platform.

---

## Canonical Project Docs

All project governance except this file lives in `docs/`.

Read these before making significant changes:

- `docs/PROJECT.md`
- `docs/ART_DIRECTION.md`
- `docs/SKELETON_ART_SPEC.md`
- `docs/PIN_ART_SPEC.md`
- `docs/ANATOMY_CONTENT.md`
- `docs/QA_CHECKLIST.md`
- `docs/DR_DD.md`

Canonical Dr. DD artwork:
- `docs/dr-dd.webp`

If implementation and documentation disagree, follow the source-of-truth order below.

---

## Non-Negotiable Scope Rules

Do not add:
- positioning instruction
- image critique
- exposure technique
- pathology
- medical diagnosis
- patient-care content
- general terminology lessons
- soft-tissue anatomy
- muscles, nerves, vessels, organs, or unrelated anatomy
- generic educational-platform features that dilute the core experience

If a feature does not directly help identify a bone, skeletal region, or required bony landmark, it is outside scope unless the user explicitly changes this rule.

Guiding phrase:

> **Just dem bonez.**

---

## Product Goal

The user should be able to:
1. View Dr. DD / full skeleton.
2. Select a skeletal region.
3. Open a dedicated regional anatomy page.
4. Study only the bones and landmarks currently required by coursework.
5. Enter quiz mode.
6. "Jab" the requested target.
7. Receive extremely concise feedback.
8. Repeat until memorized.

---

## Core Interaction

Preferred answer pattern:

**GREATER TROCHANTER**  
Femur · Proximal lateral prominence

Keep answer copy short.

Default structure:
- line 1: landmark or bone name
- line 2: parent bone + concise location/type descriptor

Avoid paragraphs, trivia, clinical explanations, and attachment/function details unless explicitly requested.

---

## Architecture Principles

- Static site first.
- Must deploy cleanly to GitHub Pages.
- No backend required.
- Prefer HTML, CSS, SVG, and vanilla JavaScript unless explicitly changed.
- No build system unless it materially improves maintainability.
- No dependency should be added casually.
- Keep anatomy data separate from presentation logic.
- Keep interaction targets separate from visible art.
- Favor progressive enhancement and graceful failure.
- Mobile and desktop must both work.
- Use GitHub Pages-safe relative paths.

---

## Artwork Rules

Dr. DD is the canonical homepage/full-skeleton character.

His stylization may be exaggerated, including a larger skull, as long as:
- major skeletal regions remain recognizable
- regional navigation remains usable
- detailed study views preserve the anatomical structures required for learning

Regional anatomy images are the precision layer.

Do not redraw Dr. DD casually. New artwork should be created only when needed for a regional study view or when the user explicitly requests it.

Pins must follow `docs/PIN_ART_SPEC.md`.

---

## Anatomy Data Rules

Use stable IDs.

Example:

```js
{
  id: "greater-trochanter",
  name: "GREATER TROCHANTER",
  bone: "Femur",
  descriptor: "Proximal lateral prominence",
  region: "lower-extremity",
  view: "anterior"
}
```

Rules:
- Never invent anatomy labels.
- Preserve standard anatomical terminology.
- Descriptors must be concise and accurate.
- Add only anatomy needed for current coursework unless requested otherwise.
- Prefer verified academic/open educational references.
- Record source provenance when new anatomy is added.

---

## UX Rules

Preferred loop:

**Prompt → Jab → Feedback → Next**

Avoid:
- modal overload
- long onboarding
- unnecessary settings
- sprawling menus
- feature creep
- verbose educational copy

---

## Accessibility

- Keyboard-accessible controls where practical.
- Clear focus states.
- Sufficient contrast.
- Touch targets suitable for mobile.
- Do not rely on color alone for correct/incorrect states.
- Respect reduced-motion preferences.

---

## Code Quality

Before finishing:
1. Check affected files.
2. Check navigation.
3. Check desktop layout.
4. Check mobile layout.
5. Check quiz flow.
6. Check anatomy target IDs.
7. Check GitHub Pages path behavior.
8. Check browser console for errors.

---

## Source of Truth Priority

1. User's newest explicit instruction
2. Current repository state
3. This `AGENTS.md`
4. Files in `docs/`
5. Prior assumptions

---

## Current Locked Brand

**BONES INC.**  
**ANATOMY VOODOO**  
*Jab it!*

Do not rename without explicit user instruction.
