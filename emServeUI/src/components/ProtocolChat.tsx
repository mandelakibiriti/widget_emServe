import React, { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Checkbox from '@mui/material/Checkbox';
import Paper from '@mui/material/Paper';
import Link from '@mui/material/Link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookOpen } from 'lucide-react';
import { KbSource, ProtocolSource } from '../types';

interface ProtocolChatProps {
  protocols: string[];
  kbSources: KbSource[] | null;
  /** Provenance of the protocols — see ProtocolSource in types */
  source?: ProtocolSource;
  streamedProtocols: string[];
  currentlyStreaming: string;
  isDone: boolean;
  /** True while a new KB response is being fetched for an already-populated chat */
  isRefreshing?: boolean;
  checkedProtocols: Set<number>;
  toggleProtocol: (index: number) => void;
  isActive: boolean;
  casesProcessed: number;
}

// Renders KB-sourced protocol text as markdown, styled to match the HUD's
// dark theme rather than default browser markdown styling.
function ProtocolMarkdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => (
          <Typography component="span" variant="body2" sx={{ color: 'text.primary', lineHeight: 1.5 }}>
            {children}
          </Typography>
        ),
        strong: ({ children }) => (
          <Box component="strong" sx={{ color: '#60a5fa', fontWeight: 700 }}>
            {children}
          </Box>
        ),
        em: ({ children }) => (
          <Box component="em" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
            {children}
          </Box>
        ),
        ul: ({ children }) => (
          <Box component="ul" sx={{ pl: 2.5, m: 0, my: 0.5 }}>
            {children}
          </Box>
        ),
        ol: ({ children }) => (
          <Box component="ol" sx={{ pl: 2.5, m: 0, my: 0.5 }}>
            {children}
          </Box>
        ),
        li: ({ children }) => (
          <Box component="li" sx={{ color: 'text.primary', fontSize: '0.875rem', lineHeight: 1.5 }}>
            {children}
          </Box>
        ),
        code: ({ children }) => (
          <Box
            component="code"
            sx={{
              bgcolor: 'rgba(59,130,246,0.15)',
              color: '#93c5fd',
              px: 0.5,
              borderRadius: 0.5,
              fontSize: '0.8em',
              fontFamily: 'monospace',
            }}
          >
            {children}
          </Box>
        ),
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

// Renders a full KB chat-completion response (prose + headings + lists) as a
// single flowing document — used instead of the per-line checklist when the
// backend returns one markdown answer rather than a flat list of steps.
function KbMarkdownDocument({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => (
          <Typography variant="body2" sx={{ color: 'text.primary', lineHeight: 1.6, mb: 1 }}>
            {children}
          </Typography>
        ),
        h1: ({ children }) => (
          <Typography variant="subtitle1" sx={{ color: '#60a5fa', fontWeight: 700, mt: 1.5, mb: 0.5 }}>
            {children}
          </Typography>
        ),
        h2: ({ children }) => (
          <Typography variant="subtitle2" sx={{ color: '#60a5fa', fontWeight: 700, mt: 1.5, mb: 0.5 }}>
            {children}
          </Typography>
        ),
        h3: ({ children }) => (
          <Typography variant="body2" sx={{ color: '#60a5fa', fontWeight: 700, mt: 1, mb: 0.5 }}>
            {children}
          </Typography>
        ),
        strong: ({ children }) => (
          <Box component="strong" sx={{ color: '#60a5fa', fontWeight: 700 }}>
            {children}
          </Box>
        ),
        em: ({ children }) => (
          <Box component="em" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>
            {children}
          </Box>
        ),
        ul: ({ children }) => (
          <Box component="ul" sx={{ pl: 2.5, m: 0, mb: 1 }}>
            {children}
          </Box>
        ),
        ol: ({ children }) => (
          <Box component="ol" sx={{ pl: 2.5, m: 0, mb: 1 }}>
            {children}
          </Box>
        ),
        li: ({ children }) => (
          <Box component="li" sx={{ color: 'text.primary', fontSize: '0.875rem', lineHeight: 1.6, mb: 0.5 }}>
            {children}
          </Box>
        ),
        code: ({ children }) => (
          <Box
            component="code"
            sx={{
              bgcolor: 'rgba(59,130,246,0.15)',
              color: '#93c5fd',
              px: 0.5,
              borderRadius: 0.5,
              fontSize: '0.8em',
              fontFamily: 'monospace',
            }}
          >
            {children}
          </Box>
        ),
        blockquote: ({ children }) => (
          <Box sx={{ borderLeft: '3px solid', borderColor: '#3b82f6', pl: 1.5, my: 1, color: 'text.secondary' }}>
            {children}
          </Box>
        ),
        hr: () => <Box sx={{ my: 1.5, borderTop: '1px solid', borderColor: 'divider' }} />,
      }}
    >
      {text}
    </ReactMarkdown>
  );
}

// A source with document/page/section/title/url/snippet all blank carries no
// citation information — skip it rather than showing a bare "Source N".
function hasSourceContent(source: KbSource): boolean {
  return Boolean(source.document || source.section || source.title || source.url || source.snippet || source.page);
}

function KbSourcesList({ kbSources }: { kbSources: KbSource[] }) {
  const sourcesWithContent = kbSources.filter(hasSourceContent);
  if (sourcesWithContent.length === 0) return null;

  return (
    <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
        <BookOpen size={12} color="#64748b" />
        <Typography
          variant="caption"
          sx={{ fontWeight: 600, color: 'text.disabled', textTransform: 'uppercase', letterSpacing: '0.08em' }}
        >
          Knowledge Base Sources
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        {sourcesWithContent.map((source, idx) => {
          const label =
            source.title ||
            source.document ||
            source.url ||
            `Source ${idx + 1}`;
          const locationParts = [
            source.section ? `§ ${source.section}` : null,
            source.page != null && source.page !== '' ? `p.${source.page}` : null,
          ].filter(Boolean);

          return (
            <Typography key={idx} variant="caption" sx={{ color: 'text.secondary', lineHeight: 1.4 }}>
              {source.url ? (
                <Link href={source.url} target="_blank" rel="noopener noreferrer" sx={{ color: '#60a5fa' }}>
                  {label}
                </Link>
              ) : (
                label
              )}
              {locationParts.length > 0 ? ` (${locationParts.join(', ')})` : ''}
              {source.snippet ? ` — ${source.snippet}` : ''}
            </Typography>
          );
        })}
      </Box>
    </Box>
  );
}

export function ProtocolChat({
  protocols,
  kbSources,
  source = null,
  streamedProtocols,
  currentlyStreaming,
  isDone,
  isRefreshing = false,
  checkedProtocols,
  toggleProtocol,
  isActive,
  casesProcessed,
}: ProtocolChatProps) {
  const [time, setTime] = React.useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const bottomSentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll the nearest scrollable ancestor (HUD content Box) to reveal
    // new streamed content as it arrives.
    bottomSentinelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [streamedProtocols.length, currentlyStreaming.length]);

  if (!isActive) return null;

  // Empty state — system standby clock
  if (protocols.length === 0) {
    return (
      <Box>
        <Typography
          variant="caption"
          sx={{ display: 'block', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.08em', mb: 1 }}
        >
          System Standby
        </Typography>
        <Paper
          elevation={0}
          sx={{
            bgcolor: '#0d1b2e',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1.5,
            p: 2.5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
            textAlign: 'center',
          }}
        >
          {/* Clock */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography sx={{ fontSize: '1.75rem', fontWeight: 300, color: '#60a5fa', letterSpacing: '-0.02em' }}>
              {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Typography>
            <Box sx={{ borderLeft: '1px solid', borderColor: 'divider', pl: 1.5, textAlign: 'left' }}>
              <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.primary' }}>
                {time.toLocaleDateString(undefined, { weekday: 'long' })}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {time.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ width: '100%', height: '1px', bgcolor: 'divider' }} />

          <Box>
            <Typography sx={{ fontSize: '2rem', fontWeight: 600, color: 'text.primary', lineHeight: 1 }}>
              {casesProcessed}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.disabled', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Cases Processed Today
            </Typography>
          </Box>

          <Typography variant="caption" sx={{ color: 'text.disabled', fontStyle: 'italic' }}>
            Waiting for incident…
          </Typography>
        </Paper>
      </Box>
    );
  }

  // A single protocol entry means the backend returned one full KB markdown
  // answer rather than a flat checklist — render it as a document, not a
  // list of checkboxes (checking off an arbitrary line of prose makes no sense).
  const isSingleBlob = protocols.length === 1;

  // Header must reflect provenance: only a real /v1/kb/chat/completions
  // answer may be presented as "Knowledge Base Response".
  const headerLabel =
    source === 'echo'
      ? 'Incident Notes — KB Unreachable'
      : source === 'fallback'
        ? isSingleBlob ? 'Local Protocol — Fallback' : 'Protocol Checklist — Local Fallback'
        : isSingleBlob ? 'Knowledge Base Response' : 'Protocol Checklist';
  const isNonKbSource = source === 'fallback' || source === 'echo';

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            color: isNonKbSource ? '#f59e0b' : 'text.secondary',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          {headerLabel}
        </Typography>
        {isRefreshing && (
          <Typography variant="caption" sx={{ color: 'text.disabled', fontStyle: 'italic', ml: 'auto', mr: 1 }}>
            Updating…
          </Typography>
        )}
        {(!isDone || isRefreshing) && (
          <Box sx={{ position: 'relative', width: 8, height: 8 }}>
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                bgcolor: '#3b82f6',
                opacity: 0.75,
                animation: 'ping-fast 0.8s cubic-bezier(0, 0, 0.2, 1) infinite',
              }}
            />
            <Box sx={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', bgcolor: '#3b82f6' }} />
          </Box>
        )}
      </Box>

      <Paper
        elevation={0}
        className="hud-scrollbar"
        sx={{
          bgcolor: '#0d1b2e',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.5,
          p: 1.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
        }}
      >
        {isSingleBlob ? (
          <KbMarkdownDocument text={streamedProtocols[0] ?? protocols[0]} />
        ) : (
          streamedProtocols.map((protocol, idx) => {
            const isChecked = checkedProtocols.has(idx);
            return (
              <Box
                key={idx}
                sx={{
                  display: 'flex',
                  gap: 1,
                  alignItems: 'flex-start',
                }}
              >
                <Checkbox
                  className="protocol-check"
                  checked={isChecked}
                  size="small"
                  onChange={() => toggleProtocol(idx)}
                  sx={{
                    p: 0,
                    mt: 0.25,
                    flexShrink: 0,
                    color: 'text.disabled',
                    '&.Mui-checked': { color: '#3b82f6' },
                  }}
                />
                <ProtocolMarkdown text={protocol} />
              </Box>
            );
          })
        )}

        {/* Currently streaming item (checklist mode only) */}
        {!isSingleBlob && currentlyStreaming && (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
            <Checkbox
              size="small"
              disabled
              sx={{ p: 0, mt: 0.25, flexShrink: 0, color: 'text.disabled' }}
            />
            <Typography variant="body2" sx={{ color: 'text.primary', lineHeight: 1.5 }}>
              {currentlyStreaming}
              <Box
                component="span"
                sx={{
                  display: 'inline-block',
                  width: 6,
                  height: 14,
                  ml: 0.5,
                  bgcolor: '#3b82f6',
                  verticalAlign: 'middle',
                  animation: 'blink 1s step-end infinite',
                  '@keyframes blink': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0 } },
                }}
              />
            </Typography>
          </Box>
        )}

        {isDone && kbSources && kbSources.length > 0 && <KbSourcesList kbSources={kbSources} />}
        {/* Sentinel: scrollIntoView() on this div auto-scrolls the HUD */}
        <div ref={bottomSentinelRef} style={{ height: 0 }} />
      </Paper>
    </Box>
  );
}
