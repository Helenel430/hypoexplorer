import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './hubGuideCard.css';

interface HubGuideCardProps {
  title: string;
  description: string;
  target: string;
  fallbackTarget?: string;
  fallbackDescription?: string;
  step: number;
  count: number;
  onClose: () => void;
  children?: ReactNode;
}

export default function HubGuideCard({
  title, description, target, fallbackTarget, fallbackDescription, step, count, onClose, children,
}: HubGuideCardProps) {
  const headingId = useId();
  const progressId = useId();
  const card = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const find = () => setAnchor(document.querySelector<HTMLElement>(target)
      ?? (fallbackTarget ? document.querySelector<HTMLElement>(fallbackTarget) : null));
    const observer = new MutationObserver(find);
    const root = document.getElementById('root');
    if (root) observer.observe(root, { childList: true, subtree: true, attributeFilter: ['hidden'] });
    find();
    return () => observer.disconnect();
  }, [target, fallbackTarget]);

  useLayoutEffect(() => {
    const element = card.current;
    if (!element || !anchor) return;
    anchor.dataset.tutorialHighlight = '';

    const initial = anchor.getBoundingClientRect();
    if (initial.top < 0 || initial.bottom > window.innerHeight || initial.left < 0 || initial.right > window.innerWidth) {
      anchor.scrollIntoView({ block: 'center', inline: 'nearest' });
    }

    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = element;
      const gap = 15;
      const inset = 12;
      const below = rect.bottom + gap;
      const above = rect.top - height - gap;
      const maxTop = Math.max(inset, window.innerHeight - height - inset);
      const left = Math.max(inset, Math.min(rect.right - width, window.innerWidth - width - inset));
      const offscreen = rect.bottom < 0 || rect.top > window.innerHeight;
      let placement = 'docked';
      let top = maxTop;
      if (!offscreen && below <= maxTop) {
        placement = 'below';
        top = below;
      } else if (!offscreen && above >= inset) {
        placement = 'above';
        top = above;
      }
      const pointer = Math.max(16, Math.min(rect.left + rect.width / 2 - left, width - 16));
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.style.setProperty('--guide-pointer', `${pointer}px`);
      element.dataset.placement = placement;
    };

    const resize = new ResizeObserver(place);
    resize.observe(anchor);
    resize.observe(element);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    place();
    heading.current?.focus({ preventScroll: true });

    return () => {
      delete anchor.dataset.tutorialHighlight;
      resize.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [anchor]);

  if (!anchor) return null;
  return createPortal(
    <aside className="hub-guide-card" ref={card} aria-labelledby={headingId}>
      <div className="hub-guide-heading">
        <div>
          <div className="hub-guide-progress" id={progressId}>Step {step + 1} of {count}</div>
          <h2 className="hub-guide-title" id={headingId} ref={heading} tabIndex={-1} aria-describedby={progressId}>{title}</h2>
        </div>
        <button type="button" className="hub-guide-close" aria-label="Close guide" onClick={onClose}>×</button>
      </div>
      <p className="hub-guide-body">{anchor.matches(target) ? description : fallbackDescription ?? description}</p>
      {children && <div className="hub-guide-actions">{children}</div>}
    </aside>,
    document.body,
  );
}
