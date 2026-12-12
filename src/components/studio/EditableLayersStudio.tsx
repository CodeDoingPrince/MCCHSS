import { useEffect, useRef, useState, type FormEvent } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Layers,
  Palette,
  RefreshCw,
  Sparkles,
  Type as TypeIcon,
} from 'lucide-react';

interface EditableLayersStudioProps {
  onBack: () => void;
}

interface ParsedLayer {
  id: string;
  label: string;
  visible: boolean;
  color: string;
}

interface ParsedTextNode {
  index: number;
  layerLabel: string;
  value: string;
}

const STARTER_TEMPLATES: { id: string; name: string; promptHint: string; svg: string }[] = [
  {
    id: 'mcchss-poster',
    name: 'MCCHSS Admissions Poster',
    promptHint: 'Minimalist layered academic poster for MCCHSS Calicut admissions Classes 5 to 10 in deep navy, ivory, and warm gold',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <g id="layer-backdrop" data-name="Canvas Backdrop">
    <rect x="20" y="20" width="760" height="560" rx="18" fill="#1B365D" />
  </g>
  <g id="layer-arch" data-name="Heritage Roof Silhouette">
    <path d="M80 390 L400 220 L720 390 L720 420 L80 420 Z" fill="#9A3412" opacity="0.88" />
    <rect x="130" y="420" width="540" height="104" fill="#F8FAFC" opacity="0.12" />
    <line x1="120" y1="392" x2="680" y2="392" stroke="#C59B27" stroke-width="4" />
  </g>
  <g id="layer-crest" data-name="School Emblem">
    <circle cx="400" cy="145" r="46" fill="#C59B27" />
    <path d="M376 160 V130 L392 146 L400 135 L408 146 L424 130 V160" fill="none" stroke="#102340" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  </g>
  <g id="layer-copy" data-name="Poster Typography">
    <text x="400" y="290" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="38" font-weight="700">MCCHSS CALICUT</text>
    <text x="400" y="335" text-anchor="middle" fill="#FDE68A" font-family="sans-serif" font-size="20" font-weight="600" letter-spacing="3">ADMISSIONS OPEN · CLASSES 5 TO 10</text>
    <text x="400" y="485" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-size="16">A Place to Learn. A Future to Build. · Calicut 673001</text>
  </g>
</svg>`,
  },
  {
    id: 'festive-card',
    name: 'Seasonal Celebration Card',
    promptHint: 'Layered winter Christmas and New Year greeting banner for a school with pine silhouettes, star crest, and editable text',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <g id="layer-sky" data-name="Winter Sky">
    <rect width="800" height="600" fill="#102A20" />
    <circle cx="640" cy="120" r="52" fill="#FDE68A" opacity="0.9" />
  </g>
  <g id="layer-pines" data-name="Alpine Pines">
    <polygon points="150,520 220,310 290,520" fill="#1B4332" />
    <polygon points="510,520 590,290 670,520" fill="#1B4332" />
    <rect x="0" y="510" width="800" height="90" fill="#F8FAFC" />
  </g>
  <g id="layer-ribbon" data-name="Festive Gold Ribbon">
    <rect x="140" y="195" width="520" height="145" rx="14" fill="#B91C1C" stroke="#FDE68A" stroke-width="3" />
  </g>
  <g id="layer-greeting" data-name="Greeting Text">
    <text x="400" y="258" text-anchor="middle" fill="#FFFFFF" font-family="Georgia, serif" font-size="36" font-weight="700">Season’s Greetings</text>
    <text x="400" y="302" text-anchor="middle" fill="#FDE68A" font-family="sans-serif" font-size="18" letter-spacing="2">MCCHSS CALICUT · DECEMBER CELEBRATIONS</text>
  </g>
</svg>`,
  },
  {
    id: 'roastery-label',
    name: 'Roastery Bag Label',
    promptHint: 'Minimalist layered coffee roastery bag label with botanical coffee branch, roast badge, and editable origin text',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <g id="layer-paper" data-name="Linen Paper Stock">
    <rect width="800" height="600" fill="#F7F4EE" />
    <rect x="44" y="44" width="712" height="512" fill="none" stroke="#78350F" stroke-width="2" />
  </g>
  <g id="layer-seal" data-name="Roast Emblem">
    <circle cx="400" cy="175" r="56" fill="#78350F" />
    <ellipse cx="400" cy="175" rx="22" ry="30" fill="#F7F4EE" />
    <path d="M400 147 C392 168 408 182 400 203" fill="none" stroke="#78350F" stroke-width="3.5" />
  </g>
  <g id="layer-label-text" data-name="Origin Typography">
    <text x="400" y="295" text-anchor="middle" fill="#1C1917" font-family="Georgia, serif" font-size="40" font-weight="600">ALDER &amp; EMBER</text>
    <text x="400" y="340" text-anchor="middle" fill="#78350F" font-family="sans-serif" font-size="18" letter-spacing="4">NEIGHBORHOOD SMALL-BATCH ROASTERY</text>
    <text x="400" y="425" text-anchor="middle" fill="#44403C" font-family="monospace" font-size="16">NOTES: TOASTED HAZELNUT · BERGAMOT · DARK COCOA</text>
    <text x="400" y="480" text-anchor="middle" fill="#78716C" font-family="sans-serif" font-size="14">ROASTED WEEKLY · 340G WHOLE BEAN</text>
  </g>
</svg>`,
  },
];

function sanitizeSvgMarkup(rawSvg: string): string {
  return DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } });
}

function normalizeHexColor(val: string | null | undefined, fallback = '#1B365D'): string {
  if (!val) return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function EditableLayersStudio({ onBack }: EditableLayersStudioProps) {
  const [prompt, setPrompt] = useState(STARTER_TEMPLATES[0].promptHint);
  const [aspectRatio, setAspectRatio] = useState<'4:3' | '16:9' | '1:1' | '3:4'>('4:3');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewPng, setPreviewPng] = useState<string | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<string>(STARTER_TEMPLATES[0].id);

  // Live sanitized SVG string rendered into an isolated DOM ref so mutations are direct & crisp
  const [rawSvgSource, setRawSvgSource] = useState<string>(() =>
    sanitizeSvgMarkup(STARTER_TEMPLATES[0].svg)
  );
  const [layers, setLayers] = useState<ParsedLayer[]>([]);
  const [textNodes, setTextNodes] = useState<ParsedTextNode[]>([]);
  const svgContainerRef = useRef<HTMLDivElement | null>(null);

  // Mount sanitized SVG and extract editable <g> layers & <text> nodes
  useEffect(() => {
    const container = svgContainerRef.current;
    if (!container) return;

    const clean = sanitizeSvgMarkup(rawSvgSource);
    container.innerHTML = clean;
    const svgEl = container.querySelector('svg');
    if (!svgEl) {
      setLayers([]);
      setTextNodes([]);
      return;
    }

    svgEl.style.width = '100%';
    svgEl.style.height = 'auto';
    svgEl.style.display = 'block';

    // Ensure top-level <g> elements have stable IDs
    const topGroups = Array.from(svgEl.children).filter(
      (child): child is SVGGElement => child.tagName.toLowerCase() === 'g'
    );

    const parsedLayers: ParsedLayer[] = topGroups.map((g, idx) => {
      const id = g.getAttribute('id') || `layer-${idx + 1}`;
      g.setAttribute('id', id);
      const label = g.getAttribute('data-name') || id.replace(/^layer-/, '').replace(/[-_]/g, ' ');
      const firstColored = g.querySelector('[fill]:not([fill="none"])');
      const fillAttr = firstColored?.getAttribute('fill') ?? g.getAttribute('fill');
      return {
        id,
        label: label.charAt(0).toUpperCase() + label.slice(1),
        visible: g.getAttribute('display') !== 'none',
        color: normalizeHexColor(fillAttr, '#1B365D'),
      };
    });

    const allTexts = Array.from(svgEl.querySelectorAll('text'));
    const parsedTexts: ParsedTextNode[] = allTexts.map((t, index) => {
      const parentG = t.closest('g');
      const layerLabel =
        parentG?.getAttribute('data-name') || parentG?.getAttribute('id') || 'Text';
      return {
        index,
        layerLabel,
        value: t.textContent ?? '',
      };
    });

    setLayers(parsedLayers);
    setTextNodes(parsedTexts);
  }, [rawSvgSource]);

  const handleToggleLayer = (layerId: string) => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const group = svgEl.querySelector(`g#${CSS.escape(layerId)}`);
    if (!group) return;

    const currentlyHidden = group.getAttribute('display') === 'none';
    if (currentlyHidden) {
      group.removeAttribute('display');
    } else {
      group.setAttribute('display', 'none');
    }

    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, visible: currentlyHidden } : l))
    );
  };

  const handleMoveLayer = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= layers.length) return;
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;

    const reordered = [...layers];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    // Re-append top-level <g> nodes in exact order inside SVG DOM
    for (const layer of reordered) {
      const node = svgEl.querySelector(`g#${CSS.escape(layer.id)}`);
      if (node) svgEl.appendChild(node);
    }

    setLayers(reordered);
  };

  const handleChangeLayerColor = (layerId: string, nextColor: string) => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const group = svgEl.querySelector(`g#${CSS.escape(layerId)}`);
    if (!group) return;

    const targets = group.querySelectorAll('rect, path, circle, polygon, ellipse, text');
    if (targets.length > 0) {
      const primary = targets[0];
      const hasFill = primary.getAttribute('fill') && primary.getAttribute('fill') !== 'none';
      if (hasFill) {
        primary.setAttribute('fill', nextColor);
      } else {
        primary.setAttribute('stroke', nextColor);
      }
    }

    setLayers((prev) => prev.map((l) => (l.id === layerId ? { ...l, color: nextColor } : l)));
  };

  const handleEditText = (textIndex: number, nextValue: string) => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const texts = svgEl.querySelectorAll('text');
    const target = texts[textIndex];
    if (target) {
      target.textContent = nextValue;
    }
    setTextNodes((prev) =>
      prev.map((t) => (t.index === textIndex ? { ...t, value: nextValue } : t))
    );
  };

  const handleExportSvg = () => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const serialized = serializer.serializeToString(svgEl);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mcchss-layered-${activeTemplateId}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleGenerateNanoBanana = async (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 5) {
      setErrorMsg('Enter a descriptive prompt (at least 5 characters) for Nano Banana 3.');
      return;
    }
    setGenerating(true);
    setErrorMsg(null);
    setPreviewPng(null);

    try {
      const res = await fetch('/api/layers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          thinkingLevel: 'MEDIUM',
        }),
      });
      const data = (await res.json()) as {
        svg?: string;
        previewDataUrl?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            'Nano Banana 3 generation failed. Check that a paid Gemini API key is configured in Settings > Secrets.'
        );
        return;
      }
      if (data.svg) {
        setActiveTemplateId('generated');
        setRawSvgSource(sanitizeSvgMarkup(data.svg));
        setPreviewPng(data.previewDataUrl ?? null);
      }
    } catch {
      setErrorMsg('Network error reaching /api/layers/generate.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to MCCHSS
            </button>
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-[#1B365D]" aria-hidden="true" />
              <h1 className="font-display text-lg font-semibold text-slate-900">
                Editable Layers SVG Studio
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export .SVG
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Nano Banana 3 Server Prompt Bar */}
        <form
          onSubmit={handleGenerateNanoBanana}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Generate Layered SVG with Nano Banana 3 (v1beta SVG Layering)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Generates sanitized multi-layer vector graphics on the server, or customize one of
                the starter templates below right away.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setActiveTemplateId(tpl.id);
                    setPrompt(tpl.promptHint);
                    setRawSvgSource(sanitizeSvgMarkup(tpl.svg));
                    setPreviewPng(null);
                    setErrorMsg(null);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTemplateId === tpl.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              aria-label="Layered SVG prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the layered poster, crest, or banner to generate…"
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <select
              aria-label="Aspect ratio"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as '4:3' | '16:9' | '1:1' | '3:4')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700"
            >
              <option value="4:3">4:3 Poster</option>
              <option value="16:9">16:9 Banner</option>
              <option value="1:1">1:1 Emblem</option>
              <option value="3:4">3:4 Vertical</option>
            </select>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-slate-800 disabled:opacity-50"
            >
              {generating ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating Layers…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Generate Layered SVG
                </>
              )}
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950"
            >
              <strong>Server response:</strong> {errorMsg} You can still edit layers, text, colors,
              and export the active SVG canvas below.
            </div>
          )}
        </form>

        {/* Main Workspace: Live SVG Canvas (8 cols) + Layer/Text Inspector (4 cols) */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* Canvas Stage */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-500">
              <span>Live Sanitized SVG Canvas ({layers.length} layers)</span>
              <span>DOMPurify SVG Profile Active</span>
            </div>

            <div
              data-testid="editable-svg-stage"
              ref={svgContainerRef}
              className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
            />

            {previewPng && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-600">Model PNG Preview</p>
                <img
                  src={previewPng}
                  alt="Nano Banana 3 preview"
                  className="mt-2 max-h-40 rounded-lg border border-slate-200 object-contain"
                />
              </div>
            )}
          </div>

          {/* Right Inspector: Layers & Live Text Editing */}
          <aside className="space-y-6 lg:col-span-4">
            {/* Layer Stack Controls */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Palette className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">
                  SVG Layers (&lt;g&gt; Stack)
                </h3>
              </div>

              {layers.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No top-level &lt;g&gt; layers found in this SVG.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {layers.map((layer, index) => (
                    <li
                      key={layer.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="color"
                          aria-label={`Color for ${layer.label}`}
                          value={layer.color}
                          onChange={(e) => handleChangeLayerColor(layer.id, e.target.value)}
                          className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-white p-0.5 shrink-0"
                        />
                        <span
                          className={`truncate text-xs font-semibold ${
                            layer.visible ? 'text-slate-900' : 'text-slate-400 line-through'
                          }`}
                        >
                          {layer.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Move ${layer.label} backward`}
                          disabled={index === 0}
                          onClick={() => handleMoveLayer(index, -1)}
                          className="rounded p-1 text-slate-600 hover:bg-slate-200 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${layer.label} forward`}
                          disabled={index === layers.length - 1}
                          onClick={() => handleMoveLayer(index, 1)}
                          className="rounded p-1 text-slate-600 hover:bg-slate-200 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.label}`}
                          onClick={() => handleToggleLayer(layer.id)}
                          className="rounded p-1 text-slate-700 hover:bg-slate-200"
                        >
                          {layer.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Live Text Node Editor */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <TypeIcon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Live Copy Editor (&lt;text&gt;)
                </h3>
              </div>

              {textNodes.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No &lt;text&gt; nodes detected.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {textNodes.map((node) => (
                    <div key={node.index}>
                      <label
                        htmlFor={`svg-text-${node.index}`}
                        className="block text-[11px] font-medium text-slate-500"
                      >
                        Text {node.index + 1} · {node.layerLabel}
                      </label>
                      <input
                        id={`svg-text-${node.index}`}
                        type="text"
                        value={node.value}
                        onChange={(e) => handleEditText(node.index, e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
