import { afterNextRender, Component, computed, ElementRef, input, OnDestroy, signal, viewChild } from '@angular/core';
import { NAME_FONTS } from './name-fonts';
import { Design, INKS, Sticker, VisitorStickerComponent } from './visitor-sticker.component';

interface Wall { stickers: Sticker[]; mine: number | null }
interface Point { x: number; y: number }

function stickerLayout(page: HTMLElement, screen: HTMLElement) {
  const { width, height } = page.getBoundingClientRect();
  const glass = screen.getBoundingClientRect();
  const gap = 8;
  // Half extents of the 1.62:1 label, rounded up to cover either direction of the 11° tilt.
  const availableWidth = (Math.max(glass.left, width - glass.right) - gap - 1) / 1.12;
  const availableHeight = (Math.max(glass.top, height - glass.bottom) - gap - 1) / .82;
  const preferred = Math.max(100, Math.min(width * .13, height * .23, 184));
  const size = Math.floor(Math.min(preferred, Math.max(availableWidth, availableHeight), width / 1.12, height / .82));
  if (size < 1) return null;

  const halfWidth = size * .56;
  const halfHeight = size * .41;
  const left = glass.left - halfWidth - gap;
  const right = glass.right + halfWidth + gap;
  const top = glass.top - halfHeight - gap;
  const bottom = glass.bottom + halfHeight + gap;

  function fit(point: Point, dx = 0, dy = 0): Point {
    let x = Math.max(halfWidth, Math.min(width - halfWidth, point.x * width + dx));
    let y = Math.max(halfHeight, Math.min(height - halfHeight, point.y * height + dy));
    if (x > left && x < right && y > top && y < bottom) {
      // Arrow keys can cross the glass in one step. Pointer input snaps to the closest free edge.
      const candidates = [
        { x: left, y, distance: dx < 0 ? 0 : x - left },
        { x: right, y, distance: dx > 0 ? 0 : right - x },
        { x, y: top, distance: dy < 0 ? 0 : y - top },
        { x, y: bottom, distance: dy > 0 ? 0 : bottom - y },
      ].filter(p => p.x >= halfWidth && p.x <= width - halfWidth &&
                    p.y >= halfHeight && p.y <= height - halfHeight);
      const nearest = candidates.sort((a,b) => a.distance - b.distance)[0];
      x = nearest.x;
      y = nearest.y;
    }
    return { x: x / width, y: y / height };
  }
  return { size, fit };
}

@Component({
  selector: 'app-sticker-wall',
  imports: [VisitorStickerComponent],
  templateUrl: './sticker-wall.component.html',
  styleUrl: './sticker-wall.component.css',
})
export class StickerWallComponent implements OnDestroy {
  readonly page = input.required<HTMLElement>();
  private readonly layout = signal<ReturnType<typeof stickerLayout>>(null);
  private observer?: ResizeObserver;
  readonly stickerSize = computed(() => this.layout()?.size ?? 0);
  readonly placed = computed(() => {
    const layout = this.layout();
    return layout ? this.stickers().map(sticker => ({ ...sticker, ...layout.fit(sticker) })) : [];
  });
  readonly fonts = NAME_FONTS;
  readonly inks = INKS;
  readonly fontsReady = signal(false);
  readonly stickers = signal<Sticker[]>([]);
  readonly mine = signal<number | null>(null);
  readonly visible = signal(true);
  readonly design = signal<Design>({ name: '', color: 0, font: 2 });
  private readonly target = signal({ x: .22, y: .4 });
  readonly position = computed(() => this.layout()?.fit(this.target()) ?? this.target());
  readonly placing = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly status = signal('');
  readonly online = signal(false);
  private readonly designer = viewChild.required<ElementRef<HTMLDialogElement>>('designer');
  private readonly placement = viewChild.required<ElementRef<HTMLDialogElement>>('placement');
  private readonly surface = viewChild<ElementRef<HTMLElement>>('surface');
  private readonly launcher = viewChild<ElementRef<HTMLButtonElement>>('launcher');
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');
  private readonly timer = window.setInterval(() => {
    if (!document.hidden && !this.saving()) void this.refresh();
  }, 30000);
  private revision = 0;

  constructor() {
    afterNextRender(() => {
      const page = this.page();
      const screen = page.querySelector<HTMLElement>('.crt-screen')!;
      this.observer = new ResizeObserver(() => this.layout.set(stickerLayout(page, screen)));
      this.observer.observe(page);
      this.observer.observe(screen);
    });
    void this.refresh();
    void Promise.allSettled(NAME_FONTS.map(font =>
      document.fonts.load(font.weight + ' 48px "' + font.family + '"'),
    )).then(() => this.fontsReady.set(true));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    clearInterval(this.timer);
  }

  private showWall(wall: Wall): void {
    this.stickers.set(wall.stickers);
    this.mine.set(wall.mine);
    this.online.set(true);
    if (wall.mine && !this.saving()) {
      this.designer().nativeElement.close();
      this.placement().nativeElement.close();
      this.placing.set(false);
    }
  }

  async refresh(): Promise<void> {
    const revision = ++this.revision;
    try {
      const response = await fetch('/api/stickers');
      if (!response.ok) throw Error();
      const wall: Wall = await response.json();
      if (revision === this.revision) this.showWall(wall);
    } catch {
      if (revision === this.revision) this.online.set(false);
    }
  }

  edit(): void {
    this.placement().nativeElement.close();
    this.placing.set(false);
    this.error.set('');
    this.designer().nativeElement.showModal();
  }

  update(changes: Partial<Design>): void {
    this.design.update(current => ({ ...current, ...changes }));
  }

  place(event: Event): void {
    event.preventDefault();
    if (!this.design().name.trim()) return;
    this.designer().nativeElement.close();
    this.visible.set(true);
    this.placing.set(true);
    this.placement().nativeElement.showModal();
    requestAnimationFrame(() => this.surface()?.nativeElement.focus());
  }

  move(event: PointerEvent): void {
    if (this.saving() || !event.isPrimary) return;
    const surface = this.surface()!.nativeElement;
    if (event.type === 'pointerdown') surface.setPointerCapture(event.pointerId);
    if (!surface.hasPointerCapture(event.pointerId)) return;
    const bounds = surface.getBoundingClientRect();
    this.target.set({ x: event.clientX / bounds.width, y: event.clientY / bounds.height });
  }

  key(event: KeyboardEvent): void {
    if (this.saving()) return;
    if (event.key === 'Escape') return this.cancel();
    if (event.key === 'Enter' && event.target === this.surface()?.nativeElement) {
      event.preventDefault();
      void this.stick();
      return;
    }
    const step = event.shiftKey ? 30 : 6;
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const layout = this.layout();
    if (layout) this.target.set(layout.fit(this.position(), dx, dy));
  }

  cancel(): void {
    this.placement().nativeElement.close();
    this.placing.set(false);
    this.error.set('');
    requestAnimationFrame(() => this.launcher()?.nativeElement.focus());
  }

  async stick(): Promise<void> {
    if (this.saving() || this.mine() || !this.layout()) return;
    this.saving.set(true);
    this.revision++;
    this.error.set('');
    try {
      const response = await fetch('/api/stickers', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...this.design(), ...this.position() }),
      });
      const result = await response.json();
      if (response.status !== 201 && response.status !== 409) {
        this.error.set(result.error || 'Could not stick your hello. Try again.');
        return;
      }
      this.showWall(result);
      this.placement().nativeElement.close();
      this.placing.set(false);
      this.status.set(response.status === 201 ? 'Your hello is on the wall.' : 'You already left a sticker.');
      requestAnimationFrame(() => this.toggle()?.nativeElement.focus());
    } catch {
      this.error.set('Could not reach the wall. Try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
