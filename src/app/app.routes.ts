import { Routes, CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Api } from './api.service';

const loggedIn: CanActivateFn = () => inject(Api).user() ? true : inject(Router).createUrlTree(['/login']);
const owner: CanActivateFn = () => inject(Api).isOwner() ? true : inject(Router).createUrlTree(['/login']);
const admin: CanActivateFn = () => inject(Api).isAdmin() ? true : inject(Router).createUrlTree(['/']);

export const routes: Routes = [
  { path: '', title: 'FreeCarzz – rent cars & bikes', loadComponent: () => import('./pages/listings.component').then(m => m.ListingsComponent) },
  { path: 'vehicle/:id', title: 'Vehicle – FreeCarzz', loadComponent: () => import('./pages/detail.component').then(m => m.DetailComponent) },
  { path: 'login', title: 'Log in – FreeCarzz', loadComponent: () => import('./pages/auth.component').then(m => m.AuthComponent) },
  { path: 'register', title: 'Register – FreeCarzz', data: { register: true }, loadComponent: () => import('./pages/auth.component').then(m => m.AuthComponent) },
  { path: 'new', title: 'List a vehicle – FreeCarzz', canActivate: [owner], loadComponent: () => import('./pages/new-listing.component').then(m => m.NewListingComponent) },
  { path: 'my', title: 'My account – FreeCarzz', canActivate: [loggedIn], loadComponent: () => import('./pages/my.component').then(m => m.MyComponent) },
  { path: 'admin', title: 'Admin – FreeCarzz', canActivate: [admin], loadComponent: () => import('./pages/admin.component').then(m => m.AdminComponent) },
  { path: '**', redirectTo: '' },
];
