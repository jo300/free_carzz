import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { Api, Listing } from '../api.service';

@Component({
  imports: [FormsModule, RouterLink, DecimalPipe],
  template: `
  <form class="search" (ngSubmit)="go(1)">
    <input name="q" [(ngModel)]="f.q" placeholder="What do you want to drive? e.g. Swift, Activa" />
    <input name="city" [(ngModel)]="f.city" placeholder="City" />
    <button class="btn">Search</button>
  </form>
  <div class="cols">
    <aside class="filters">
      <label>Type
        <select name="c" [(ngModel)]="f.category" (change)="go(1)">
          <option value="">All</option>
          @for (c of cats; track c) { <option>{{ c }}</option> }
        </select></label>
      <label>Price per day (₹)
        <span class="two"><input type="number" name="min" [(ngModel)]="f.min" placeholder="from" (change)="go(1)" />
        <input type="number" name="max" [(ngModel)]="f.max" placeholder="to" (change)="go(1)" /></span></label>
      <label>Sort
        <select name="s" [(ngModel)]="f.sort" (change)="go(1)">
          <option value="">Newest</option><option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option></select></label>
    </aside>
    <section>
      <p class="muted">{{ total() }} vehicles</p>
      @for (l of items(); track l.id; let i = $index) {
        <a class="row" [routerLink]="['/vehicle', l.id]">
          @if (l.images[0]; as im) {
            <img [src]="im.thumb" [alt]="l.title" width="240" height="180" [attr.loading]="i < 3 ? 'eager' : 'lazy'"
                 [attr.fetchpriority]="i === 0 ? 'high' : 'auto'" decoding="async" />
          } @else { <div class="noimg">No photo</div> }
          <div class="info">
            <h3>{{ l.title }}</h3>
            <p class="muted">{{ l.city }} · {{ l.category }}@if (l.year) { · {{ l.year }} }@if (l.fuel) { · {{ l.fuel }} }@if (l.transmission) { · {{ l.transmission }} }</p>
            <p class="muted">Deposit ₹{{ l.deposit | number }} (refundable)</p>
          </div>
          <div class="price">₹{{ l.price_day | number }}<small>/day</small>
            @if (l.price_week) { <small>₹{{ l.price_week | number }}/week</small> }</div>
        </a>
      } @empty {
        @if (!loading()) { <p class="empty">No vehicles match. Try another city or clear the price filter.</p> }
      }
      @if (loading()) { <p class="muted">Loading…</p> }
      @if (pages() > 1) {
        <div class="pager">
          <button class="btn ghost" [disabled]="page() <= 1" (click)="go(page() - 1)">Previous</button>
          <span>Page {{ page() }} of {{ pages() }}</span>
          <button class="btn ghost" [disabled]="page() >= pages()" (click)="go(page() + 1)">Next</button>
        </div>
      }
    </section>
  </div>`,
})
export class ListingsComponent implements OnInit {
  api = inject(Api);
  cats = ['Hatchback', 'Sedan', 'SUV', 'Luxury', 'Electric', 'Sports', 'Motorcycle', 'Scooter'];
  f: any = { q: '', city: '', category: '', min: null, max: null, sort: '' };
  items = signal<Listing[]>([]); total = signal(0); pages = signal(1); page = signal(1); loading = signal(true);
  ngOnInit() { this.go(1); }
  go(p: number) {
    this.loading.set(true); this.page.set(p);
    this.api.search({ ...this.f, page: p }).subscribe({
      next: r => { this.items.set(r.items); this.total.set(r.total); this.pages.set(r.pages); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }
}
