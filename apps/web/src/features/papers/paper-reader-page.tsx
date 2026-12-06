import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useRouter } from '@tanstack/react-router';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Document, Page, pdfjs } from 'react-pdf';
import { refreshQueries } from '../../api/refresh-queries.js';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { Markdown } from '../../components/markdown.js';
import { Button } from '../../components/ui/button.js';
import { Input } from '../../components/ui/input.js';
import { useTutorSidebar } from '../tutor/tutor-sidebar.js';
import { PaperAiPrompt } from './paper-ai-prompt.js';
import { PaperGuidePanel } from './paper-guide-panel.js';
import { paperQueryOptions, papersQueryOptions } from './queries.js';

const Route = getRouteApi('/papers/$paperId');
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function LazyPage({
  pageNumber,
  width,
  aspectRatio,
  recordAspect,
}: {
  pageNumber: number;
  width: number;
  aspectRatio: number;
  recordAspect: (page: number, ratio: number) => void;
}) {
  const [visible, setVisible] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible(entries[0]?.isIntersecting ?? false);
      },
      { rootMargin: '500px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={host}
      className="relative mx-auto mb-5 overflow-hidden shadow-md"
      style={{ width, height: width * aspectRatio }}
    >
      {visible ? (
        <Page
          pageNumber={pageNumber}
          width={width}
          onLoadSuccess={(page) => {
            const viewport = page.getViewport({ scale: 1 });
            recordAspect(pageNumber, viewport.height / viewport.width);
          }}
          renderTextLayer
          renderAnnotationLayer
          loading={null}
          suspense={false}
        />
      ) : null}
    </div>
  );
}

const writesByPaper = new Map<string, Promise<void>>();

export function PaperReaderPage() {
  const { paperId } = Route.useParams();
  const router = useRouter();
  const navigatingAway = useRef(false);
  useEffect(() => {
    const before = router.subscribe('onBeforeNavigate', (event) => {
      navigatingAway.current = event.pathChanged;
    });
    const resolved = router.subscribe('onResolved', () => {
      navigatingAway.current = false;
    });
    return () => {
      before();
      resolved();
    };
  }, [router]);
  const { from, activity, courseId } = Route.useSearch();
  const { data } = useSuspenseQuery(paperQueryOptions(paperId));
  const queryClient = useQueryClient();
  const tutor = useTutorSidebar();
  const [pageCount, setPageCount] = useState(0);
  const [pageAspectRatios, setPageAspectRatios] = useState<Record<number, number>>({});
  const recordAspect = useCallback((page: number, ratio: number) => {
    setPageAspectRatios((previous) =>
      previous[page] === ratio ? previous : { ...previous, [page]: ratio },
    );
  }, []);
  const [pageWidth, setPageWidth] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const [pageNumber, setPageNumber] = useState(data.progress?.lastPage ?? 1);
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const fitZoom = Math.max(
    10,
    Math.min(
      100,
      Math.floor(((pageHeight - 16) / (pageWidth * (pageAspectRatios[1] ?? Math.SQRT2))) * 100),
    ),
  );
  const zoom = manualZoom ?? (pageWidth > 0 && pageHeight > 0 ? fitZoom : 100);
  const [guideChoice, setGuideChoice] = useState<boolean | null>(null);
  const [sideBySide, setSideBySide] = useState(false);
  const guideOpen = guideChoice ?? sideBySide;
  const [pdfError, setPdfError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<{
    text: string;
    page: number;
    rect: { left: number; top: number; bottom: number; width: number };
  } | null>(null);
  const [askTutorPosition, setAskTutorPosition] = useState<{ left: number; top: number } | null>(
    null,
  );
  const reader = useRef<HTMLElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const askTutorButton = useRef<HTMLButtonElement>(null);
  const progressCreated = useRef(Boolean(data.progress));
  const pendingSave = useRef<(() => void) | undefined>(undefined);
  const savedPage = useRef(data.progress?.lastPage);
  const initialPage = useRef(data.progress?.lastPage ?? 1);
  const initialScrollDone = useRef(false);
  const boundedPage = Math.max(1, Math.min(pageNumber, pageCount || Number.MAX_SAFE_INTEGER));

  useLayoutEffect(() => {
    const element = viewer.current;
    const frame = reader.current;
    if (!element || !frame) return;
    const updatePageSize = () => {
      setSideBySide(frame.clientWidth >= 768);
      setPageWidth(Math.max(1, element.clientWidth));
      setPageHeight(element.clientHeight);
    };
    updatePageSize();
    const resizeObserver = new ResizeObserver(updatePageSize);
    resizeObserver.observe(element);
    resizeObserver.observe(frame);
    return () => resizeObserver.disconnect();
  }, []);

  useLayoutEffect(() => {
    const button = askTutorButton.current;
    if (!selected || !button) return;
    const { width, height } = button.getBoundingClientRect();
    const aboveTop = selected.rect.top - height - 8;
    const top = aboveTop >= 8 ? aboveTop : selected.rect.bottom + 8;
    const maxTop = Math.max(8, window.innerHeight - height - 8);
    setAskTutorPosition({
      left: Math.max(
        8,
        Math.min(
          selected.rect.left + selected.rect.width / 2 - width / 2,
          window.innerWidth - width - 8,
        ),
      ),
      top: Math.min(top, maxTop),
    });
  }, [selected]);

  useEffect(() => {
    const save = () => {
      const write = (writesByPaper.get(paperId) ?? Promise.resolve())
        .then(async () => {
          if (boundedPage === savedPage.current) return;
          const response = await apiFetch(`/api/papers/${encodeURIComponent(paperId)}/progress`, {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ lastPage: boundedPage }),
          });
          if (!response.ok) return;
          savedPage.current = boundedPage;
          void refreshQueries(queryClient, { queryKey: paperQueryOptions(paperId).queryKey });
          if (!progressCreated.current) {
            progressCreated.current = true;
            void refreshQueries(queryClient, { queryKey: papersQueryOptions().queryKey });
          }
        })
        .catch(() => {
          /* A later page change retries this optional position update. */
        });
      writesByPaper.set(paperId, write);
      void write.then(() => {
        if (writesByPaper.get(paperId) === write) writesByPaper.delete(paperId);
      });
    };
    pendingSave.current =
      boundedPage !== (savedPage.current ?? initialPage.current) || writesByPaper.has(paperId)
        ? save
        : undefined;
    const timeout = window.setTimeout(() => {
      pendingSave.current = undefined;
      save();
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [boundedPage, paperId, queryClient]);

  useEffect(
    () => () => {
      pendingSave.current?.();
      pendingSave.current = undefined;
    },
    [],
  );

  useEffect(() => {
    tutor.setContext({
      page: 'paper',
      paperId,
      pageNumber: boundedPage,
      pageLabel: `${data.paper.title} · page ${boundedPage} of ${pageCount || '?'}`,
      allowed: true,
      enabled: false,
    });
    return () => tutor.clearContext();
  }, [boundedPage, data.paper.title, pageCount, paperId, tutor.setContext, tutor.clearContext]);

  useEffect(() => {
    if (tutor.isOpen) setGuideChoice(false);
  }, [tutor.isOpen]);

  const updatePageFromScroll = useCallback(() => {
    const element = viewer.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top;
    const pages = element.querySelector('.react-pdf__Document')?.children;
    if (!pages?.length || navigatingAway.current) return;
    let low = 0;
    let high = pages.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (pages[middle].getBoundingClientRect().bottom > top + 32) high = middle;
      else low = middle + 1;
    }
    const nextPage = Number(pages[low].getAttribute('data-page'));
    if (nextPage > 0) setPageNumber(nextPage);
  }, []);

  useEffect(() => {
    const element = viewer.current;
    if (!element) return;
    element.addEventListener('scroll', updatePageFromScroll, { passive: true });
    return () => element.removeEventListener('scroll', updatePageFromScroll);
  }, [updatePageFromScroll]);

  useEffect(() => {
    if (pageCount === 0 || initialScrollDone.current) return;
    initialScrollDone.current = true;
    window.requestAnimationFrame(() => {
      viewer.current
        ?.querySelector(`[data-page="${Math.max(1, Math.min(initialPage.current, pageCount))}"]`)
        ?.scrollIntoView({ block: 'start' });
    });
  }, [pageCount]);

  const onSelection = () => {
    const selection = window.getSelection();
    const text = selection?.toString().trim() ?? '';
    const anchor = selection?.anchorNode;
    const node = anchor instanceof Element ? anchor : anchor?.parentElement;
    if (!text || text.length > 2000 || !node?.closest('.react-pdf__Page__textContent')) {
      setSelected(null);
      return;
    }
    const rect = selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : null;
    if (rect) {
      setSelected({
        text,
        page: Number(node.closest('[data-page]')?.getAttribute('data-page')) || boundedPage,
        rect: {
          left: rect.left,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
        },
      });
      setAskTutorPosition(null);
    }
  };

  const original = data.originalUrl;
  const file = `/api/papers/${encodeURIComponent(paperId)}/pdf?retry=${retry}`;
  const pageSlots = useMemo(
    () => Array.from({ length: pageCount }, (_, index) => index + 1),
    [pageCount],
  );

  return (
    <section ref={reader} className="@container/paper flex min-h-0 w-full min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b bg-background px-4 py-1 @min-[42rem]/paper:flex-nowrap">
        {from ? (
          <Button asChild variant="ghost" size="sm">
            <Link
              aria-label="Back to session"
              to="/session/$id"
              params={{ id: from }}
              search={activity ? { activity } : {}}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Session
            </Link>
          </Button>
        ) : (
          <Button asChild variant="ghost" size="sm">
            {courseId ? (
              <Link aria-label="Back to Course" to="/courses/$courseId" params={{ courseId }}>
                <ArrowLeft aria-hidden="true" className="size-4" />
                Course
              </Link>
            ) : (
              <Link aria-label="Back to Courses" to="/courses">
                <ArrowLeft aria-hidden="true" className="size-4" />
                Courses
              </Link>
            )}
          </Button>
        )}
        <div className="flex min-w-0 flex-1 basis-32 items-center gap-2">
          <h1 className="min-w-0 truncate text-sm font-semibold">
            <Markdown inline>{data.paper.title}</Markdown>
          </h1>
          <p className="hidden shrink-0 text-sm text-muted-foreground @min-[56rem]/paper:inline">
            <Markdown inline>{data.paper.authors}</Markdown> · {data.paper.year} · ~
            {data.paper.est_minutes} min
          </p>
        </div>
        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom out"
            onClick={() => setManualZoom(Math.max(10, zoom - 10))}
          >
            <Minus aria-hidden="true" className="size-4" />
          </Button>
          <span className="w-9 text-center text-xs tabular-nums">{zoom}%</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom in"
            onClick={() => setManualZoom(Math.min(200, zoom + 10))}
          >
            <Plus aria-hidden="true" className="size-4" />
          </Button>
          <label htmlFor="paper-page" className="flex shrink-0 items-center gap-1 text-sm">
            <span className="sr-only">Page</span>
            <Input
              id="paper-page"
              aria-label="Go to page"
              className="h-8 w-14 px-1 text-center"
              type="number"
              min={1}
              max={pageCount || undefined}
              value={boundedPage}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (!Number.isInteger(next) || next < 1) return;
                const targetPage = pageCount > 0 ? Math.min(next, pageCount) : next;
                setPageNumber(targetPage);
                viewer.current
                  ?.querySelector(`[data-page="${targetPage}"]`)
                  ?.scrollIntoView({ block: 'start' });
              }}
            />
            of {pageCount || '…'}
          </label>
          <PaperAiPrompt
            paperId={paperId}
            title={data.paper.title}
            sourceUrl={original}
            page={boundedPage}
            selection={selected}
          />
          <Button
            variant={guideOpen ? 'secondary' : 'outline'}
            size="sm"
            aria-expanded={guideOpen}
            aria-controls="paper-guide"
            onClick={() => setGuideChoice(!guideOpen)}
          >
            Guide
          </Button>
        </div>
      </header>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden px-4 @min-[768px]/paper:flex-row">
        <section
          ref={viewer}
          onMouseUp={onSelection}
          aria-label="PDF reader"
          className={`min-h-0 min-w-0 flex-1 overflow-auto ${
            guideOpen ? 'hidden @min-[768px]/paper:block' : 'w-full'
          }`}
        >
          {pdfError ? (
            <div className="rounded-md border p-5">
              <p>The PDF could not be opened.</p>
              <Button
                variant="outline"
                onClick={() => {
                  setPdfError(false);
                  setPageCount(0);
                  setPageAspectRatios({});
                  setRetry((value) => value + 1);
                }}
              >
                Retry
              </Button>
              <a
                className="ml-3 cursor-pointer underline"
                href={original}
                target="_blank"
                rel="noreferrer"
              >
                Open original
              </a>
            </div>
          ) : (
            <Document
              key={retry}
              file={file}
              suspense={false}
              onLoadSuccess={async (document) => {
                const first = await document.getPage(1);
                const viewport = first.getViewport({ scale: 1 });
                recordAspect(1, viewport.height / viewport.width);
                setPageCount(document.numPages);
              }}
              onLoadError={() => setPdfError(true)}
              loading={<div className="aspect-[1/1.414] rounded bg-muted" />}
            >
              {pageSlots.map((page) => (
                <div key={page} data-page={page}>
                  <LazyPage
                    pageNumber={page}
                    width={(pageWidth * zoom) / 100}
                    recordAspect={recordAspect}
                    aspectRatio={pageAspectRatios[page] ?? pageAspectRatios[1] ?? Math.SQRT2}
                  />
                </div>
              ))}
            </Document>
          )}
        </section>
        <PaperGuidePanel
          open={guideOpen}
          onFocusCapture={() => setGuideChoice(true)}
          paperId={paperId}
          activity={activity}
          paper={data.paper}
          progress={data.progress}
          progressCreated={progressCreated}
        />
      </div>
      {selected && tutor.available ? (
        <Button
          ref={askTutorButton}
          className="fixed z-50"
          style={askTutorPosition ? askTutorPosition : { left: 8, top: 8, visibility: 'hidden' }}
          onClick={() => {
            setGuideChoice(false);
            tutor.openConversation({
              page: 'paper',
              paperId,
              pageNumber: boundedPage,
              selection: selected.text,
              pageLabel: `${data.paper.title} · page ${boundedPage} of ${pageCount || '?'} · selected passage`,
              allowed: true,
            });
            setSelected(null);
            setAskTutorPosition(null);
          }}
        >
          Ask tutor
        </Button>
      ) : null}
    </section>
  );
}
