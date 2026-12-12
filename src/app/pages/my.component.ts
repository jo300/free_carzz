import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { Api, Listing } from '../api.service';

@Component({
  imports: [RouterLink, DecimalPipe],
  template: `
  <h1>My bookings</h1>
  @for (b of made(); track b.id) {
    <div class="line"><span><b>{{ b.title }}</b> · {{ b.date_from }} → {{ b.date_to }}</span>
      <span>₹{{ b.rental + b.deposit | number }} <i class="tag {{ b.status }}">{{ b.status }}</i>
      @if (b.status === 'pending' || b.status === 'confirmed') { <button class="btn ghost" (click)="set(b.id, 'cancelled')">Cancel</button> }</span></div>
  } @empty { <p class="empty">No bookings yet. <a routerLink="/">Find a vehicle</a></p> }

  @if (api.isOwner()) {
    <h1>Requests for my vehicles</h1>
    @for (b of received(); track b.id) {
      <div class="line"><span><b>{{ b.title }}</b> · {{ b.customer_name }} · {{ b.date_from }} → {{ b.date_to }}</span>
        <span>You earn ₹{{ b.rental - b.commission | number }} <i class="tag {{ b.status }}">{{ b.status }}</i>
        @if (b.status === 'pending') { <button class="btn" (click)="set(b.id, 'confirmed')">Confirm</button>
          <button class="btn ghost" (click)="set(b.id, 'rejected')">Decline</button> }
        @if (b.status === 'confirmed') { <button class="btn ghost" (click)="set(b.id, 'completed')">Mark returned</button> }</span></div>
    } @empty { <p class="empty">No requests yet.</p> }

    <h1>My listings</h1>
    @for (l of listings(); track l.id) {
      <div class="line"><span><b>{{ l.title }}</b> · {{ l.city }}</span>
        <span><i class="tag {{ l.status }}">{{ l.status }}</i>
        @if (l.status !== 'archived') { <button class="btn ghost" (click)="del(l.id)">Remove</button> }</span></div>
    } @empty { <p class="empty">Nothing listed. <a routerLink="/new">Add your first vehicle</a></p> }
  }`,
})
export class MyComponent implements OnInit {
  api = inject(Api);
  made = signal<any[]>([]); received = signal<any[]>([]); listings = signal<Listing[]>([]);
  ngOnInit() {
    this.load();
    if (this.api.isOwner()) this.api.mine().subscribe(l => this.listings.set(l));
  }
  load() { this.api.bookings().subscribe(r => { this.made.set(r.made); this.received.set(r.received); }); }
  set(id: number, s: string) { this.api.setBooking(id, s).subscribe(() => this.load()); }
  del(id: number) { this.api.remove(id).subscribe(() => this.api.mine().subscribe(l => this.listings.set(l))); }
}
