import { Component, computed, input } from '@angular/core';
import { NAME_FONTS } from './name-fonts';

export const INKS = [
  ['Cherry', '#dc3123'], ['Tangerine', '#c34a10'], ['Mustard', '#966607'], ['Pine', '#24704c'],
  ['Cobalt', '#285ac4'], ['Violet', '#7844b9'], ['Berry', '#be326b'], ['Ink', '#242524'],
] as const;

export interface Design { name: string; color: number; font: number }
export interface Sticker extends Design { id: number; x: number; y: number; tilt: number }

const measure = document.createElement('canvas').getContext('2d')!;

@Component({
  selector: 'visitor-sticker',
  template: `
    <div class="paper" [style.background]="inks[design().color][1]" aria-hidden="true">
      <b>HELLO</b><span>my name is</span>
      <div class="signature">
        <span [style.font-family]="face().family" [style.font-weight]="face().weight"
          [style.font-size]="size() + 'cqw'">{{ design().name.trim() || 'Your name' }}</span>
      </div>
    </div>
  `,
  host: { role: 'img', '[attr.aria-label]': '"Hello, my name is " + design().name' },
  styles: `
    :host { display: block; container-type: inline-size; user-select: none; }
    .paper {
      display: grid; grid-template-rows: 24% 15% 53%;
      width: 100%; aspect-ratio: 1.62; overflow: hidden; border-radius: 5cqw;
      box-shadow: 0 1px 1px #0005, 0 4px 8px #0004, inset 0 1px 1px #ffffff42;
      color: #fffaf0; text-align: center;
    }
    b { align-self: end; font: 900 14cqw/.96 Arial, sans-serif; letter-spacing: .04em; }
    .paper > span { font: 5.3cqw/1.35 Arial, sans-serif; }
    .signature { display: grid; place-items: center; overflow: hidden; background: #faf6e9; color: #1a1b18; }
    .signature span { white-space: pre; line-height: 1.15; }
  `,
})
export class VisitorStickerComponent {
  readonly design = input.required<Design>();
  readonly fontsReady = input.required<boolean>();
  readonly inks = INKS;
  readonly face = computed(() => NAME_FONTS[this.design().font]);
  readonly size = computed(() => {
    this.fontsReady();
    measure.font = this.face().weight + ' 100px "' + this.face().family + '", serif';
    const bounds = measure.measureText(this.design().name.trim() || 'Your name');
    const width = Math.max(bounds.width, bounds.actualBoundingBoxLeft + bounds.actualBoundingBoxRight);
    const height = bounds.actualBoundingBoxAscent + bounds.actualBoundingBoxDescent;
    return Math.min(20, 8800 / width, 2460 / height);
  });
}
