"use client";

import { useState, useEffect, useRef } from "react";
import {
  Settings,
  Search,
  Sparkles,
  Copy,
  Download,
  Check,
  AlertCircle,
  Type,
  Palette,
  LayoutTemplate,
  Compass,
  Box,
  Ruler,
  Globe,
  RefreshCw,
  ExternalLink,
  Code,
} from "lucide-react";
import styles from "./page.module.css";

// Interface for extracted design tokens
interface DesignTokens {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    backgroundPage: string;
    backgroundCard: string;
    textHeading: string;
    textBody: string;
    textMuted: string;
    textLink: string;
    border: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    scale: {
      h1: { fontSize: string; lineHeight: string; fontWeight: string };
      h2: { fontSize: string; lineHeight: string; fontWeight: string };
      h3: { fontSize: string; lineHeight: string; fontWeight: string };
      body: { fontSize: string; lineHeight: string; fontWeight: string };
      small: { fontSize: string; lineHeight: string; fontWeight: string };
    };
  };
  spacing: {
    baseUnit: string;
    scale: string[];
  };
  shapes: {
    borderRadiusButton: string;
    borderRadiusCard: string;
    borderRadiusInput: string;
    boxShadowCard: string;
    borderStyle: string;
  };
  components: {
    primaryButton: {
      backgroundColor: string;
      color: string;
      borderRadius: string;
      padding: string;
      fontWeight: string;
    };
    ghostButton: {
      backgroundColor: string;
      color: string;
      borderRadius: string;
      padding: string;
      border: string;
    };
  };
  layout: {
    maxContentWidth: string;
    gridSystem: string;
  };
  personality: {
    aesthetic: string;
    motifs: string;
    colorScheme: "dark" | "light" | "both" | string;
  };
}

interface ScanResult {
  markdown: string;
  tokens: DesignTokens;
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [activeTab, setActiveTab] = useState<"url" | "paste">("url");
  const [htmlContent, setHtmlContent] = useState("");
  const [isBotBlocked, setIsBotBlocked] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Scanning progress checkpoints
  const [scanStep, setScanStep] = useState(0);
  const [result, setResult] = useState<ScanResult | null>(null);
  
  // Clipboard indicators
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  // Load API Key from localStorage on mount
  useEffect(() => {
    const savedKey = localStorage.getItem("theme_inspector_gemini_key");
    if (savedKey) {
      setApiKey(savedKey);
    }
  }, []);

  // Save API Key to localStorage
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("theme_inspector_gemini_key", apiKey);
    setIsSettingsOpen(false);
  };

  // Helper to dynamically load external Google Fonts
  const loadExternalFonts = (tokens: DesignTokens) => {
    if (!tokens || typeof window === "undefined") return;
    const fontsToLoad: string[] = [];
    
    if (tokens.typography?.headingFont) {
      const font = tokens.typography.headingFont.split(",")[0].replace(/['"]/g, "").trim();
      if (!["inherit", "sans-serif", "serif", "monospace", "system-ui"].includes(font.toLowerCase())) {
        fontsToLoad.push(font);
      }
    }
    
    if (tokens.typography?.bodyFont) {
      const font = tokens.typography.bodyFont.split(",")[0].replace(/['"]/g, "").trim();
      if (!["inherit", "sans-serif", "serif", "monospace", "system-ui"].includes(font.toLowerCase())) {
        if (!fontsToLoad.includes(font)) fontsToLoad.push(font);
      }
    }

    if (fontsToLoad.length > 0) {
      const fontQuery = fontsToLoad.map((f) => f.replace(/\s+/g, "+")).join("&family=");
      const linkId = "dynamic-fonts-link";
      let link = document.getElementById(linkId) as HTMLLinkElement;
      if (!link) {
        link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        document.head.appendChild(link);
      }
      link.href = `https://fonts.googleapis.com/css2?family=${fontQuery}:wght@400;500;600;700&display=swap`;
    }
  };

  // Trigger loading font files when results arrive
  useEffect(() => {
    if (result?.tokens) {
      loadExternalFonts(result.tokens);
    }
  }, [result]);

  // Handle URL scanning process
  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === "url" && !url.trim()) return;
    if (activeTab === "paste" && !htmlContent.trim()) return;

    setIsLoading(true);
    setError(null);
    setIsBotBlocked(false);
    setResult(null);
    setScanStep(0);

    // Simulate scanning checkpoint HUD animation
    const interval = setInterval(() => {
      setScanStep((prev) => {
        if (prev < 3) return prev + 1;
        clearInterval(interval);
        return prev;
      });
    }, 1500);

    try {
      const payload =
        activeTab === "paste"
          ? { url: url.trim(), apiKey: apiKey.trim(), htmlContent: htmlContent.trim() }
          : { url: url.trim(), apiKey: apiKey.trim() };

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      
      clearInterval(interval);

      if (!response.ok) {
        if (data.isBotBlocked) {
          setIsBotBlocked(true);
        }
        throw new Error(data.error || "An unexpected error occurred.");
      }

      setScanStep(4); // Advance to completion step
      
      // Short delay for satisfying completion visual feedback
      setTimeout(() => {
        setResult(data);
        setIsLoading(false);
      }, 800);
    } catch (err: any) {
      clearInterval(interval);
      setError(err.message || "Failed to scan website.");
      setIsLoading(false);
    }
  };

  // Helper for copying individual design tokens
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // Copy whole Markdown spec
  const copyMarkdown = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.markdown);
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  // Download Markdown spec file
  const downloadMarkdown = () => {
    if (!result) return;
    const blob = new Blob([result.markdown], { type: "text/markdown" });
    const urlObj = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = urlObj;
    
    // Create sensible file name e.g. "theme-spec-example-com.md"
    let domainName = "design-spec";
    try {
      domainName = new URL(url.startsWith("http") ? url : `https://${url}`).hostname;
    } catch (_) {}
    
    a.download = `${domainName}-design-spec.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(urlObj);
  };

  // Checkpoint descriptions for scanning HUD
  const scanCheckpoints = [
    "Crawling website structure & checking headers...",
    "Reaching external style links & extracting stylesheets...",
    "Filtering layout properties & color codes...",
    "Synthesizing theme models with Gemini AI analyst...",
    "Finalizing design specification file...",
  ];

  return (
    <div className={styles.wrapper}>
      {/* Navbar Header */}
      <header className={styles.header}>
        <div className={styles.logoContainer}>
          <div className={styles.logoGraphic}>
            <svg width="50" height="50" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <clipPath id="lens-clip">
                  <circle cx="55" cy="55" r="41" />
                </clipPath>
                <linearGradient id="scan-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0"/>
                  <stop offset="50%" stopColor="#06b6d4" stopOpacity="0.85"/>
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity="0"/>
                </linearGradient>
              </defs>
              
              {/* Clipped Swatches Grid */}
              <g clipPath="url(#lens-clip)">
                {/* Row 1 */}
                <rect className={`${styles.logoTile} ${styles.tile1}`} x="16" y="16" width="16" height="16" rx="3" fill="#6366f1" />
                <rect className={`${styles.logoTile} ${styles.tile2}`} x="36" y="16" width="16" height="16" rx="3" fill="#ff7e5f" />
                <rect className={`${styles.logoTile} ${styles.tile3}`} x="56" y="16" width="16" height="16" rx="3" fill="#14b8a6" />
                <rect className={`${styles.logoTile} ${styles.tile4}`} x="76" y="16" width="16" height="16" rx="3" fill="#ec4899" />
                
                {/* Row 2 */}
                <rect className={`${styles.logoTile} ${styles.tile5}`} x="16" y="36" width="16" height="16" rx="3" fill="#3b82f6" />
                <rect className={`${styles.logoTile} ${styles.tile6}`} x="36" y="36" width="16" height="16" rx="3" fill="#eab308" />
                <rect className={`${styles.logoTile} ${styles.tile7}`} x="56" y="36" width="16" height="16" rx="3" fill="#8b5cf6" />
                <rect className={`${styles.logoTile} ${styles.tile8}`} x="76" y="36" width="16" height="16" rx="3" fill="#10b981" />
                
                {/* Row 3 */}
                <rect className={`${styles.logoTile} ${styles.tile9}`} x="16" y="56" width="16" height="16" rx="3" fill="#f97316" />
                <rect className={`${styles.logoTile} ${styles.tile10}`} x="36" y="56" width="16" height="16" rx="3" fill="#1e293b" />
                <rect className={`${styles.logoTile} ${styles.tile11}`} x="56" y="56" width="16" height="16" rx="3" fill="#a5f3fc" />
                <rect className={`${styles.logoTile} ${styles.tile12}`} x="76" y="56" width="16" height="16" rx="3" fill="#d97706" />
                
                {/* Row 4 */}
                <rect className={`${styles.logoTile} ${styles.tile13}`} x="16" y="76" width="16" height="16" rx="3" fill="#ef4444" />
                <rect className={`${styles.logoTile} ${styles.tile14}`} x="36" y="76" width="16" height="16" rx="3" fill="#fb7185" />
                <rect className={`${styles.logoTile} ${styles.tile15}`} x="56" y="76" width="16" height="16" rx="3" fill="#e2e8f0" />
                <rect className={`${styles.logoTile} ${styles.tile16}`} x="76" y="76" width="16" height="16" rx="3" fill="#64748b" />
                
                {/* Sweeping Laser Scan Line */}
                <rect className={styles.logoScanLine} x="10" y="10" width="90" height="6" fill="url(#scan-grad)" />
              </g>
              
              {/* Magnifying Glass Frame */}
              <circle className={styles.logoGlassRim} cx="55" cy="55" r="44" stroke="currentColor" strokeWidth="8" />
              <path className={styles.logoGlassHandle} d="M 86,86 L 112,112" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
            </svg>
          </div>
          <div className={styles.logoTextStack}>
            <span className={styles.logoTextMain}>Theme</span>
            <span className={styles.logoTextSub}>Inspector</span>
            <span className={styles.logoTextTagline}>Extract. Inspect. Replicate.</span>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className={styles.settingsBtn}
            title="API Settings"
            aria-label="Settings"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Slide-out Settings Drawer */}
      <div
        className={`${styles.backdrop} ${isSettingsOpen ? styles.backdropVisible : ""}`}
        onClick={() => setIsSettingsOpen(false)}
      />
      <div className={`${styles.settingsDrawer} ${isSettingsOpen ? styles.settingsDrawerOpen : ""}`}>
        <div className={styles.drawerHeader}>
          <h3>API Settings</h3>
          <button className={styles.closeBtn} onClick={() => setIsSettingsOpen(false)}>
            <AlertCircle size={20} style={{ transform: "rotate(45deg)" }} />
          </button>
        </div>
        <form onSubmit={handleSaveSettings} className={styles.settingsForm}>
          <div className={styles.formGroup}>
            <label htmlFor="gemini-key">Gemini API Key</label>
            <input
              id="gemini-key"
              type="password"
              className={styles.apiKeyInput}
              placeholder="Paste your AI_KEY here"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <p className={styles.helpText}>
              Your key is saved locally in your browser's <code>localStorage</code>. It is sent directly to the server side route for compiling the design system.
            </p>
            <p className={styles.helpText}>
              Need a key? Get one from the{" "}
              <a
                href="https://aistudio.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.helpLink}
              >
                Google AI Studio <ExternalLink size={10} style={{ display: "inline" }} />
              </a>.
            </p>
          </div>
          <button type="submit" className={styles.settingsSaveBtn}>
            Save Configuration
          </button>
        </form>
      </div>

      {/* Hero Welcome Unit */}
      {!result && !isLoading && (
        <section className={styles.hero}>
          <div className={styles.badge}>Visual Identity Extractor</div>
          <h1 className={styles.title}>Inspect & Duplicate Any Web Design System</h1>
          <p className={styles.subtitle}>
            Enter any public URL. Our scraper analyzes the colors, typography, margins, shadows, and CSS variables, feeding them to Gemini to compile a bulletproof Markdown style guide.
          </p>
        </section>
      )}

      {/* Search Input Bar & Tabs */}
      <section className={styles.searchWrapper}>
        <div className={styles.tabs}>
          <button
            type="button"
            className={`${styles.tab} ${activeTab === "url" ? styles.tabActive : ""}`}
            onClick={() => {
              setActiveTab("url");
              setError(null);
            }}
          >
            <Globe size={15} />
            Scan URL
          </button>
          <button
            type="button"
            className={`${styles.tab} ${activeTab === "paste" ? styles.tabActive : ""}`}
            onClick={() => {
              setActiveTab("paste");
              setError(null);
            }}
          >
            <Code size={15} />
            Paste HTML
          </button>
        </div>

        {activeTab === "url" ? (
          <form onSubmit={handleScan} className={styles.searchForm}>
            <div className={styles.searchField}>
              <Globe className={styles.searchIcon} size={20} />
              <input
                type="text"
                placeholder="Enter website URL (e.g., example.com)"
                className={styles.searchInput}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <button type="submit" className={styles.scanBtn} disabled={isLoading}>
              {isLoading ? <RefreshCw className={styles.hudLoader} size={16} /> : <Search size={16} />}
              {isLoading ? "Analyzing..." : "Inspect Site"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleScan} className={styles.pasteForm}>
            <div className={styles.pasteField}>
              <input
                type="text"
                placeholder="Website URL (optional - helps resolve relative links & assets)"
                className={styles.pasteUrlInput}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className={styles.pasteField}>
              <textarea
                placeholder="Paste website HTML source here (Right-click website -> View Page Source -> Copy All -> Paste here)..."
                className={styles.pasteTextarea}
                value={htmlContent}
                onChange={(e) => setHtmlContent(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <button
              type="submit"
              className={styles.scanBtn}
              style={{ alignSelf: "flex-end" }}
              disabled={isLoading || !htmlContent.trim()}
            >
              {isLoading ? <RefreshCw className={styles.hudLoader} size={16} /> : <Sparkles size={16} />}
              {isLoading ? "Analyzing..." : "Analyze HTML"}
            </button>
          </form>
        )}
      </section>

      {/* Error Output */}
      {error && (
        <div className={styles.errorBox}>
          <AlertCircle className={styles.errorIcon} size={20} />
          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <span>{error}</span>
            {isBotBlocked && activeTab !== "paste" && (
              <button
                type="button"
                className={styles.fallbackLinkBtn}
                onClick={() => {
                  setActiveTab("paste");
                  setError(null);
                }}
              >
                Switch to "Paste HTML" tab &rarr;
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scanning HUD Progress */}
      {isLoading && (
        <div className={styles.hudContainer}>
          <div className={styles.hudHeader}>
            <div className={styles.hudLoader} />
            <div className={styles.hudTitle}>Crawler Engine Executing...</div>
          </div>
          <div className={styles.hudSteps}>
            {scanCheckpoints.map((step, idx) => {
              const isActive = idx === scanStep;
              const isCompleted = idx < scanStep;
              const isPending = idx > scanStep;

              return (
                <div
                  key={idx}
                  className={`${styles.hudStep} ${
                    isActive
                      ? styles.hudStepActive
                      : isCompleted
                      ? styles.hudStepCompleted
                      : styles.hudStepPending
                  }`}
                >
                  <span>{step}</span>
                  <span className={styles.stepIcon}>
                    {isCompleted && <Check size={16} color="#10b981" />}
                    {isActive && <RefreshCw size={14} className={styles.hudLoader} />}
                    {isPending && <div style={{ width: 16, height: 16 }} />}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-Scan Result Dashboard */}
      {result && !isLoading && (
        <div className={styles.dashboard}>
          {/* Tokens Visualizer */}
          <div className={styles.panel}>
            {/* Design Personality Profile */}
            <div className={`${styles.panelCard} glass-card`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <Compass className={styles.panelTitleIcon} size={20} />
                  Design Personality
                </h2>
              </div>
              <div className={styles.subSection}>
                <div className={styles.tagGrid}>
                  {result.tokens.personality?.aesthetic && (
                    <div className={styles.personalityTag}>
                      {result.tokens.personality.aesthetic}
                    </div>
                  )}
                  {result.tokens.personality?.colorScheme && (
                    <div className={styles.personalityTag}>
                      {result.tokens.personality.colorScheme} Mode
                    </div>
                  )}
                </div>
                {result.tokens.personality?.motifs && (
                  <p className={styles.personalityLabel}>
                    <strong>Visual Motifs:</strong> {result.tokens.personality.motifs}
                  </p>
                )}
              </div>
            </div>

            {/* Colors Dashboard */}
            <div className={`${styles.panelCard} glass-card`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <Palette className={styles.panelTitleIcon} size={20} />
                  Color Palette
                </h2>
              </div>
              <div className={styles.colorsContainer}>
                {Object.entries(result.tokens.colors || {}).map(([key, val]) => {
                  if (!val || typeof val !== "string") return null;
                  const isCopied = copiedKey === key;
                  
                  return (
                    <div
                      key={key}
                      className={styles.colorItem}
                      onClick={() => copyToClipboard(val, key)}
                      title={`Click to copy: ${val}`}
                    >
                      <div className={styles.colorBlock} style={{ backgroundColor: val }}>
                        <div className={styles.copyOverlay}>
                          {isCopied ? "Copied!" : "Copy Hex"}
                        </div>
                      </div>
                      <div className={styles.colorLabel}>
                        <span className={styles.colorName}>
                          {key.replace(/([A-Z])/g, " $1")}
                        </span>
                        <span className={styles.colorCode}>{val}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Typography Specimens */}
            <div className={`${styles.panelCard} glass-card`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <Type className={styles.panelTitleIcon} size={20} />
                  Typography scale
                </h2>
              </div>
              <div className={styles.subSection}>
                <div className={styles.fontFamilies} style={{ marginBottom: "1.5rem" }}>
                  <div className={styles.fontCard}>
                    <span className={styles.fontLabel}>Heading Font</span>
                    <span className={styles.fontValue} style={{ fontFamily: result.tokens.typography?.headingFont || "inherit" }}>
                      {result.tokens.typography?.headingFont || "Geist Sans"}
                    </span>
                  </div>
                  <div className={styles.fontCard}>
                    <span className={styles.fontLabel}>Body Font</span>
                    <span className={styles.fontValue} style={{ fontFamily: result.tokens.typography?.bodyFont || "inherit" }}>
                      {result.tokens.typography?.bodyFont || "Geist Sans"}
                    </span>
                  </div>
                </div>
                
                <div className={styles.typoGrid}>
                  {/* H1 specimen */}
                  <div className={styles.typoSpecimenCard}>
                    <div className={styles.typoMeta}>
                      <span>Header H1</span>
                      <span>
                        {result.tokens.typography?.scale?.h1?.fontSize || "32px"} /{" "}
                        {result.tokens.typography?.scale?.h1?.fontWeight || "700"}
                      </span>
                    </div>
                    <span
                      className={styles.typoSample}
                      style={{
                        fontFamily: result.tokens.typography?.headingFont || "inherit",
                        fontSize: result.tokens.typography?.scale?.h1?.fontSize || "2rem",
                        fontWeight: result.tokens.typography?.scale?.h1?.fontWeight || "700",
                        lineHeight: result.tokens.typography?.scale?.h1?.lineHeight || "1.2",
                      }}
                    >
                      Visual Specification Title
                    </span>
                  </div>

                  {/* Body specimen */}
                  <div className={styles.typoSpecimenCard}>
                    <div className={styles.typoMeta}>
                      <span>Body text</span>
                      <span>
                        {result.tokens.typography?.scale?.body?.fontSize || "16px"} /{" "}
                        {result.tokens.typography?.scale?.body?.fontWeight || "400"}
                      </span>
                    </div>
                    <p
                      className={styles.typoSample}
                      style={{
                        fontFamily: result.tokens.typography?.bodyFont || "inherit",
                        fontSize: result.tokens.typography?.scale?.body?.fontSize || "1rem",
                        fontWeight: result.tokens.typography?.scale?.body?.fontWeight || "400",
                        lineHeight: result.tokens.typography?.scale?.body?.lineHeight || "1.5",
                        whiteSpace: "normal",
                      }}
                    >
                      This is a preview of the body font and scale extracted. Layout lines and descriptions wrap neatly.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Shapes & Effects & Spacing */}
            <div className={`${styles.panelCard} glass-card`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <Box className={styles.panelTitleIcon} size={20} />
                  Shapes & Spacing
                </h2>
              </div>
              
              <div className={styles.subSection}>
                <h3 className={styles.subSectionTitle}>Border Radii</h3>
                <div className={styles.shapesRow} style={{ marginBottom: "1.5rem" }}>
                  <div className={styles.shapeSpec}>
                    <span className={styles.fontLabel}>Buttons</span>
                    <span className={styles.fontValue}>{result.tokens.shapes?.borderRadiusButton || "4px"}</span>
                  </div>
                  <div className={styles.shapeSpec}>
                    <span className={styles.fontLabel}>Cards / Containers</span>
                    <span className={styles.fontValue}>{result.tokens.shapes?.borderRadiusCard || "8px"}</span>
                  </div>
                </div>
              </div>

              {result.tokens.spacing?.scale && Array.isArray(result.tokens.spacing.scale) && result.tokens.spacing.scale.length > 0 && (
                <div className={styles.subSection}>
                  <h3 className={styles.subSectionTitle}>Spacing Scales</h3>
                  <div className={styles.spacingList}>
                    {result.tokens.spacing.scale.map((val, idx) => (
                      <div key={idx} className={styles.spacingRow}>
                        <span className={styles.spacingName}>Step {idx + 1}</span>
                        <div className={styles.spacingBarWrapper}>
                          <div
                            className={styles.spacingBar}
                            style={{
                              width: `${Math.min(100, (parseFloat(val) || (idx + 1) * 8) * 2)}%`,
                            }}
                          />
                        </div>
                        <span className={styles.spacingVal}>{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Live Component Playground */}
            <div className={`${styles.panelCard} glass-card`}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>
                  <LayoutTemplate className={styles.panelTitleIcon} size={20} />
                  Component Playground
                </h2>
              </div>
              <div className={styles.subSection}>
                <p className={styles.helpText} style={{ marginBottom: "1rem" }}>
                  These UI components are styled live using the theme variables extracted from the target website.
                </p>
                <div className={styles.playgroundCard}>
                  <div className={styles.playgroundRow}>
                    <button
                      style={{
                        backgroundColor: result.tokens.components?.primaryButton?.backgroundColor || result.tokens.colors?.primary || "#1a1a1a",
                        color: result.tokens.components?.primaryButton?.color || "#ffffff",
                        borderRadius: result.tokens.components?.primaryButton?.borderRadius || result.tokens.shapes?.borderRadiusButton || "4px",
                        padding: result.tokens.components?.primaryButton?.padding || "0.6rem 1.25rem",
                        fontWeight: result.tokens.components?.primaryButton?.fontWeight || "600",
                        border: "none",
                        cursor: "pointer",
                      }}
                    >
                      Primary CTA
                    </button>
                    <button
                      style={{
                        backgroundColor: result.tokens.components?.ghostButton?.backgroundColor || "transparent",
                        color: result.tokens.components?.ghostButton?.color || result.tokens.colors?.primary || "#1a1a1a",
                        borderRadius: result.tokens.components?.ghostButton?.borderRadius || result.tokens.shapes?.borderRadiusButton || "4px",
                        padding: result.tokens.components?.ghostButton?.padding || "0.6rem 1.25rem",
                        border: result.tokens.components?.ghostButton?.border || `1px solid ${result.tokens.colors?.border || "#ccc"}`,
                        cursor: "pointer",
                      }}
                    >
                      Ghost / Outline
                    </button>
                  </div>
                  
                  <div
                    style={{
                      width: "100%",
                      backgroundColor: result.tokens.colors?.backgroundCard || "rgba(255,255,255,0.02)",
                      border: `1px solid ${result.tokens.colors?.border || "rgba(255,255,255,0.1)"}`,
                      borderRadius: result.tokens.shapes?.borderRadiusCard || "8px",
                      padding: "1.25rem",
                      boxShadow: result.tokens.shapes?.boxShadowCard || "none",
                      color: result.tokens.colors?.textBody || "inherit",
                    }}
                  >
                    <h4 style={{ 
                      color: result.tokens.colors?.textHeading || "inherit", 
                      fontFamily: result.tokens.typography?.headingFont || "inherit",
                      marginBottom: "0.5rem",
                      fontWeight: 600
                    }}>
                      Card Title spec
                    </h4>
                    <p style={{ 
                      color: result.tokens.colors?.textMuted || "inherit",
                      fontSize: "0.85rem",
                      fontFamily: result.tokens.typography?.bodyFont || "inherit",
                    }}>
                      This card simulates container rounded corners, background colors, borders, and shadows found on the site.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Markdown Output Area */}
          <div className={styles.specPanel}>
            <div
              className={`${styles.panelCard} glass-card`}
              style={{ display: "flex", flexDirection: "column", height: "100%", gap: "1.25rem" }}
            >
              <div className={styles.panelHeader} style={{ marginBottom: 0 }}>
                <h2 className={styles.panelTitle}>
                  <Ruler className={styles.panelTitleIcon} size={20} />
                  Markdown design Spec
                </h2>
                <div className={styles.panelBtnGroup}>
                  <button onClick={copyMarkdown} className={styles.actionBtn}>
                    {copiedMarkdown ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
                    {copiedMarkdown ? "Copied" : "Copy"}
                  </button>
                  <button onClick={downloadMarkdown} className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}>
                    <Download size={16} />
                    Download Spec
                  </button>
                </div>
              </div>
              <div className={styles.codeBox}>{result.markdown}</div>
            </div>
          </div>
        </div>
      )}
      
      {/* Footer Info */}
      <footer className={styles.demoInfo}>
        <p>
          Powered by Gemini AI. Open settings to update API keys.
        </p>
      </footer>
    </div>
  );
}
