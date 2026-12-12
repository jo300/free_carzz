import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../api.service';

@Component({
  imports: [FormsModule],
  template: `
  <form class="card" (ngSubmit)="submit()">
    <h1>List a vehicle</h1>
    <label>Title <input name="title" [(ngModel)]="m.title" required placeholder="Maruti Swift VXi 2021" /></label>
    <div class="grid">
      <label>Type <select name="category" [(ngModel)]="m.category" required>
        @for (c of cats; track c) { <option>{{ c }}</option> }</select></label>
      <label>City <input name="city" [(ngModel)]="m.city" required /></label>
      <label>Brand <input name="brand" [(ngModel)]="m.brand" /></label>
      <label>Year <input name="year" type="number" [(ngModel)]="m.year" /></label>
      <label>Fuel <select name="fuel" [(ngModel)]="m.fuel"><option>Petrol</option><option>Diesel</option><option>Electric</option><option>CNG</option></select></label>
      <label>Gearbox <select name="tr" [(ngModel)]="m.transmission"><option>Manual</option><option>Automatic</option></select></label>
      <label>Seats <input name="seats" type="number" [(ngModel)]="m.seats" /></label>
      <label>Deposit ₹ (refundable) <input name="deposit" type="number" [(ngModel)]="m.deposit" /></label>
      <label>Price per day ₹ <input name="pd" type="number" [(ngModel)]="m.price_day" required /></label>
      <label>Price per week ₹ <input name="pw" type="number" [(ngModel)]="m.price_week" /></label>
      <label>Price per month ₹ <input name="pm" type="number" [(ngModel)]="m.price_month" /></label>
    </div>
    <label>Description <textarea name="d" rows="4" [(ngModel)]="m.description"></textarea></label>
    <label>Photos (up to 8, JPG/PNG/WebP, 5 MB each; first is the cover)
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple (change)="pick($event)" /></label>
    <div class="thumbs">@for (p of previews(); track p) { <img [src]="p" alt="" width="96" height="72" /> }</div>
    @if (err()) { <p class="err">{{ err() }}</p> }
    <button class="btn" [disabled]="busy()">{{ busy() ? 'Uploading…' : 'Publish listing' }}</button>
    <p class="muted">New listings are reviewed by an admin before they appear.</p>
  </form>`,
})
export class NewListingComponent {
  api = inject(Api); router = inject(Router);
  cats = ['Hatchback', 'Sedan', 'SUV', 'Luxury', 'Electric', 'Sports', 'Motorcycle', 'Scooter'];
  m: any = { category: 'Hatchback', fuel: 'Petrol', transmission: 'Manual', deposit: 0 };
  files: File[] = []; previews = signal<string[]>([]); err = signal(''); busy = signal(false);
  pick(e: Event) {
    this.files = Array.from((e.target as HTMLInputElement).files || []).slice(0, 8);
    this.previews().forEach(URL.revokeObjectURL);
    this.previews.set(this.files.map(f => URL.createObjectURL(f)));
  }
  submit() {
    const fd = new FormData();
    Object.entries(this.m).forEach(([k, v]) => v != null && v !== '' && fd.append(k, String(v)));
    this.files.forEach(f => fd.append('images', f));
    this.busy.set(true); this.err.set('');
    this.api.create(fd).subscribe({
      next: () => this.router.navigate(['/my']),
      error: e => { this.busy.set(false); this.err.set(e.error?.error || 'Upload failed'); },
    });
  }
}
