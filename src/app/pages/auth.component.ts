import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../api.service';

@Component({
  imports: [FormsModule, RouterLink],
  template: `
  <form class="card narrow" (ngSubmit)="submit()">
    <h1>{{ reg ? 'Create your account' : 'Log in' }}</h1>
    @if (reg) {
      <label>Name <input name="name" [(ngModel)]="m.name" required /></label>
      <label>Phone <input name="phone" [(ngModel)]="m.phone" type="tel" /></label>
      <label>I want to <select name="role" [(ngModel)]="m.role">
        <option value="customer">Rent vehicles</option><option value="owner">Rent out my vehicles</option></select></label>
    }
    <label>Email <input name="email" [(ngModel)]="m.email" type="email" required /></label>
    <label>Password <input name="pw" [(ngModel)]="m.password" type="password" minlength="8" required /></label>
    @if (err()) { <p class="err">{{ err() }}</p> }
    <button class="btn wide">{{ reg ? 'Register' : 'Log in' }}</button>
    <p class="muted">@if (reg) { Have an account? <a routerLink="/login">Log in</a> } @else { New here? <a routerLink="/register">Register</a> }</p>
  </form>`,
})
export class AuthComponent {
  api = inject(Api); router = inject(Router);
  reg = !!inject(ActivatedRoute).snapshot.data['register'];
  m: any = { name: '', phone: '', email: '', password: '', role: 'customer' }; err = signal('');
  submit() {
    (this.reg ? this.api.register(this.m) : this.api.login(this.m)).subscribe({
      next: r => { this.api.setSession(r); this.router.navigate([r.user.role === 'owner' ? '/new' : '/']); },
      error: e => this.err.set(e.error?.error || 'Something went wrong'),
    });
  }
}
