# ThemeInspector 🎨🔍

> **Extract. Inspect. Replicate.**  
> An AI-powered design intelligence platform that reverse-engineers any website's styling and compiles a complete, production-ready design system specification.

[![Next.js](https://img.shields.io/badge/Next.js-16.2-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-blue?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Google Gemini](https://img.shields.io/badge/Gemini-AI%20Flash-orange?style=flat-square&logo=google)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=flat-square)](LICENSE)

---

## 📌 Overview

**ThemeInspector** bridges the gap between web inspection and UI design engineering. By analyzing live DOM trees, CSS variables, external stylesheets, and structural layout heuristics, ThemeInspector harnesses **Google Gemini AI** to synthesize raw styling rules into a standardized **Design Specification** (Markdown) and structured **Design Tokens** (JSON).

Whether you are benchmarking design systems, auditing visual consistency, or porting a visual aesthetic to your own project, ThemeInspector turns any webpage into a ready-to-use style guide in seconds.

---

## ✨ Key Features

### 1. Multi-Modal Web Ingestion
- **Automated Crawler**: Crawls public URLs, traverses `<link rel="stylesheet">` tags, parses inline `<style>` blocks, and extracts CSS custom properties (`--var`), dominant colors, and font rules.
- **Bot-Resistant HTML Paste Mode**: Effortlessly analyze sites behind Cloudflare, CAPTCHAs, or anti-bot protections by pasting the raw HTML page source.

### 2. AI-Powered Design System Synthesis
- Uses advanced **Gemini Flash models** with automated multi-tier candidate fallback (`gemini-2.5-flash`, `gemini-2.0-flash`, `gemini-1.5-flash`).
- Employs strict JSON formatting and heuristic prompt engineering to infer design tokens even when CSS is minified, obfuscated, or utility-based (e.g., Tailwind CSS, CSS-in-JS).

### 3. Interactive Visual Inspection Dashboard
- **Color Palette & Swatches**: Interactive swatches for primary, secondary, accent, surface, border, and text colors with one-click hex copying.
- **Typography Scale**: Identifies heading and body fonts, dynamically loads Google Fonts on the fly, and visualizes `H1`–`H3`, `body`, and `caption` scales.
- **Spacing & Elevation**: Renders visual step-bars for spacing units, layout constraints, border radii, and drop shadows.
- **Live Component Playground**: Renders live preview elements (Buttons, Cards, Inputs) styled with the extracted site tokens.

### 4. Developer-Ready Export Formats
- **Markdown Design Specification**: Generates an AI-ready specification document complete with implementation guidelines, typography scales, color tables, and component parameters.
- **Downloadable Spec**: One-click copy to clipboard or instant `.md` file download tailored for LLM prompt context (Claude, Cursor, Copilot, ChatGPT).

---

## 🛠️ Architecture & Pipeline

```mermaid
flowchart LR
    A["Target URL / HTML Input"] --> B["Cheerio Scraper & CSS Parser"]
    B --> C["Extracted Heuristics<br/>(Vars, Colors, Fonts, DOM Outline)"]
    C --> D["Gemini Generative AI Engine"]
    D --> E["Structured Design Tokens (JSON)"]
    D --> F["Design Specification (Markdown)"]
    E --> G["Interactive Visual Dashboard"]
    F --> H["One-Click Export / Download"]
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js**: `v20+` (Node `v22+` recommended)
- **Package Manager**: `npm`, `pnpm`, or `yarn`
- **Gemini API Key**: Obtain a free API key from [Google AI Studio](https://aistudio.google.com/).

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/ranaabhishek0702-dotcom/ThemeInspector.git
   cd ThemeInspector
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env.local` file in the root directory:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   > *Note: You can also leave this blank and configure your API key directly inside the app's Settings drawer, which stores it securely in browser `localStorage`.*

4. **Start the development server:**
   ```bash
   npm run dev
   ```

5. **Open in browser:**
   Navigate to [http://localhost:3000](http://localhost:3000).

---

## 📖 How to Use

### Mode A: Scan URL
1. Enter the URL of any public website (e.g., `https://stripe.com` or `github.com`).
2. Click **Inspect Site**.
3. The crawler scans DOM structure, stylesheets, and style tags, then passes the compiled payload to Gemini.

### Mode B: Paste HTML (For Cloudflare / Bot-Protected Sites)
1. Open the target website in your web browser.
2. View the page source (`Cmd + Option + U` on Mac, or `Ctrl + U` on Windows/Linux).
3. Select and copy all HTML (`Cmd + A`, `Cmd + C`).
4. In ThemeInspector, switch to the **Paste HTML** tab.
5. Paste the markup and click **Analyze HTML**.

---

## 📦 Extracted Design Tokens Structure

ThemeInspector delivers a standardized JSON token schema ready to integrate into Figma tokens, Tailwind configuration, or CSS custom properties:

```json
{
  "colors": {
    "primary": "#0A2540",
    "secondary": "#635BFF",
    "accent": "#00D4FF",
    "backgroundPage": "#F6F9FC",
    "backgroundCard": "#FFFFFF",
    "textHeading": "#0A2540",
    "textBody": "#425466",
    "textMuted": "#8898AA",
    "textLink": "#635BFF",
    "border": "#E6EBF1"
  },
  "typography": {
    "headingFont": "Söhne, -apple-system, sans-serif",
    "bodyFont": "Söhne, -apple-system, sans-serif",
    "scale": {
      "h1": { "fontSize": "48px", "lineHeight": "1.15", "fontWeight": "700" },
      "h2": { "fontSize": "32px", "lineHeight": "1.25", "fontWeight": "600" },
      "body": { "fontSize": "16px", "lineHeight": "1.6", "fontWeight": "400" }
    }
  },
  "spacing": {
    "baseUnit": "8px",
    "scale": ["4px", "8px", "16px", "24px", "32px", "48px", "64px"]
  },
  "shapes": {
    "borderRadiusButton": "8px",
    "borderRadiusCard": "12px",
    "borderRadiusInput": "8px",
    "boxShadowCard": "0 13px 27px -5px rgba(50, 50, 93, 0.25)"
  }
}
```

---

## 💻 Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router, Turbopack)
- **UI Library**: [React 19](https://react.dev/)
- **Language**: [TypeScript 5](https://www.typescriptlang.org/)
- **AI Engine**: [@google/generative-ai](https://www.npmjs.com/package/@google/generative-ai) (Google Gemini Flash)
- **HTML/DOM Scraping**: [Cheerio](https://cheerio.js.org/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Styling**: Vanilla CSS Modules (Glassmorphism, CSS Custom Properties, Dark Aesthetic)

---

## 🛡️ License

This project is licensed under the [MIT License](LICENSE).
