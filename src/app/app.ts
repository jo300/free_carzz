import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, Router } from '@angular/router';
import { Api } from './api.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  template: `
  <header class="top"><div class="wrap bar">
    <a routerLink="/" class="logo">Free<b>Carzz</b></a>
    <nav>
      @if (api.isOwner()) { <a routerLink="/new" class="btn sun">+ List a vehicle</a> }
      @if (api.user(); as u) {
        @if (api.isAdmin()) { <a routerLink="/admin">Admin</a> }
        <a routerLink="/my">{{ u.name }}</a>
        <a href="#" (click)="out($event)">Log out</a>
      } @else {
        <a routerLink="/login">Log in</a><a routerLink="/register" class="btn sun">Register</a>
      }
    </nav></div></header>
  <main class="wrap"><router-outlet /></main>
  <footer class="wrap foot">FreeCarzz · Peer-to-peer vehicle rental · Payments are arranged outside the app in this version.</footer>`,
})
export class App {
  api = inject(Api); router = inject(Router);
  out(e: Event) { e.preventDefault(); this.api.logout(); this.router.navigate(['/']); }
}
