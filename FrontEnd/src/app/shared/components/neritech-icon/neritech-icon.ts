import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** SVG icons aligned to UI-MASTER-001 / Tabler stroke convention.
 * New names must be approved in the shared icon inventory.
 */
export type NeriTechIconName =
  | 'home' | 'users' | 'settings' | 'search' | 'alert-circle'
  | 'check-circle' | 'info-circle' | 'wifi-off' | 'file-search'
  | 'lock' | 'loader' | 'eye' | 'eye-off' | 'calendar' | 'arrow-up-right'
  | 'trend-up' | 'trend-down' | 'currency-dollar' | 'plus' | 'trash' | 'edit'
  | 'mail' | 'send' | 'message-circle' | 'clock' | 'check'
  | 'gift' | 'shopping-cart' | 'clipboard-list' | 'calendar-event' | 'tool';

@Component({
  selector: 'nt-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
      [attr.width]="size" [attr.height]="size" [attr.aria-hidden]="label ? null : 'true'"
      [attr.role]="label ? 'img' : null" [attr.aria-label]="label || null"
      fill="none" stroke="currentColor" stroke-width="1.75"
      stroke-linecap="round" stroke-linejoin="round">
      @switch (name) {
        @case ('home') {
          <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/>
        }
        @case ('users') {
          <circle cx="9" cy="7" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6m2 11v-2a6 6 0 0 0-3-5.2"/>
        }
        @case ('settings') {
          <circle cx="12" cy="12" r="3"/><path d="M10 2h4l.8 2.3 2 .9 2.2-1 2.8 2.8-1 2.2.9 2L24 12l-2.3.8-.9 2 1 2.2-2.8 2.8-2.2-1-2 .9L14 22h-4l-.8-2.3-2-.9-2.2 1-2.8-2.8 1-2.2-.9-2L0 12l2.3-.8.9-2-1-2.2L5 4.2l2.2 1 2-.9z" transform="translate(1 1) scale(.9167)"/>
        }
        @case ('search') {
          <circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>
        }
        @case ('alert-circle') {
          <circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5m0 3v.5"/>
        }
        @case ('check-circle') {
          <circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>
        }
        @case ('info-circle') {
          <circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.2"/>
        }
        @case ('wifi-off') {
          <path d="m3 3 18 18M2 9a16 16 0 0 1 5-2.1m4-1a16 16 0 0 1 11 3M5 12a11 11 0 0 1 5-2m3-.1a11 11 0 0 1 6 2M9 16a5 5 0 0 1 6 0M12 20h.01"/>
        }
        @case ('file-search') {
          <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M13 3l5 5h-5V3M18 8v4"/><circle cx="16" cy="17" r="3"/><path d="m18 19 3 3"/>
        }
        @case ('lock') {
          <rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>
        }
        @case ('loader') {
          <circle cx="12" cy="12" r="9" opacity=".22"/><path d="M12 3a9 9 0 0 1 9 9"/>
        }
        @case ('eye') {
          <path d="M2 12s3.6-6 10-6s10 6 10 6s-3.6 6-10 6s-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>
        }
        @case ('eye-off') {
          <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.8 10.8 0 0 0 3.7-.7"/>
        }
        @case ('calendar') {
          <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h2m4 0h2"/>
        }
        @case ('arrow-up-right') {
          <path d="M7 17 17 7M7 7h10v10"/>
        }
        @case ('trend-up') {
          <path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>
        }
        @case ('trend-down') {
          <path d="m3 7 6 6 4-4 8 8m-6 0h6v-6"/>
        }
        @case ('currency-dollar') {
          <path d="M12 2v20m5-15.5C16 5 14.5 4 12 4S7 5.5 7 8s2 3.5 5 4 5 1.5 5 4-2 4-5 4-5-1-5-2.5"/>
        }
        @case ('plus') {
          <path d="M12 5v14M5 12h14"/>
        }
        @case ('trash') {
          <path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/>
        }
        @case ('edit') {
          <path d="m4 16.5-.8 4.3 4.3-.8L19.7 7.8a2.1 2.1 0 0 0-3-3L4 16.5Z"/><path d="m14.8 6.8 3 3"/>
        }
        @case ('mail') {
          <rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>
        }
        @case ('send') {
          <path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>
        }
        @case ('message-circle') {
          <path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9.5 9.5 0 0 1-4-.9L3 21l1.7-4A8.5 8.5 0 1 1 20.5 11.5Z"/>
        }
        @case ('clock') {
          <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
        }
        @case ('check') {
          <path d="m5 12 4 4L19 6"/>
        }
        @case ('gift') {
          <rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8H7.5a2.5 2.5 0 1 1 2.4-3.2L12 8Zm0 0h4.5a2.5 2.5 0 1 0-2.4-3.2L12 8Z"/>
        }
        @case ('shopping-cart') {
          <circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M3 4h2l2.5 11h11l2-8H6"/>
        }
        @case ('clipboard-list') {
          <rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1ZM9 10h6m-6 4h6m-6 4h4"/>
        }
        @case ('calendar-event') {
          <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-11 4h4v4h-4z"/>
        }
        @case ('tool') {
          <path d="M14.5 6.5a5 5 0 0 0-6.3 6.3L3 18a2.1 2.1 0 0 0 3 3l5.2-5.2a5 5 0 0 0 6.3-6.3l-3 3-3-3 3-3Z"/>
        }
      }
    </svg>
  `,
  styles: [`:host{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0}
svg{display:block;flex:none}
`],
})
export class NeriTechIcon {
  @Input() name: NeriTechIconName = 'info-circle';
  @Input() size = 20;
  /** Label only for meaningful icons; decorative icons are hidden from AT. */
  @Input() label = '';
}
