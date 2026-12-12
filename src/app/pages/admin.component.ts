import { Component, inject, signal, OnInit } from '@angular/core';
import { Api, Listing } from '../api.service';

@Component({
  
  template: `
  <h1>Listings waiting for approval</h1>
  @for (l of items(); track l.id) {
    <div class="line">
      <span class="who">@if (l.images[0]; as im) { <img [src]="im.thumb" alt="" width="96" height="72" loading="lazy" /> }
        <span><b>{{ l.title }}</b><br><span class="muted">{{ l.city }} · ₹{{ l.price_day }}/day · deposit ₹{{ l.deposit }}</span></span></span>
      <span><button class="btn" (click)="act(l.id, 'approve')">Approve</button>
        <button class="btn ghost" (click)="act(l.id, 'reject')">Reject</button></span>
    </div>
  } @empty { <p class="empty">Nothing to review.</p> }`,
})
export class AdminComponent implements OnInit {
  api = inject(Api); items = signal<Listing[]>([]);
  ngOnInit() { this.load(); }
  load() { this.api.pending().subscribe(r => this.items.set(r)); }
  act(id: number, a: 'approve' | 'reject') { this.api.review(id, a).subscribe(() => this.load()); }
}
