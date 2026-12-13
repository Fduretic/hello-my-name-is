import { Component } from '@angular/core';
import { CRTScreenComponent } from './crt-screen.component';
import { DISPLAY_NAME } from './display-name.generated';
import { StickerWallComponent } from './sticker-wall.component';

@Component({
  selector: 'app-root',
  imports: [CRTScreenComponent, StickerWallComponent],
  template: `
    <div class="page" #page>
      <header class="masthead">
        <a class="wordmark" href="/" aria-label="Hello, stranger — home"><span class="brand-symbol" aria-hidden="true">✳</span> HELLO, STRANGER.</a>
        <app-sticker-wall [page]="page" />
      </header>
      <main aria-label="A televised introduction">
        <app-crt-screen [name]="name" />
      </main>
      <footer class="page-footer">
        <span>SOME CONNECTIONS START WITH A HELLO.</span>
      </footer>
    </div>
  `,
})
export class AppComponent { readonly name = DISPLAY_NAME; }
