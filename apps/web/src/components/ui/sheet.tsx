"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Dialog as SheetPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/10",
        className
      )}
      {...props}
    />
  )
}

type Swipe = {
  pointerId: number
  start: number
  crossStart: number
  lastPosition: number
  lastTime: number
  velocity: number
  offset: number | null
  reducedMotion: boolean
}

function SheetContent({
  className,
  children,
  open,
  onDismiss,
  side = "right",
  showCloseButton = true,
  showOverlay = true,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  "data-slot"?: string
  open: boolean
  onDismiss: () => void
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
  showOverlay?: boolean
}) {
  const [keepMounted, setKeepMounted] = React.useState(open)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const wasClosing = React.useRef(false)
  const openedAt = React.useRef(0)
  const returnFocus = React.useRef<HTMLElement | null>(null)
  const swipe = React.useRef<Swipe | null>(null)
  const horizontal = side === "left" || side === "right"
  const direction = side === "left" || side === "top" ? -1 : 1

  React.useLayoutEffect(() => {
    const node = contentRef.current
    if (open) {
      openedAt.current = performance.now()
      if (wasClosing.current && node && !node.contains(document.activeElement)) {
        node.focus({ preventScroll: true })
      }
      wasClosing.current = false
      setKeepMounted(true)
      return
    }
    if (!node) return
    wasClosing.current = true
    swipe.current = null
    node.removeAttribute("data-dragging")
    node.style.removeProperty("transform")
    const animations = node.getAnimations()
    if (animations.length === 0) {
      setKeepMounted(false)
      return
    }
    let closed = true
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (closed) setKeepMounted(false)
    })
    return () => {
      closed = false
    }
  }, [open])

  const position = (event: React.PointerEvent<HTMLDivElement>) =>
    horizontal ? event.clientX : event.clientY
  const crossPosition = (event: React.PointerEvent<HTMLDivElement>) =>
    horizontal ? event.clientY : event.clientX

  const startSwipe = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      event.pointerType !== "touch" ||
      !event.isPrimary ||
      swipe.current ||
      (event.target instanceof Element &&
        event.target.closest("button, input, textarea, select, [contenteditable], [role=slider]"))
    ) return
    const start = position(event)
    swipe.current = {
      pointerId: event.pointerId,
      start,
      crossStart: crossPosition(event),
      lastPosition: start,
      lastTime: event.timeStamp,
      velocity: 0,
      offset: null,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    }
  }

  const moveSwipe = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipe.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const node = event.currentTarget
    const at = position(event)
    const delta = (at - drag.start) * direction
    if (drag.offset === null) {
      const cross = Math.abs(crossPosition(event) - drag.crossStart)
      if (Math.max(Math.abs(delta), cross) < 8) return
      if (cross > Math.abs(delta)) {
        swipe.current = null
        return
      }
      if (drag.reducedMotion) {
        drag.offset = 0
      } else {
        const transform = getComputedStyle(node).transform
        const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform)
        drag.offset = (horizontal ? matrix.m41 : matrix.m42) * direction
        node.setAttribute("data-dragging", "")
      }
      node.setPointerCapture(event.pointerId)
    }
    drag.velocity = ((at - drag.lastPosition) * direction) / Math.max(1, event.timeStamp - drag.lastTime)
    drag.lastPosition = at
    drag.lastTime = event.timeStamp
    if (drag.reducedMotion) return
    const travel = drag.offset + delta
    const offset = (travel >= 0 ? travel : Math.max(-32, travel / 4)) * direction
    node.style.transform = horizontal
      ? `translate3d(${offset}px, 0, 0)`
      : `translate3d(0, ${offset}px, 0)`
  }

  const finishSwipe = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipe.current
    if (!drag || drag.pointerId !== event.pointerId) return
    swipe.current = null
    if (drag.offset === null) return
    const node = event.currentTarget
    const distance = (position(event) - drag.start) * direction
    const velocity = event.timeStamp - drag.lastTime <= 80 ? drag.velocity : 0
    const size = horizontal ? node.offsetWidth : node.offsetHeight
    if (
      event.type === "pointerup" &&
      (distance >= size * 0.3 || (distance >= 12 && velocity > 0.11))
    ) {
      onDismiss()
    } else {
      node.removeAttribute("data-dragging")
      node.style.removeProperty("transform")
    }
  }

  if (!open && !keepMounted) return null

  return (
    <SheetPortal forceMount>
      {showOverlay ? <SheetOverlay style={{ pointerEvents: open ? "auto" : "none" }} /> : null}
      <SheetPrimitive.Content
        {...props}
        ref={contentRef}
        inert={!open}
        data-motion-side={side}
        data-slot={props["data-slot"] ?? "sheet-content"}
        data-side={side}
        onPointerDown={startSwipe}
        onPointerDownOutside={(event) => {
          // Radix can dispatch the outside event on click, after that click has reopened us.
          if (!open || event.detail.originalEvent.timeStamp <= openedAt.current) event.preventDefault()
          props.onPointerDownOutside?.(event)
        }}
        onPointerMove={moveSwipe}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget) finishSwipe(event)
        }}
        onOpenAutoFocus={(event) => {
          returnFocus.current = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
          onOpenAutoFocus?.(event)
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event)
          if (event.defaultPrevented || !returnFocus.current?.isConnected) return
          event.preventDefault()
          returnFocus.current.focus({ preventScroll: true })
        }}
        className={cn(
          "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
          className
        )}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close data-slot="sheet-close" asChild>
            <Button
              variant="ghost"
              className="absolute top-3 right-3"
              size="icon-sm"
            >
              <XIcon
              />
              <span className="sr-only">Close</span>
            </Button>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
}
