import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Set a timeout helper for fetching external resources
const fetchWithTimeout = async (url: string, options = {}, timeoutMs = 4000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
        "Sec-Ch-Ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
        "Sec-Ch-Ua-Mobile": "?0",
        "Sec-Ch-Ua-Platform": '"macOS"',
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-User": "?1",
        "Upgrade-Insecure-Requests": "1",
        ...((options as any).headers || {}),
      },
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url, apiKey: clientApiKey, htmlContent } = body;

    // Determine the API Key to use (client-provided or server environment variable)
    const apiKey = clientApiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API Key is missing. Please provide it in the settings panel." },
        { status: 400 }
      );
    }

    let htmlText = "";
    let targetUrl: URL | null = null;

    if (htmlContent) {
      htmlText = htmlContent;
      if (url) {
        try {
          targetUrl = new URL(url.startsWith("http") ? url : `https://${url}`);
        } catch (_) {}
      }
    } else {
      if (!url) {
        return NextResponse.json({ error: "URL or HTML content is required" }, { status: 400 });
      }

      try {
        targetUrl = new URL(url.startsWith("http") ? url : `https://${url}`);
      } catch (e) {
        return NextResponse.json({ error: "Invalid URL format" }, { status: 400 });
      }

      // Step 1: Fetch HTML content
      try {
        const pageRes = await fetchWithTimeout(targetUrl.toString(), {}, 7000);
        if (!pageRes.ok) {
          return NextResponse.json(
            { 
              error: `Failed to fetch website (HTTP ${pageRes.status}). This site may be protected by Cloudflare or bot prevention. Try copying the page HTML using 'View Source' and pasting it in the Paste HTML tab!`,
              isBotBlocked: true 
            },
            { status: 400 }
          );
        }
        htmlText = await pageRes.text();
      } catch (err: any) {
        console.error("Fetch HTML Error:", err);
        return NextResponse.json(
          { 
            error: `Could not connect to ${targetUrl.toString()} (${err.message}). This site may be blocking crawlers. Try copying the page HTML using 'View Source' and pasting it in the Paste HTML tab!`,
            isBotBlocked: true
          },
          { status: 400 }
        );
      }
    }

    // Step 2: Parse HTML using Cheerio
    const $ = cheerio.load(htmlText);

    // Extract basic page metadata
    const pageTitle = $("title").first().text().trim();
    const pageMetaDesc = $('meta[name="description"]').attr("content") || "";
    const openGraphTitle = $('meta[property="og:title"]').attr("content") || "";
    const openGraphDesc = $('meta[property="og:description"]').attr("content") || "";

    // Step 3: Scrape styles (inline <style> and external stylesheets)
    let inlineStyles = "";
    $("style").each((_, el) => {
      inlineStyles += $(el).text() + "\n";
    });

    // Gather external stylesheets links
    const stylesheetUrls: string[] = [];
    $('link[rel="stylesheet"]').each((_, el) => {
      const href = $(el).attr("href");
      if (href) {
        try {
          const absoluteUrl = targetUrl 
            ? new URL(href, targetUrl.toString()).toString()
            : (href.startsWith("http") ? href : null);
          if (absoluteUrl) {
            stylesheetUrls.push(absoluteUrl);
          }
        } catch (_) {
          // Ignore malformed hrefs
        }
      }
    });

    // Fetch external stylesheets concurrently (limit to top 4 stylesheets, max 3 seconds each)
    const externalStylesheetsToFetch = stylesheetUrls.slice(0, 4);
    const externalStyles: string[] = [];

    await Promise.all(
      externalStylesheetsToFetch.map(async (cssUrl) => {
        try {
          const cssRes = await fetchWithTimeout(cssUrl, {}, 3000);
          if (cssRes.ok) {
            const text = await cssRes.text();
            // Restrict size to prevent prompt bloating
            externalStyles.push(text.slice(0, 30000));
          }
        } catch (e) {
          console.warn(`Could not load stylesheet: ${cssUrl}`, e);
        }
      })
    );

    const fullCSS = (inlineStyles + "\n" + externalStyles.join("\n")).trim();

    // Step 4: Parse CSS programmatically to feed heuristics to LLM
    // Match CSS Variables: --name: value;
    const cssVarRegex = /(--[\w-]+)\s*:\s*([^;}]+)/g;
    const cssVariables: Record<string, string> = {};
    let varMatch;
    while ((varMatch = cssVarRegex.exec(fullCSS)) !== null) {
      if (cssVariables[varMatch[1]] === undefined && varMatch[2].length < 150) {
        cssVariables[varMatch[1]] = varMatch[2].trim();
      }
    }

    // Match Hex, RGB, and HSL colors
    const hexColorRegex = /#([a-fA-F0-9]{3,4}|[a-fA-F0-9]{6}|[a-fA-F0-9]{8})\b/g;
    const rgbColorRegex = /rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/gi;
    const hslColorRegex = /hsla?\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*(?:,\s*[\d.]+\s*)?\)/gi;

    const colorsCount: Record<string, number> = {};
    const registerColor = (color: string) => {
      const lower = color.toLowerCase().trim();
      // Skip transparent or very short garbage
      if (lower === "#fff" || lower === "#ffffff" || lower === "#000" || lower === "#000000" || lower.includes("transparent")) {
        return;
      }
      colorsCount[lower] = (colorsCount[lower] || 0) + 1;
    };

    let colorMatch;
    while ((colorMatch = hexColorRegex.exec(fullCSS)) !== null) {
      registerColor(colorMatch[0]);
    }
    while ((colorMatch = rgbColorRegex.exec(fullCSS)) !== null) {
      registerColor(colorMatch[0]);
    }
    while ((colorMatch = hslColorRegex.exec(fullCSS)) !== null) {
      registerColor(colorMatch[0]);
    }

    // Sort and get dominant colors
    const sortedColors = Object.entries(colorsCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([color]) => color);

    // Match Font Families
    const fontRegex = /font-family\s*:\s*([^;}]+)/gi;
    const fontsCount: Record<string, number> = {};
    let fontMatch;
    while ((fontMatch = fontRegex.exec(fullCSS)) !== null) {
      const fontVal = fontMatch[1]
        .split(",")[0]
        .replace(/['"]/g, "")
        .trim();
      if (fontVal && fontVal.length < 50 && !["inherit", "initial", "unset", "sans-serif", "serif", "monospace"].includes(fontVal.toLowerCase())) {
        fontsCount[fontVal] = (fontsCount[fontVal] || 0) + 1;
      }
    }

    const sortedFonts = Object.entries(fontsCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([font]) => font);

    // Truncate raw HTML to show structure
    // We remove scripts, svgs, pictures to save context length
    const bodyCopy = cheerio.load(htmlText);
    bodyCopy("script, style, svg, noscript, iframe, link, meta, path, img").remove();
    // Get text/structure outline (up to 15,000 chars)
    const structureOutline = bodyCopy("body").html()?.slice(0, 12000) || "";

    // Prepare payload for Gemini API
    const scrapedPayload = {
      domain: targetUrl ? targetUrl.hostname : "manual-paste.com",
      title: pageTitle || openGraphTitle,
      description: pageMetaDesc || openGraphDesc,
      stylesheetsCount: stylesheetUrls.length,
      extractedCssVariables: cssVariables,
      detectedDominantColors: sortedColors,
      detectedFonts: sortedFonts,
      cssSample: fullCSS.slice(0, 15000), // pass a chunk of the styles
      structureOutline: structureOutline,
    };

    // Step 5: Call Gemini API to perform synthesis
    const genAI = new GoogleGenerativeAI(apiKey);
    const candidateModels = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
    let result: any = null;
    let lastError: any = null;

    const systemPrompt = `You are an expert frontend design analyst. You have been provided with scraped metadata, CSS variables, dominant color styles, font families, and HTML structural outline of a target website.

Your task is to analyze this design system and generate:
1. A complete, professional Design Specification in Markdown format (following the requested design specification template).
2. A structured JSON representation of the visual theme tokens, allowing the client to render matching UI preview elements.

Format your response EXACTLY as a JSON object with two keys:
- "markdown": A string containing the markdown design specification.
- "tokens": A JSON object containing the visual design tokens as detailed below.

### MARKDOWN SPECIFICATION FORMAT
The Markdown specification must contain:
1. At the very top, an "AI Instructions" section with 3–5 imperative rules an AI must follow to stay true to this design system.
2. COLOR PALETTE: Primary, secondary, accent colors, background colors (page, card, section), text colors, border colors, status colors.
3. TYPOGRAPHY: Font families (heading, body, mono), font size scale (h1-h6, body, small, caption), font weights, line heights, letter spacing.
4. SPACING SYSTEM: Base unit, common padding/margin values.
5. SHAPES & EFFECTS: Border radius values, box shadows, border styles.
6. COMPONENTS: Primary button, secondary/ghost button, card/container, input field, navbar.
7. LAYOUT: Max content width, grid system, section paddings.
8. DESIGN PERSONALITY: Overall aesthetic, motifs, color scheme.

Be highly precise! Use exact hex codes, pixel sizes, line heights, and padding details extracted or inferred from the CSS.

### JSON TOKENS STRUCTURE
Your JSON "tokens" output MUST match this exact schema structure:
{
  "colors": {
    "primary": "HEX_OR_RGB_COLOR",
    "secondary": "HEX_OR_RGB_COLOR",
    "accent": "HEX_OR_RGB_COLOR",
    "backgroundPage": "HEX_OR_RGB_COLOR",
    "backgroundCard": "HEX_OR_RGB_COLOR",
    "textHeading": "HEX_OR_RGB_COLOR",
    "textBody": "HEX_OR_RGB_COLOR",
    "textMuted": "HEX_OR_RGB_COLOR",
    "textLink": "HEX_OR_RGB_COLOR",
    "border": "HEX_OR_RGB_COLOR"
  },
  "typography": {
    "headingFont": "FONT_FAMILY_STRING",
    "bodyFont": "FONT_FAMILY_STRING",
    "scale": {
      "h1": { "fontSize": "PX_REM_VAL", "lineHeight": "VAL", "fontWeight": "VAL" },
      "h2": { "fontSize": "PX_REM_VAL", "lineHeight": "VAL", "fontWeight": "VAL" },
      "h3": { "fontSize": "PX_REM_VAL", "lineHeight": "VAL", "fontWeight": "VAL" },
      "body": { "fontSize": "PX_REM_VAL", "lineHeight": "VAL", "fontWeight": "VAL" },
      "small": { "fontSize": "PX_REM_VAL", "lineHeight": "VAL", "fontWeight": "VAL" }
    }
  },
  "spacing": {
    "baseUnit": "PX_VAL",
    "scale": ["PX_OR_REM_VAL", "PX_OR_REM_VAL", "PX_OR_REM_VAL"]
  },
  "shapes": {
    "borderRadiusButton": "PX_VAL",
    "borderRadiusCard": "PX_VAL",
    "borderRadiusInput": "PX_VAL",
    "boxShadowCard": "CSS_BOX_SHADOW_STRING",
    "borderStyle": "CSS_BORDER_STRING"
  },
  "components": {
    "primaryButton": {
      "backgroundColor": "HEX_OR_RGB_COLOR",
      "color": "HEX_OR_RGB_COLOR",
      "borderRadius": "PX_VAL",
      "padding": "CSS_PADDING_VAL",
      "fontWeight": "VAL"
    },
    "ghostButton": {
      "backgroundColor": "HEX_OR_RGB_COLOR",
      "color": "HEX_OR_RGB_COLOR",
      "borderRadius": "PX_VAL",
      "padding": "CSS_PADDING_VAL",
      "border": "CSS_BORDER_VAL"
    }
  },
  "layout": {
    "maxContentWidth": "PX_VAL",
    "gridSystem": "STRING_DESCRIBING_GRID"
  },
  "personality": {
    "aesthetic": "STRING_DESC",
    "motifs": "STRING_DESC",
    "colorScheme": "dark | light | both"
  }
}

Do NOT wrap the JSON inside markdown code blocks in your final output (e.g. do not output \`\`\`json ... \`\`\`). Simply return the raw JSON object string.`;

    const userPrompt = `Analyze the design system of the website: ${targetUrl ? targetUrl.toString() : "Manually Pasted HTML Document"}.
Below is the extracted web page information:
${JSON.stringify(scrapedPayload, null, 2)}`;

    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: systemPrompt + "\n\n" + userPrompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
          },
        });
        if (result) break;
      } catch (err: any) {
        lastError = err;
        console.warn(`Model ${modelName} failed or unavailable, trying next candidate...`, err?.message || err);
      }
    }

    if (!result) {
      throw lastError || new Error("Failed to generate content from Gemini API.");
    }

    const rawResponseText = result.response.text();
    let cleanJsonText = rawResponseText.trim();

    // Remove markdown code fences if present
    if (cleanJsonText.startsWith("```")) {
      cleanJsonText = cleanJsonText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    } else {
      const firstBrace = cleanJsonText.indexOf("{");
      const lastBrace = cleanJsonText.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleanJsonText = cleanJsonText.slice(firstBrace, lastBrace + 1);
      }
    }

    try {
      const parsedData = JSON.parse(cleanJsonText);
      return NextResponse.json(parsedData);
    } catch (parseError) {
      console.error("Gemini output was not valid JSON:", rawResponseText, parseError);
      return NextResponse.json(
        {
          error: "Failed to parse design specifications from Gemini response.",
          rawResponse: rawResponseText,
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("API Analyze Error:", error);
    return NextResponse.json(
      { error: `Internal Server Error: ${error.message || error}` },
      { status: 500 }
    );
  }
}
