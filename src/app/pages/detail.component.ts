import { Component, inject, input, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { Api, Listing, Quote } from '../api.service';

@Component({
  imports: [FormsModule, DecimalPipe, RouterLink],
  template: `
  @if (l(); as v) {
  <div class="detail">
    <div>
      <img class="hero" [src]="v.images[sel()].url" [alt]="v.title" width="800" height="600" fetchpriority="high" />
      <div class="thumbs">
        @for (im of v.images; track im.url; let i = $index) {
          <img [src]="im.thumb" alt="" width="96" height="72" loading="lazy" [class.on]="i === sel()" (click)="sel.set(i)" />
        }
      </div>
      <h1>{{ v.title }}</h1>
      <p class="muted">{{ v.city }} · listed by {{ v.owner_name }}</p>
      <dl class="specs">
        <dt>Type</dt><dd>{{ v.category }}</dd>
        @if (v.brand) { <dt>Brand</dt><dd>{{ v.brand }}</dd> }
        @if (v.year) { <dt>Year</dt><dd>{{ v.year }}</dd> }
        @if (v.fuel) { <dt>Fuel</dt><dd>{{ v.fuel }}</dd> }
        @if (v.transmission) { <dt>Gearbox</dt><dd>{{ v.transmission }}</dd> }
        @if (v.seats) { <dt>Seats</dt><dd>{{ v.seats }}</dd> }
      </dl>
      <p class="desc">{{ v.description }}</p>
      @if (v.busy?.length) {
        <h3>Already booked</h3>
        @for (b of v.busy; track b.date_from) { <p class="muted">{{ b.date_from }} to {{ b.date_to }}</p> }
      }
    </div>
    <aside class="box">
      <div class="price">₹{{ v.price_day | number }}<small>/day</small></div>
      @if (v.price_week) { <p class="muted">₹{{ v.price_week | number }}/week</p> }
      @if (v.price_month) { <p class="muted">₹{{ v.price_month | number }}/month</p> }
      <label>Pickup <input type="date" [min]="today" [(ngModel)]="from" (change)="calc()" /></label>
      <label>Return <input type="date" [min]="from || today" [(ngModel)]="to" (change)="calc()" /></label>
      @if (q(); as x) {
        <table class="calc">
          <tr><td>Rental ({{ x.days }} days)</td><td>₹{{ x.rental | number }}</td></tr>
          <tr><td>Refundable deposit</td><td>₹{{ x.deposit | number }}</td></tr>
          <tr class="tot"><td>Total due</td><td>₹{{ x.total | number }}</td></tr>
        </table>
      }
      @if (msg()) { <p [class]="ok() ? 'ok' : 'err'">{{ msg() }}</p> }
      @if (api.user()) { <button class="btn wide" [disabled]="!q()" (click)="book()">Request booking</button> }
      @else { <a class="btn wide" routerLink="/login">Log in to book</a> }
    </aside>
  </div>
  } @else { <p class="muted">{{ err() || 'Loading…' }}</p> }`,
})
export class DetailComponent {
  id = input.required<string>();           // bound from the route
  api = inject(Api); router = inject(Router);
  l = signal<Listing | null>(null); q = signal<Quote | null>(null); sel = signal(0);
  msg = signal(''); ok = signal(false); err = signal('');
  from = ''; to = ''; today = new Date().toISOString().slice(0, 10);
  constructor() {
    effect(() => this.api.listing(+this.id()).subscribe({ next: l => this.l.set(l), error: () => this.err.set('This vehicle is no longer available.') }));
  }
  calc() {
    this.q.set(null); this.msg.set('');
    if (this.from && this.to && this.to > this.from)
      this.api.quote(+this.id(), this.from, this.to).subscribe({ next: q => this.q.set(q), error: e => this.msg.set(e.error?.error) });
  }
  book() {
    this.api.book({ listingId: +this.id(), from: this.from, to: this.to }).subscribe({
      next: () => { this.ok.set(true); this.msg.set('Request sent. The owner will confirm it.'); setTimeout(() => this.router.navigate(['/my']), 1200); },
      error: e => { this.ok.set(false); this.msg.set(e.error?.error || 'Booking failed'); },
    });
  }
}
