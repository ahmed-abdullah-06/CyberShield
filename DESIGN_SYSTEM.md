CyberShield — UI & Morphism Design System

Project: CyberShield — Cybersecurity Awareness & URL Threat Analysis Platform
Frontend Stack: HTML5, CSS3 (Custom Properties), Vanilla JavaScript (ES6+)
Primary Visual Style: Dark-Mode Bento Layering + Tactile Minimalism (with Selective Glassmorphism)

1. Core Morphism Strategy

To maintain clinical readability across data-heavy security tables, URL indicator breakdowns, quizzes, and admin panels while keeping a modern, credible cybersecurity aesthetic, CyberShield combines three targeted surface treatments:
1. Dark Bento Layering (Primary Layout — 80% of UI):
	• Uses stepped dark slate-navy surfaces (--bg-canvas → --bg-surface → --bg-elevated) separated by crisp 1px hairline borders rather than heavy shadows or transparent blur.
	• Applied to: Dashboard KPI cards, URL scan report breakdowns, indicator cards, learning modules, and admin data tables.
2. Tactile Minimalism / Micro-Skeuomorphism (Interactive Controls — 15% of UI):
	• Uses subtle 1px top inner edge highlights (inset 0 1px 0 rgba(255,255,255,0.10)), crisp focus rings, and physical press transitions to give buttons, URL analyzer inputs, and quiz options a solid, trustworthy feel.
	• Applied to: Primary CTA buttons (Analyze URL), form inputs, segmented filter tabs, and quiz answer cards.
3. Selective Glassmorphism (Floating Chrome — 5% of UI):
	• Uses translucent dark surfaces with backdrop-filter: blur(12px) strictly for floating navigation and overlays so underlying content never reduces text contrast.
	• Applied to: Sticky top navigation bar, confirmation modals, and toast notifications.

Explicitly Prohibited Styles

• No Neumorphism (Soft UI): Avoid extruded same-color shadows that reduce border contrast and make risk badges difficult to read.
• No Claymorphism: Avoid puffy, glossy, or toy-like 3D shapes that undermine the seriousness of a security platform.
• No Heavy Neon Glows or "Hacker" Clichés: Strictly avoid Matrix rain, glowing green terminal text, excessive gradients, or decorative hacker imagery (per Section 12 of the project specification).

2. CSS Design Tokens (frontend/assets/css/tokens.css)

Save this token set as your base stylesheet and import it across all pages:
css
:root {
  /* === 1. Stepped Dark Bento Surfaces === */
  --bg-canvas: #090d16;          /* Page background */
  --bg-surface: #111827;         /* Primary Bento card surface */
  --bg-elevated: #182234;        /* Hover state / nested card / table header */
  --bg-input: #0d1320;           /* Recessed input & URL bar background */

  /* === 2. Selective Glassmorphism (Navbar & Modals Only) === */
  --glass-bg: rgba(9, 13, 22, 0.82);
  --glass-modal: rgba(17, 24, 39, 0.88);
  --glass-blur: blur(12px);

  /* === 3. Hairline Borders & Tactile Highlights === */
  --border-subtle: rgba(148, 163, 184, 0.14);
  --border-strong: rgba(148, 163, 184, 0.26);
  --border-accent: rgba(56, 189, 248, 0.45);
  --tactile-highlight: inset 0 1px 0 rgba(255, 255, 255, 0.10);
  --shadow-card: 0 4px 20px rgba(0, 0, 0, 0.35);
  --shadow-button: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 4px 12px rgba(0, 0, 0, 0.45);

  /* === 4. Typography Colors === */
  --text-primary: #f8fafc;       /* Headings & primary figures */
  --text-secondary: #94a3b8;     /* Descriptions & table metadata */
  --text-muted: #64748b;         /* Captions, timestamps, placeholders */

  /* === 5. Brand & Interactive Accents === */
  --accent-primary: #0ea5e9;     /* Restrained cyan-blue primary actions */
  --accent-hover: #38bdf8;
  --accent-tint: rgba(14, 165, 233, 0.12);

  /* === 6. Semantic Risk & Status Colors === */
  --risk-low-text: #34d399;
  --risk-low-bg: rgba(16, 185, 129, 0.12);
  --risk-low-border: rgba(16, 185, 129, 0.30);

  --risk-med-text: #fbbf24;
  --risk-med-bg: rgba(245, 158, 11, 0.12);
  --risk-med-border: rgba(245, 158, 11, 0.30);

  --risk-high-text: #f87171;
  --risk-high-bg: rgba(239, 68, 68, 0.12);
  --risk-high-border: rgba(239, 68, 68, 0.30);

  /* === 7. Typography & Spacing === */
  --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, monospace;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-pill: 9999px;
}
Use code with caution.

3. Component Morphism Recipes


A. Bento Card (dashboard.html, scan-report.html, learning.html)

Solid dark surface with a 1px hairline border and subtle top edge light catch.
css
.bento-card {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  box-shadow: var(--tactile-highlight), var(--shadow-card);
  padding: 1.5rem;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.bento-card--interactive:hover {
  background-color: var(--bg-elevated);
  border-color: var(--border-accent);
}
Use code with caution.

B. Tactile Primary Button & URL Analyzer Input (analyzer.html)

Recessed dark input paired with a tactile elevated button.
css
.url-input {
  background-color: var(--bg-input);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 0.95rem;
  padding: 0.85rem 1rem;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.45);
}

.url-input:focus {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.45), 0 0 0 3px var(--accent-tint);
}

.btn-primary {
  background: linear-gradient(180deg, #0284c7 0%, #0369a1 100%);
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: var(--radius-md);
  color: #ffffff;
  font-weight: 600;
  padding: 0.85rem 1.4rem;
  box-shadow: var(--shadow-button);
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.15s ease;
}

.btn-primary:hover {
  filter: brightness(1.08);
}

.btn-primary:active {
  transform: translateY(1px);
}
Use code with caution.

C. Selective Glass Sticky Navbar & Modals

Used exclusively for top-level navigation and modal overlays.
css
.navbar-glass {
  position: sticky;
  top: 0;
  z-index: 50;
  background-color: var(--glass-bg);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border-bottom: 1px solid var(--border-subtle);
}

.modal-glass {
  background-color: var(--glass-modal);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--tactile-highlight), 0 20px 40px rgba(0, 0, 0, 0.6);
}
Use code with caution.

D. Risk Score & Indicator Pills (scan-report.html, scans.html)

Maps directly to the specification's score bands (0–29 Low, 30–59 Medium, 60–100 High).
css
.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.75rem;
  border-radius: var(--radius-pill);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.badge--low {
  color: var(--risk-low-text);
  background-color: var(--risk-low-bg);
  border: 1px solid var(--risk-low-border);
}

.badge--medium {
  color: var(--risk-med-text);
  background-color: var(--risk-med-bg);
  border: 1px solid var(--risk-med-border);
}

.badge--high {
  color: var(--risk-high-text);
  background-color: var(--risk-high-bg);
  border: 1px solid var(--risk-high-border);
}
Use code with caution.

4. Page-by-Page Application Rules


Page / View	Morphism Treatment	Key Layout Notes
Landing Page (index.html)
	Bento feature grid + Glass navbar	Subtle radial navy background gradient (#0f172a to #090d16); no looping heavy videos or neon clutter.
User Dashboard (dashboard.html)
	4-column Bento KPI grid	Display Cyber Awareness Score, total scans, lessons completed, and recent scan table in distinct .bento-card containers.
URL Analyzer (analyzer.html)
	Recessed input + Tactile button	Monospace URL field (--font-mono), clear privacy notice banner, and separated Local vs. External Threat Intel result cards.
Scan Report (scan-report.html)
	Asymmetric 2-column Bento	Left card: Local Heuristic Score gauge + indicator list with severity badges; Right card: External Threat Intelligence status (malicious, no_match, unknown, error).
Learning & Quizzes (learning.html, quiz.html)
	Tactile interactive cards	Quiz options use .bento-card--interactive with crisp cyan border selection states and post-submission green/red answer highlights.
Admin Panel (admin/*.html)
	High-density Bento tables	Clean 1px row dividers, tabular numbers (font-variant-numeric: tabular-nums), and subtle hover row highlights (--bg-elevated).

4. Page-by-Page Application RulesExport to Sheets

5. Instructions for AI Coding Agents (OpenCode)

1. Place all CSS variables in frontend/assets/css/tokens.css and shared components in frontend/assets/css/components.css.
2. Never hardcode hex colors inside page-specific CSS files; always reference var(--...) tokens.
3. Ensure all text meets WCAG AA contrast ratios against --bg-surface (#111827).
4. Render all user-submitted URLs inside <code> or monospace elements using safe DOM textContent escaping—never innerHTML.